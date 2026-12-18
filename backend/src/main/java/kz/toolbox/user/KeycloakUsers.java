package kz.toolbox.user;

import java.net.http.HttpClient;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import kz.toolbox.config.ToolboxProperties;
import kz.toolbox.error.ApiException;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

@Slf4j
@Component
public class KeycloakUsers {

    private static final Duration TIMEOUT = Duration.ofSeconds(5);

    private final ToolboxProperties.Keycloak settings;
    private final RestClient client;

    public record NewUser(String name, String email, String phone, String password) {
    }

    private record Token(String access_token) {
    }

    public KeycloakUsers(ToolboxProperties properties) {
        settings = properties.keycloak();
        var requests = new JdkClientHttpRequestFactory(HttpClient.newBuilder()
                .version(HttpClient.Version.HTTP_1_1).connectTimeout(TIMEOUT).build());
        requests.setReadTimeout(TIMEOUT);
        client = RestClient.builder().baseUrl(settings.url()).requestFactory(requests).build();
    }

    public void create(NewUser user) {
        try {
            client.post().uri("/admin/realms/{realm}/users", settings.realm())
                    .headers(headers -> headers.setBearerAuth(token()))
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(Map.of(
                            "username", user.email(),
                            "email", user.email(),
                            "firstName", user.name(),
                            "enabled", true,
                            "attributes", Map.of("phone", List.of(user.phone())),
                            "credentials", List.of(Map.of(
                                    "type", "password", "value", user.password(), "temporary", false))))
                    .retrieve()
                    .toBodilessEntity();
        } catch (HttpClientErrorException.Conflict e) {
            throw ApiException.conflict("Этот email уже зарегистрирован, попробуйте войти");
        } catch (HttpClientErrorException.BadRequest e) {
            log.warn("Keycloak rejected registration: {}", e.getResponseBodyAsString());
            throw ApiException.badRequest("Проверьте имя, email и телефон");
        } catch (RestClientException e) {
            log.error("Keycloak is unavailable", e);
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "Регистрация временно недоступна, попробуйте позже");
        }
    }

    private String token() {
        var form = new LinkedMultiValueMap<String, String>();
        form.add("grant_type", "client_credentials");
        form.add("client_id", settings.clientId());
        form.add("client_secret", settings.clientSecret());
        return client.post().uri("/realms/{realm}/protocol/openid-connect/token", settings.realm())
                .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                .body(form)
                .retrieve()
                .body(Token.class)
                .access_token();
    }
}
