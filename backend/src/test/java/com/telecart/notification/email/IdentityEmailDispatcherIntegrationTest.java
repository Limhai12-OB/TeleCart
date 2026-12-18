package com.telecart.notification.email;

import com.telecart.identity.IdentityIntegrationTestSupport;
import com.telecart.identity.mail.IdentityMail;
import com.telecart.platform.crypto.SecretBox;
import com.telecart.platform.outbox.OutboxStore;
import jakarta.mail.internet.MimeMessage;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.mail.MailException;
import org.springframework.mail.MailSendException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessagePreparator;
import tools.jackson.databind.json.JsonMapper;

import java.io.InputStream;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

/** Outbox email delivery: sealed recipient and link are opened only for sending and removed afterwards. */
class IdentityEmailDispatcherIntegrationTest extends IdentityIntegrationTestSupport {

    @Autowired
    OutboxStore outbox;
    @Autowired
    SecretBox secretBox;

    static class CapturingSender implements JavaMailSender {
        final List<SimpleMailMessage> sent = new ArrayList<>();
        boolean fail;

        @Override
        public void send(SimpleMailMessage... messages) throws MailException {
            if (fail) {
                throw new MailSendException("smtp unavailable");
            }
            sent.addAll(List.of(messages));
        }

        @Override
        public MimeMessage createMimeMessage() {
            throw new UnsupportedOperationException();
        }

        @Override
        public MimeMessage createMimeMessage(InputStream contentStream) {
            throw new UnsupportedOperationException();
        }

        @Override
        public void send(MimeMessage... mimeMessages) {
            throw new UnsupportedOperationException();
        }

        @Override
        public void send(MimeMessagePreparator... mimeMessagePreparators) {
            throw new UnsupportedOperationException();
        }
    }

    private String status(UUID sellerId) {
        return jdbc.sql("SELECT status FROM outbox_event WHERE aggregate_id = :a ORDER BY id DESC LIMIT 1").param("a", sellerId)
                .query(String.class).single();
    }

    @Test
    void deliversAndScrubsTheSealedPayloadAndRetriesFailures() {
        String username = uniqueUsername();
        registeredSeller(username);
        UUID id = sellerId(username);
        // other tests share the database: settle their queued emails so this event is claimed
        jdbc.sql("UPDATE outbox_event SET status = 'DONE', processed_at = now() WHERE event_type = :t AND aggregate_id <> :a AND status = 'PENDING'")
                .param("t", IdentityMail.EVENT_TYPE).param("a", id).update();
        CapturingSender sender = new CapturingSender();
        IdentityEmailDispatcher dispatcher = new IdentityEmailDispatcher(outbox, secretBox, JsonMapper.builder().build(), sender,
                "TeleCart <no-reply@telecart.invalid>");
        sender.fail = true;
        dispatcher.dispatch();
        assertThat(status(id)).isEqualTo("PENDING");
        String error = jdbc.sql("SELECT last_error FROM outbox_event WHERE aggregate_id = :a ORDER BY id DESC LIMIT 1")
                .param("a", id).query(String.class).single();
        assertThat(error).isEqualTo("MailSendException").doesNotContain("example.test");
        jdbc.sql("UPDATE outbox_event SET next_attempt_at = now() WHERE aggregate_id = :a").param("a", id).update();
        sender.fail = false;
        dispatcher.dispatch();
        SimpleMailMessage mail = sender.sent.stream().filter(m -> m.getTo()[0].equals(username + "@example.test")).findFirst().orElseThrow();
        assertThat(mail.getSubject()).isEqualTo("TeleCart: confirm your recovery email");
        assertThat(mail.getText()).contains("http://localhost:3001/verify-email#token=").contains(username);
        assertThat(status(id)).isEqualTo("DONE");
        String payload = jdbc.sql("SELECT CAST(payload AS text) FROM outbox_event WHERE aggregate_id = :a ORDER BY id DESC LIMIT 1")
                .param("a", id).query(String.class).single();
        assertThat(payload).doesNotContain(IdentityMail.SEALED_FIELD).contains("EMAIL_VERIFICATION");
    }
}
