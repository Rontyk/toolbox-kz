package kz.toolbox.user;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.Duration;
import java.util.Locale;
import kz.toolbox.config.AttemptLimiter;
import kz.toolbox.config.ToolboxProperties;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
public class RegistrationController {

    private final KeycloakUsers keycloak;
    private final AttemptLimiter limiter;
    private final ToolboxProperties properties;

    public record RegisterRequest(
            @NotBlank(message = "Укажите имя") @Size(max = 100, message = "Имя слишком длинное") String name,
            @NotBlank(message = "Укажите email") @Email(message = "Проверьте email") String email,
            @NotNull(message = "Укажите телефон")
            @Pattern(regexp = "\\+?[0-9 ()-]{10,20}", message = "Телефон в формате +7 700 000 00 00") String phone,
            @NotNull(message = "Придумайте пароль")
            @Size(min = 6, max = 100, message = "Пароль от 6 символов") String password) {
    }

    @PostMapping("/api/register")
    @ResponseStatus(HttpStatus.CREATED)
    void register(@Valid @RequestBody RegisterRequest request, HttpServletRequest http) {
        String key = "register:" + http.getRemoteAddr();
        limiter.check(key, properties.registrationsPerHour(), "Слишком много регистраций, попробуйте через час");
        limiter.hit(key, Duration.ofHours(1));
        keycloak.create(new KeycloakUsers.NewUser(request.name().trim(),
                request.email().trim().toLowerCase(Locale.ROOT), request.phone().trim(), request.password()));
    }
}
