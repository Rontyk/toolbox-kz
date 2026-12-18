package kz.toolbox.rental;

import static kz.toolbox.config.CacheConfig.CATALOG;

import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.List;
import kz.toolbox.catalog.Cell;
import kz.toolbox.catalog.CellRepository;
import kz.toolbox.catalog.Item;
import kz.toolbox.config.ToolboxProperties;
import kz.toolbox.error.ApiException;
import kz.toolbox.user.AppUser;
import kz.toolbox.user.DocumentService;
import kz.toolbox.user.UserRepository;
import kz.toolbox.user.UserService;
import lombok.RequiredArgsConstructor;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class RentalService {

    private static final int MAX_ACTIVE = 3;
    private static final int MAX_ACTIVE_NEWCOMER = 1;
    private static final int MAX_HOURS = 24;
    private static final int MAX_DAYS = 14;
    private static final Duration BOOKING_HORIZON = Duration.ofDays(14);
    private static final Duration GAP = Duration.ofHours(1);
    private static final DateTimeFormatter TIME = DateTimeFormatter.ofPattern("dd.MM HH:mm");

    private final RentalRepository rentals;
    private final CellRepository cells;
    private final UserRepository users;
    private final UserService accounts;
    private final DocumentService documents;
    private final ToolboxProperties properties;
    private final ApplicationEventPublisher events;
    private final SecureRandom random = new SecureRandom();

    public record Unlocked(String action, int cellNumber, String itemName, String icon, String message) {
    }

    @Transactional
    @CacheEvict(cacheNames = CATALOG, allEntries = true)
    public RentalView rent(AppUser current, Long cellId, Rental.Unit unit, int quantity, boolean protection, Instant bookedFor) {
        boolean hourly = unit == Rental.Unit.HOUR;
        if (quantity < 1 || quantity > (hourly ? MAX_HOURS : MAX_DAYS)) {
            throw ApiException.badRequest(hourly ? "От 1 до 24 часов" : "От 1 до 14 суток");
        }
        Instant now = now();
        Instant start = bookedFor == null ? now : bookedFor.truncatedTo(ChronoUnit.MINUTES);
        if (start.isBefore(now)) {
            throw ApiException.badRequest("Это время уже прошло, выберите другое");
        }
        if (start.isAfter(now.plus(BOOKING_HORIZON))) {
            throw ApiException.badRequest("Забронировать можно не дальше чем на 14 дней вперёд");
        }
        if (documents.iinLast4(current.getId()).isEmpty()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Сначала заполните документы");
        }
        AppUser user = users.lockById(current.getId()).orElseThrow();
        long debt = accounts.debt(user.getId());
        if (debt > 0) {
            throw new ApiException(HttpStatus.FORBIDDEN,
                    "У вас долг %d ₸ за просрочку. Оплатите его в «Мои аренды»".formatted(debt));
        }
        if (rentals.hasOverdue(user.getId(), now)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Сначала верните просроченный предмет");
        }
        long active = rentals.countByUserIdAndStatus(user.getId(), Rental.Status.ACTIVE);
        if (active >= MAX_ACTIVE) {
            throw ApiException.badRequest("Нельзя держать более 3 активных аренд одновременно");
        }
        if (active >= MAX_ACTIVE_NEWCOMER && !rentals.hasOnTimeReturn(user.getId())) {
            throw ApiException.badRequest("Пока можно взять один предмет. Верните его вовремя, и сможете брать до трёх сразу");
        }
        Cell cell = cells.lockById(cellId)
                .filter(c -> c.getItem() != null)
                .orElseThrow(() -> ApiException.notFound("Ячейка не найдена"));
        if (cell.getStatus() == Cell.Status.MAINTENANCE || !cell.getLocker().isActive()) {
            throw ApiException.conflict("Этот предмет сейчас недоступен");
        }
        Instant due = start.plus(hourly ? Duration.ofHours(quantity) : Duration.ofDays(quantity));
        requireFree(cellId, null, start, due, now);

        Item item = cell.getItem();
        Rental rental = new Rental();
        rental.setUser(user);
        rental.setCell(cell);
        rental.setItem(item);
        rental.setLocker(cell.getLocker());
        rental.setUnit(unit);
        rental.setQuantity(quantity);
        rental.setStartAt(start);
        rental.schedule(due, properties.pickupWindow());
        rental.setPickupCode(newCode(cell.getLocker().getId()));
        rental.price(quantity * (hourly ? item.getPriceHour() : item.getPriceDay()), protection);
        rental.setItemValue(item.getItemValue());
        rentals.save(rental);
        cells.syncStatus(cellId, now);

        RentalView view = view(rental);
        events.publishEvent(new RentalEvents.Paid(user.getEmail(), view));
        return view;
    }

    @Transactional(readOnly = true)
    public List<RentalView> mine(AppUser user) {
        Instant now = now();
        return rentals.findByUserIdOrderByIdDesc(user.getId()).stream().map(r -> RentalView.of(r, now)).toList();
    }

    @Transactional(readOnly = true)
    public RentalView active(AppUser user, Long id) {
        Rental rental = rentals.findById(id).orElseThrow(RentalService::missing);
        requireOwnActive(user, rental);
        return view(rental);
    }

    @Transactional
    public RentalView extend(AppUser user, Long id, int hours) {
        Rental rental = rentals.lockById(id).orElseThrow(RentalService::missing);
        requireOwnActive(user, rental);
        Instant now = now();
        if (rental.pickupExpired(now)) {
            throw ApiException.badRequest("Срок выдачи истёк, продлить нельзя");
        }
        if (rental.overdueHours(now) > 0) {
            throw ApiException.badRequest("Аренда просрочена, сначала верните предмет");
        }
        Instant due = rental.getDueAt().plus(Duration.ofHours(hours));
        cells.lockById(rental.getCell().getId());
        requireFree(rental.getCell().getId(), id, rental.getStartAt(), due, now);
        rental.schedule(due, properties.pickupWindow());
        rental.price(rental.getBasePrice() + hours * rental.getItem().getPriceHour(), rental.getProtectionFee() > 0);
        return view(rental);
    }

    @Transactional
    @CacheEvict(cacheNames = CATALOG, allEntries = true)
    public RentalView giveBack(AppUser user, Long id) {
        Rental rental = rentals.lockById(id).orElseThrow(RentalService::missing);
        requireOwnActive(user, rental);
        Instant now = now();
        Long cellId = rental.getCell().getId();
        boolean neverGotIt = rental.getPickedUpAt() == null && rentals.isTakenByOther(cellId, id);
        if (rental.isBooked(now) || neverGotIt) {
            rental.cancelWithRefund(now);
        } else {
            rental.complete(now);
        }
        cells.syncStatus(cellId, now);
        RentalView view = view(rental);
        events.publishEvent(new RentalEvents.Returned(rental.getUser().getEmail(), view));
        return view;
    }

    @Transactional
    public void payDebt(AppUser user) {
        if (rentals.payDebt(user.getId(), now()) == 0) {
            throw ApiException.badRequest("Долга нет");
        }
    }

    @Transactional
    public Unlocked unlock(Long lockerId, String code) {
        Rental rental = rentals.lockActiveByCode(lockerId, code)
                .orElseThrow(() -> ApiException.notFound("Неверный код или аренда не относится к этому постомату"));
        Instant now = now();
        if (rental.isBooked(now)) {
            throw ApiException.conflict("Бронь начинается %s. До этого ячейка не откроется".formatted(time(rental.getStartAt())));
        }
        if (rental.pickupExpired(now)) {
            throw new ApiException(HttpStatus.GONE,
                    "Срок выдачи истёк. Отмените аренду в «Мои аренды» или напишите в поддержку");
        }
        int cell = rental.getCell().getNumber();
        String item = rental.getItem().getName();
        String icon = rental.getItem().getIcon();
        if (rental.getPickedUpAt() == null) {
            if (rentals.isTakenByOther(rental.getCell().getId(), rental.getId())) {
                throw ApiException.conflict(
                        "Прошлый клиент ещё не вернул предмет. Отмените аренду в «Мои аренды», деньги вернутся полностью");
            }
            rental.setPickedUpAt(now);
            return new Unlocked("PICKUP", cell, item, icon, "Ячейка №%d открыта. Заберите «%s».".formatted(cell, item));
        }
        return new Unlocked("RETURN", cell, item, icon,
                "Ячейка №%d открыта для возврата. Положите «%s», закройте дверцу и подтвердите возврат в «Мои аренды»."
                        .formatted(cell, item));
    }

    private void requireFree(Long cellId, Long exceptId, Instant start, Instant due, Instant now) {
        for (Rental other : rentals.activeByCell(cellId)) {
            Instant until = other.busyUntil(now);
            if (!other.getId().equals(exceptId)
                    && start.isBefore(until.plus(GAP)) && due.plus(GAP).isAfter(other.getStartAt())) {
                throw ApiException.conflict("Предмет занят с %s до %s. Между арендами нужен час, выберите другое время"
                        .formatted(time(other.getStartAt()), time(until)));
            }
        }
    }

    private String time(Instant instant) {
        return TIME.format(instant.atZone(properties.zone()));
    }

    private String newCode(Long lockerId) {
        String code;
        do {
            code = "%06d".formatted(random.nextInt(1_000_000));
        } while (rentals.existsByLockerIdAndPickupCodeAndStatus(lockerId, code, Rental.Status.ACTIVE));
        return code;
    }

    private void requireOwnActive(AppUser user, Rental rental) {
        if (user.getRole() != AppUser.Role.ADMIN && !rental.getUser().getId().equals(user.getId())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Нет доступа");
        }
        if (!rental.isActive()) {
            throw ApiException.badRequest("Аренда уже завершена");
        }
    }

    private static ApiException missing() {
        return ApiException.notFound("Аренда не найдена");
    }

    private static RentalView view(Rental rental) {
        return RentalView.of(rental, now());
    }

    private static Instant now() {
        return Instant.now().truncatedTo(ChronoUnit.MILLIS);
    }
}
