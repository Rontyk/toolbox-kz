package kz.toolbox.rental;

public final class RentalEvents {

    private RentalEvents() {
    }

    public record Paid(String email, RentalView rental) {
    }

    public record Returned(String email, RentalView rental) {
    }
}
