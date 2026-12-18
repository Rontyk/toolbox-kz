package kz.toolbox.config;

import java.time.Duration;
import java.time.ZoneId;
import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties("toolbox")
public record ToolboxProperties(
        String mailFrom,
        ZoneId zone,
        Duration pickupWindow,
        int unlockAttempts,
        Duration unlockWindow,
        int registrationsPerHour,
        Keycloak keycloak,
        Documents documents) {

    public record Keycloak(String url, String realm, String clientId, String clientSecret) {
    }

    public record Documents(boolean required, String key, String salt) {
    }
}
