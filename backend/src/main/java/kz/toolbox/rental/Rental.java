package kz.toolbox.rental;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.time.Duration;
import java.time.Instant;
import kz.toolbox.catalog.Cell;
import kz.toolbox.catalog.Item;
import kz.toolbox.catalog.Locker;
import kz.toolbox.user.AppUser;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
@Entity
@Table(name = "rentals")
public class Rental {

    public enum Unit { HOUR, DAY }

    public enum Status { ACTIVE, RETURNED }

    public enum Stage { PAID, PICKED, RETURNED }

    private static final double OVERDUE_MULTIPLIER = 1.5;
    private static final int PROTECTION_PERCENT = 10;
    private static final int PROTECTION_MIN = 200;

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY)
    private AppUser user;
    @ManyToOne(fetch = FetchType.LAZY)
    private Cell cell;
    @ManyToOne(fetch = FetchType.LAZY)
    private Item item;
    @ManyToOne(fetch = FetchType.LAZY)
    private Locker locker;
    @Enumerated(EnumType.STRING)
    private Unit unit;
    private int quantity;
    private Instant startAt;
    private Instant dueAt;
    private Instant pickupUntil;
    private Instant pickedUpAt;
    private Instant returnedAt;
    @Enumerated(EnumType.STRING)
    private Status status = Status.ACTIVE;
    private String pickupCode;
    private int basePrice;
    private int protectionFee;
    private int itemValue;
    @Getter(AccessLevel.NONE)
    private long overdueHours;
    private int extraFee;
    private Integer totalCharged;
    private int debt;

    public boolean isActive() {
        return status == Status.ACTIVE;
    }

    public boolean isBooked(Instant now) {
        return isActive() && pickedUpAt == null && startAt.isAfter(now);
    }

    public Instant busyUntil(Instant now) {
        return pickedUpAt != null && now.isAfter(dueAt) ? now : dueAt;
    }

    public boolean isRefunded() {
        return !isActive() && totalCharged == 0 && basePrice > 0;
    }

    public Stage stage() {
        if (!isActive()) {
            return Stage.RETURNED;
        }
        return pickedUpAt == null ? Stage.PAID : Stage.PICKED;
    }

    public boolean pickupExpired(Instant now) {
        return isActive() && pickedUpAt == null && pickupUntil.isBefore(now);
    }

    public long overdueHours(Instant now) {
        if (!isActive()) {
            return overdueHours;
        }
        if (pickedUpAt == null || !now.isAfter(dueAt)) {
            return 0;
        }
        return Math.ceilDiv(Duration.between(dueAt, now).toMillis(), Duration.ofHours(1).toMillis());
    }

    public long overdueFee(Instant now) {
        long hours = overdueHours(now);
        double perDay = item.getPriceDay() * OVERDUE_MULTIPLIER;
        double lastDay = Math.min(hours % 24 * item.getPriceHour() * OVERDUE_MULTIPLIER, perDay);
        return Math.min(Math.round(hours / 24 * perDay + lastDay), itemValue);
    }

    public void price(int base, boolean withProtection) {
        basePrice = base;
        protectionFee = withProtection ? Math.max(PROTECTION_MIN, Math.ceilDiv(base * PROTECTION_PERCENT, 100)) : 0;
    }

    public void schedule(Instant due, Duration pickupWindow) {
        Instant limit = startAt.plus(pickupWindow);
        dueAt = due;
        pickupUntil = limit.isBefore(due) ? limit : due;
    }

    public void cancelWithRefund(Instant now) {
        totalCharged = 0;
        returnedAt = now;
        status = Status.RETURNED;
    }

    public void complete(Instant now) {
        long hours = overdueHours(now);
        extraFee = (int) overdueFee(now);
        overdueHours = hours;
        debt = extraFee;
        totalCharged = basePrice + protectionFee + extraFee;
        returnedAt = now;
        status = Status.RETURNED;
    }
}
