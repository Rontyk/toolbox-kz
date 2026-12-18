package kz.toolbox.user;

import java.util.UUID;
import kz.toolbox.config.SecurityConfig;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class UserService {

    private final JdbcClient jdbc;
    private final UserRepository users;

    @Transactional
    public AppUser current(Jwt jwt) {
        UUID id = UUID.fromString(jwt.getSubject());
        String email = jwt.getClaimAsString("email");
        String name = jwt.getClaimAsString("name");
        jdbc.sql("""
                INSERT INTO users (id, name, email, phone, role)
                VALUES (:id, :name, :email, CAST(:phone AS TEXT), :role)
                ON CONFLICT (id) DO UPDATE
                SET name = excluded.name, email = excluded.email, phone = excluded.phone, role = excluded.role
                WHERE (users.name, users.email, users.phone, users.role)
                  IS DISTINCT FROM (excluded.name, excluded.email, excluded.phone, excluded.role)
                """)
                .param("id", id)
                .param("name", name == null || name.isBlank() ? email : name)
                .param("email", email)
                .param("phone", jwt.getClaimAsString("phone"))
                .param("role", SecurityConfig.isAdmin(jwt) ? "ADMIN" : "USER")
                .update();
        return users.findById(id).orElseThrow();
    }

    public long debt(UUID userId) {
        return jdbc.sql("SELECT COALESCE(SUM(debt), 0) FROM rentals WHERE user_id = :id")
                .param("id", userId).query(Long.class).single();
    }
}
