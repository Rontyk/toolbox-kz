package kz.toolbox;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.UUID;
import kz.toolbox.user.KeycloakUsers;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

@SpringBootTest(properties = {
        "spring.flyway.locations=classpath:db/migration,classpath:db/demo",
        "toolbox.documents.required=false"
})
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class DemoSiteTest {

    @Autowired
    MockMvc mvc;
    @Autowired
    JdbcTemplate jdbc;
    @Autowired
    Flyway flyway;
    @MockitoBean
    JavaMailSender mail;
    @MockitoBean
    KeycloakUsers keycloak;

    @Test
    void guestRentsWithoutDocumentsAndKeepsRentalAfterRestart() throws Exception {
        int before = count("SELECT COUNT(*) FROM rentals");
        assertThat(before).isGreaterThan(400);
        assertThat(count("SELECT COUNT(*) FROM rentals WHERE debt > 0")).isEqualTo(3);

        RequestPostProcessor guest = jwt().jwt(token -> token.subject(UUID.randomUUID().toString())
                .claim("email", "guest@test.kz").claim("name", "Гость"));
        mvc.perform(get("/api/me").with(guest)).andExpect(jsonPath("$.needsDocuments").value(false));
        mvc.perform(post("/api/me/documents").with(guest).contentType(MediaType.APPLICATION_JSON)
                .content("{\"fullName\":\"Гость Тестовый\",\"iin\":\"000101500001\",\"number\":\"000000000\",\"consent\":true}"))
                .andExpect(status().isBadRequest());
        assertThat(count("SELECT COUNT(*) FROM documents")).isZero();

        long cell = jdbc.queryForObject("""
                SELECT r.cell_id FROM rentals r WHERE r.status = 'ACTIVE' AND r.start_at > now() + interval '4 days' LIMIT 1
                """, Long.class);
        mvc.perform(post("/api/rentals").with(guest).contentType(MediaType.APPLICATION_JSON)
                .content("{\"cellId\":%d,\"unit\":\"HOUR\",\"quantity\":2,\"protection\":false}".formatted(cell)))
                .andExpect(status().isCreated());

        Flyway.configure().configuration(flyway.getConfiguration()).load().migrate();

        assertThat(count("SELECT COUNT(*) FROM rentals r JOIN users u ON u.id = r.user_id WHERE u.email = 'guest@test.kz'"))
                .isEqualTo(1);
        assertThat(count("SELECT COUNT(*) FROM rentals")).isEqualTo(before);
        assertThat(count("SELECT COUNT(*) FROM users WHERE email LIKE '%@example.com'")).isEqualTo(28);
        assertThat(count("SELECT COUNT(*) FROM flyway_schema_history WHERE version IS NULL")).isEqualTo(2);
    }

    private int count(String sql) {
        return jdbc.queryForObject(sql, Integer.class);
    }
}
