package kz.toolbox.rental;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import java.time.Instant;
import java.util.List;
import kz.toolbox.user.UserService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/rentals")
@RequiredArgsConstructor
public class RentalController {

    private final RentalService rentals;
    private final UserService users;
    private final QrService qr;

    public record RentRequest(
            @NotNull(message = "Выберите ячейку") Long cellId,
            @NotNull(message = "Укажите тариф: час или сутки") Rental.Unit unit,
            @NotNull(message = "Укажите срок аренды") Integer quantity,
            Boolean protection,
            Instant startAt) {
    }

    public record ExtendRequest(
            @NotNull(message = "От 1 до 72 часов")
            @Min(value = 1, message = "От 1 до 72 часов")
            @Max(value = 72, message = "От 1 до 72 часов") Integer hours) {
    }

    public record Qr(String payload, String dataUrl, RentalView rental) {
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    RentalView rent(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody RentRequest request) {
        return rentals.rent(users.current(jwt), request.cellId(), request.unit(), request.quantity(),
                Boolean.TRUE.equals(request.protection()), request.startAt());
    }

    @GetMapping("/mine")
    List<RentalView> mine(@AuthenticationPrincipal Jwt jwt) {
        return rentals.mine(users.current(jwt));
    }

    @GetMapping("/{id}/qr")
    Qr qr(@AuthenticationPrincipal Jwt jwt, @PathVariable Long id) {
        RentalView rental = rentals.active(users.current(jwt), id);
        String payload = "TOOLBOX:" + rental.id() + ":" + rental.pickupCode();
        return new Qr(payload, qr.dataUrl(payload), rental);
    }

    @PostMapping("/debt/pay")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void payDebt(@AuthenticationPrincipal Jwt jwt) {
        rentals.payDebt(users.current(jwt));
    }

    @PostMapping("/{id}/extend")
    RentalView extend(@AuthenticationPrincipal Jwt jwt, @PathVariable Long id, @Valid @RequestBody ExtendRequest request) {
        return rentals.extend(users.current(jwt), id, request.hours());
    }

    @PostMapping("/{id}/return")
    RentalView giveBack(@AuthenticationPrincipal Jwt jwt, @PathVariable Long id) {
        return rentals.giveBack(users.current(jwt), id);
    }
}
