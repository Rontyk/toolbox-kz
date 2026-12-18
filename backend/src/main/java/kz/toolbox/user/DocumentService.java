package kz.toolbox.user;

import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.time.LocalDate;
import java.util.HexFormat;
import java.util.Optional;
import java.util.UUID;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import kz.toolbox.config.ToolboxProperties;
import kz.toolbox.error.ApiException;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.crypto.encrypt.Encryptors;
import org.springframework.security.crypto.encrypt.TextEncryptor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class DocumentService {

    private static final int MIN_AGE = 18;
    private static final String HMAC = "HmacSHA256";

    private final JdbcClient jdbc;
    private final ToolboxProperties properties;
    private final TextEncryptor encryptor;

    public record Documents(String fullName, String iin, String number) {
    }

    private record Stored(String fullName, String iinEncrypted, String numberEncrypted) {
    }

    public DocumentService(JdbcClient jdbc, ToolboxProperties properties) {
        this.jdbc = jdbc;
        this.properties = properties;
        this.encryptor = Encryptors.delux(properties.documents().key(), properties.documents().salt());
    }

    public Optional<String> iinLast4(UUID userId) {
        return jdbc.sql("SELECT iin_last4 FROM documents WHERE user_id = :id")
                .param("id", userId).query(String.class).optional();
    }

    public boolean isMissing(UUID userId) {
        return properties.documents().required() && iinLast4(userId).isEmpty();
    }

    @Transactional
    public void save(UUID userId, Documents documents) {
        if (!properties.documents().required()) {
            throw ApiException.badRequest("Это демо-сайт, документы здесь не нужны");
        }
        String iin = documents.iin();
        LocalDate birthDate = Iin.birthDate(iin)
                .orElseThrow(() -> ApiException.badRequest("Проверьте ИИН, в нём ошибка"));
        if (birthDate.plusYears(MIN_AGE).isAfter(LocalDate.now(properties.zone()))) {
            throw ApiException.badRequest("Аренда доступна с 18 лет");
        }
        int saved = jdbc.sql("""
                INSERT INTO documents (user_id, full_name, iin_hash, iin_encrypted, iin_last4, number_encrypted)
                VALUES (:id, :name, :hash, :iin, :last4, :number)
                ON CONFLICT DO NOTHING
                """)
                .param("id", userId)
                .param("name", documents.fullName())
                .param("hash", hash(iin))
                .param("iin", encryptor.encrypt(iin))
                .param("last4", iin.substring(8))
                .param("number", encryptor.encrypt(documents.number()))
                .update();
        if (saved == 0) {
            throw ApiException.conflict(iinLast4(userId).isPresent()
                    ? "Документы уже заполнены. Чтобы их поменять, напишите в поддержку"
                    : "Этот ИИН уже привязан к другому аккаунту. Войдите в него или напишите в поддержку");
        }
    }

    public Documents find(UUID userId) {
        Stored stored = jdbc.sql("SELECT full_name, iin_encrypted, number_encrypted FROM documents WHERE user_id = :id")
                .param("id", userId).query(Stored.class).optional()
                .orElseThrow(() -> ApiException.notFound("Документы не заполнены"));
        return new Documents(stored.fullName(), encryptor.decrypt(stored.iinEncrypted()),
                encryptor.decrypt(stored.numberEncrypted()));
    }

    private String hash(String iin) {
        try {
            Mac mac = Mac.getInstance(HMAC);
            mac.init(new SecretKeySpec(properties.documents().key().getBytes(StandardCharsets.UTF_8), HMAC));
            return HexFormat.of().formatHex(mac.doFinal(iin.getBytes(StandardCharsets.UTF_8)));
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException(e);
        }
    }
}
