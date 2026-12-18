package kz.toolbox.admin;

import static kz.toolbox.config.CacheConfig.CATALOG;

import java.time.Instant;
import java.util.List;
import kz.toolbox.admin.AdminRequests.CellRequest;
import kz.toolbox.admin.AdminRequests.ItemRequest;
import kz.toolbox.admin.AdminRequests.LockerRequest;
import kz.toolbox.catalog.Cell;
import kz.toolbox.catalog.CellRepository;
import kz.toolbox.catalog.Item;
import kz.toolbox.catalog.ItemRepository;
import kz.toolbox.catalog.Locker;
import kz.toolbox.catalog.LockerRepository;
import kz.toolbox.error.ApiException;
import kz.toolbox.rental.RentalRepository;
import kz.toolbox.rental.RentalView;
import lombok.RequiredArgsConstructor;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.data.domain.Limit;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class AdminService {

    private final ItemRepository items;
    private final LockerRepository lockers;
    private final CellRepository cells;
    private final RentalRepository rentals;

    public record AdminRental(RentalView rental, String userName, String userEmail) {
    }

    @Transactional(readOnly = true)
    public List<AdminRental> rentals() {
        Instant now = Instant.now();
        return rentals.findAllByOrderByIdDesc(Limit.of(200)).stream()
                .map(r -> new AdminRental(RentalView.of(r, now), r.getUser().getName(), r.getUser().getEmail()))
                .toList();
    }

    @Transactional
    @CacheEvict(cacheNames = CATALOG, allEntries = true)
    public Item createItem(ItemRequest request) {
        Item item = new Item();
        request.apply(item);
        return items.save(item);
    }

    @Transactional
    @CacheEvict(cacheNames = CATALOG, allEntries = true)
    public Item updateItem(Long id, ItemRequest request) {
        Item item = items.findById(id).orElseThrow(() -> ApiException.notFound("Товар не найден"));
        request.apply(item);
        return item;
    }

    @Transactional
    @CacheEvict(cacheNames = CATALOG, allEntries = true)
    public void deleteItem(Long id) {
        if (rentals.existsByItemId(id)) {
            throw ApiException.conflict("Нельзя удалить: по предмету есть история аренд");
        }
        items.deleteById(id);
    }

    @Transactional
    @CacheEvict(cacheNames = CATALOG, allEntries = true)
    public Locker createLocker(LockerRequest request) {
        Locker locker = new Locker();
        locker.setName(request.name().trim());
        locker.setCity(request.city().trim());
        locker.setAddress(request.address().trim());
        locker.setLat(request.lat());
        locker.setLng(request.lng());
        lockers.save(locker);
        for (int number = 1; number <= request.cells(); number++) {
            Cell cell = new Cell();
            cell.setLocker(locker);
            cell.setNumber(number);
            cells.save(cell);
        }
        return locker;
    }

    @Transactional
    @CacheEvict(cacheNames = CATALOG, allEntries = true)
    public void updateCell(Long id, CellRequest request) {
        Cell cell = cells.lockById(id).orElseThrow(() -> ApiException.notFound("Ячейка не найдена"));
        if (rentals.isCellNeeded(id, Instant.now())) {
            throw ApiException.conflict("По ячейке есть аренда или бронь");
        }
        if (request.status() == Cell.Status.RENTED) {
            throw ApiException.badRequest("Некорректный статус");
        }
        cell.setItem(request.itemId() == null ? null : items.findById(request.itemId())
                .orElseThrow(() -> ApiException.notFound("Предмет не найден")));
        cell.setStatus(request.status());
    }
}
