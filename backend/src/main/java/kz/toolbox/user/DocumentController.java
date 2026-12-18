package kz.toolbox.user;

import jakarta.validation.Valid;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.Duration;
import java.util.UUID;
import kz.toolbox.config.AttemptLimiter;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@Slf4j
@RestController
@RequiredArgsConstructor
public class DocumentController {

    private static final int ATTEMPTS_PER_HOUR = 10;

    private final DocumentService documents;
    private final UserService users;
    private final AttemptLimiter limiter;

    public record DocumentsRequest(
            @NotBlank(message = "Укажите ФИО") @Size(max = 150, message = "ФИО слишком длинное") String fullName,
            @NotNull(message = "Укажите ИИН")
            @Pattern(regexp = "[0-9]{12}", message = "ИИН состоит из 12 цифр") String iin,
            @NotNull(message = "Укажите номер удостоверения")
            @Pattern(regexp = "[0-9]{9}", message = "Номер удостоверения состоит из 9 цифр") String number,
            @AssertTrue(message = "Нужно согласие на обработку данных") boolean consent) {
    }

    @PostMapping("/api/me/documents")
    @ResponseStatus(HttpStatus.CREATED)
    void save(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody DocumentsRequest request) {
        UUID id = users.current(jwt).getId();
        String key = "documents:" + id;
        limiter.check(key, ATTEMPTS_PER_HOUR, "Слишком много попыток, попробуйте через час");
        limiter.hit(key, Duration.ofHours(1));
        documents.save(id, new DocumentService.Documents(request.fullName().trim(), request.iin(), request.number()));
    }

    @GetMapping("/api/admin/users/{id}/documents")
    DocumentService.Documents find(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
        log.info("Admin {} opened documents of user {}", jwt.getSubject(), id);
        return documents.find(id);
    }
}
