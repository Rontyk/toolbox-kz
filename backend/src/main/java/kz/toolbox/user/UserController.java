package kz.toolbox.user;

import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
public class UserController {

    private final UserService users;
    private final DocumentService documents;

    public record Me(UUID id, String name, String email, String phone, AppUser.Role role, String iinLast4,
                     boolean needsDocuments, long debt) {
    }

    @GetMapping("/api/me")
    Me me(@AuthenticationPrincipal Jwt jwt) {
        AppUser user = users.current(jwt);
        return new Me(user.getId(), user.getName(), user.getEmail(), user.getPhone(), user.getRole(),
                documents.iinLast4(user.getId()).orElse(null), documents.isMissing(user.getId()), users.debt(user.getId()));
    }
}
