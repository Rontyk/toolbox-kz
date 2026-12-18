package kz.toolbox.rental;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import kz.toolbox.config.AttemptLimiter;
import kz.toolbox.config.ToolboxProperties;
import kz.toolbox.error.ApiException;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
public class TerminalController {

    private final RentalService rentals;
    private final AttemptLimiter limiter;
    private final ToolboxProperties properties;

    public record UnlockRequest(
            @NotNull(message = "Выберите постомат") Long lockerId,
            @NotBlank(message = "Введите код") String code) {

        String digits() {
            String value = code.trim();
            return value.startsWith("TOOLBOX:") ? value.substring(value.lastIndexOf(':') + 1) : value;
        }
    }

    @PostMapping("/api/terminal/unlock")
    RentalService.Unlocked unlock(@Valid @RequestBody UnlockRequest request, HttpServletRequest http) {
        String key = "unlock:" + http.getRemoteAddr();
        limiter.check(key, properties.unlockAttempts(), "Слишком много неверных кодов, подождите минуту");
        try {
            return rentals.unlock(request.lockerId(), request.digits());
        } catch (ApiException e) {
            if (e.getStatus() == HttpStatus.NOT_FOUND) {
                limiter.hit(key, properties.unlockWindow());
            }
            throw e;
        }
    }
}
