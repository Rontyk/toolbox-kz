package kz.toolbox.rental;

import java.time.Instant;
import java.time.format.DateTimeFormatter;
import kz.toolbox.config.ToolboxProperties;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.mail.MailException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionalEventListener;

@Slf4j
@Component
@RequiredArgsConstructor
public class RentalMailer {

    private static final DateTimeFormatter FORMAT = DateTimeFormatter.ofPattern("dd.MM.yyyy HH:mm");

    private final JavaMailSender sender;
    private final ToolboxProperties properties;

    @Async
    @TransactionalEventListener
    void paid(RentalEvents.Paid event) {
        RentalView r = event.rental();
        send(event.email(), "Код выдачи: " + r.itemName(), """
                Аренда оплачена.

                Код: %s
                Постомат: %s, %s, %s, ячейка №%d
                Забрать: с %s до %s
                Вернуть до: %s
                Оплачено: %d ₸, залога нет
                """.formatted(r.pickupCode(), r.lockerName(), r.city(), r.lockerAddress(), r.cellNumber(),
                time(r.startAt()), time(r.pickupUntil()), time(r.dueAt()), r.basePrice() + r.protectionFee()));
    }

    @Async
    @TransactionalEventListener
    void returned(RentalEvents.Returned event) {
        RentalView r = event.rental();
        send(event.email(), "Аренда завершена: " + r.itemName(), """
                Аренда завершена %s.

                Аренда: %d ₸
                Защита от поломки: %d ₸
                Доплата за просрочку: %d ₸
                Итого: %d ₸
                %s
                """.formatted(time(r.returnedAt()), r.basePrice(), r.protectionFee(), r.extraFee(), r.totalCharged(),
                note(r)));
    }

    private String note(RentalView r) {
        if (r.refunded()) {
            return "Деньги за аренду возвращены полностью.";
        }
        return r.debt() > 0
                ? "Доплату нужно оплатить в разделе «Мои аренды». До этого новая аренда недоступна."
                : "Спасибо, доплат нет.";
    }

    private String time(Instant instant) {
        return FORMAT.format(instant.atZone(properties.zone()));
    }

    private void send(String to, String subject, String text) {
        SimpleMailMessage message = new SimpleMailMessage();
        message.setFrom(properties.mailFrom());
        message.setTo(to);
        message.setSubject(subject);
        message.setText(text);
        try {
            sender.send(message);
        } catch (MailException e) {
            log.warn("Mail was not sent: {}", e.getMessage());
        }
    }
}
