package kz.toolbox.rental;

import java.time.Instant;

public record RentalView(
        Long id, Long itemId, String itemName, String icon, int priceHour,
        Long lockerId, String lockerName, String lockerAddress, String city, int cellNumber,
        Rental.Unit unit, int quantity, Instant startAt, Instant dueAt, Instant pickupUntil,
        Instant pickedUpAt, Instant returnedAt, Rental.Status status, Rental.Stage stage, String pickupCode,
        int basePrice, int protectionFee, int itemValue, int extraFee, Integer totalCharged, int debt,
        boolean booked, boolean refunded, boolean pickupExpired, boolean overdue, long overdueHours, long overdueFee) {

    public static RentalView of(Rental r, Instant now) {
        long overdueHours = r.overdueHours(now);
        return new RentalView(
                r.getId(), r.getItem().getId(), r.getItem().getName(), r.getItem().getIcon(), r.getItem().getPriceHour(),
                r.getLocker().getId(), r.getLocker().getName(), r.getLocker().getAddress(), r.getLocker().getCity(),
                r.getCell().getNumber(),
                r.getUnit(), r.getQuantity(), r.getStartAt(), r.getDueAt(), r.getPickupUntil(),
                r.getPickedUpAt(), r.getReturnedAt(), r.getStatus(), r.stage(), r.getPickupCode(),
                r.getBasePrice(), r.getProtectionFee(), r.getItemValue(), r.getExtraFee(), r.getTotalCharged(), r.getDebt(),
                r.isBooked(now), r.isRefunded(), r.pickupExpired(now), r.isActive() && overdueHours > 0, overdueHours,
                r.isActive() ? r.overdueFee(now) : r.getExtraFee());
    }
}
