package com.telecart.store;

import com.telecart.support.HttpClientSession;
import com.telecart.support.HttpClientSession.Response;
import com.telecart.support.Im2TestSupport;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;

import java.time.Duration;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

/** FR-PAY-001 to FR-PAY-005, TOD-07, RD-J01/J02/J03/J08, FR-ADMIN-002/006/017, SM-01b, SM-02 administrator transitions. */
class PaymentReviewAndAdminIntegrationTest extends Im2TestSupport {

    private UUID newStore(Seller seller) {
        return UUID.fromString(createStore(seller.client(), "Pay Shop", uniqueSlug(), "USD").body().get("storeId").asString());
    }

    private Response putMethod(Seller seller, UUID store, String method, Map<String, Object> body, long version) {
        return seller.client().send(HttpMethod.PUT, "/api/v1/seller/stores/" + store + "/payment-settings/methods/" + method, body,
                Map.of("If-Match", "\"" + version + "\""));
    }

    private long version(Seller seller, UUID store, String method) {
        for (var m : seller.client().get("/api/v1/seller/stores/" + store + "/payment-settings").body().get("methods")) {
            if (m.get("method").asString().equals(method)) {
                return m.get("version").asLong();
            }
        }
        throw new IllegalStateException();
    }

    private String status(Seller seller, UUID store, String method) {
        for (var m : seller.client().get("/api/v1/seller/stores/" + store + "/payment-settings").body().get("methods")) {
            if (m.get("method").asString().equals(method)) {
                return m.get("status").asString();
            }
        }
        throw new IllegalStateException();
    }

    @Test
    void onlinePaymentDetailsStayUnavailableUntilAnAdministratorVerifiesOwnershipEvidence() {
        Seller seller = sellerWithTelegram();
        UUID store = newStore(seller);
        HttpClientSession otherDevice = seller();
        otherDevice.post("/api/v1/seller/auth/login", Map.of("username", seller.username(), "password", STRONG_PASSWORD));
        assertThat(otherDevice.get("/api/v1/seller/account").status()).isEqualTo(200);

        Map<String, Object> details = Map.of("enabled", true, "accountName", "SOK DARA", "bankName", "Synthetic Bank",
                "accountNumber", "000 111 222 333");
        clock.advance(Duration.ofMinutes(11));
        assertThat(putMethod(seller, store, "BANK_TRANSFER", details, 0).code()).isEqualTo("REAUTHENTICATION_REQUIRED");
        seller.client().post("/api/v1/seller/auth/reauthentication", Map.of("password", STRONG_PASSWORD));
        assertThat(putMethod(seller, store, "SIMULATED", Map.of("enabled", true), 0).status()).isEqualTo(422);
        Response saved = putMethod(seller, store, "BANK_TRANSFER", details, 0);
        assertThat(saved.status()).isEqualTo(200);
        assertThat(status(seller, store, "BANK_TRANSFER")).isEqualTo("PENDING_REVIEW");
        assertThat(saved.body().toString()).contains("•••• 2333").doesNotContain("111222333");
        // FR-PAY-005: other sessions end and an email notice is queued.
        assertThat(otherDevice.get("/api/v1/seller/account").status()).isEqualTo(401);
        assertThat(latestMail(seller.id(), "PAYMENT_SETTINGS_CHANGED")).isNotNull();
        // The account number is stored encrypted.
        byte[] cipher = platform(() -> jdbc.sql("SELECT account_number_ciphertext FROM payment_method_config WHERE store_id = :s")
                .param("s", store).query(byte[].class).single());
        assertThat(new String(cipher, java.nio.charset.StandardCharsets.ISO_8859_1)).doesNotContain("000111222333");

        // Evidence: real content checks, 10 MB limit, PDF accepted; the review is flagged with its reasons.
        String evidencePath = "/api/v1/seller/stores/" + store + "/payment-settings/methods/BANK_TRANSFER/ownership-evidence";
        assertThat(seller.client().multipart(evidencePath, Map.of(), "x.pdf", "application/pdf", "MZ not a pdf".getBytes()).status())
                .isEqualTo(415);
        assertThat(seller.client().multipart(evidencePath, Map.of(), "big.pdf", "application/pdf", new byte[10 * 1024 * 1024 + 1]).status())
                .isEqualTo(413);
        Response evidence = seller.client().multipart(evidencePath, Map.of(), "statement.pdf", "application/pdf", pdf());
        assertThat(evidence.status()).isEqualTo(201);
        assertThat(evidence.body().get("scanStatus").asString()).isEqualTo("NOT_SCANNED");

        Admin admin = enrolledAdmin();
        Response list = admin.client().get("/api/v1/admin/payment-configuration-reviews");
        String reviewId = null;
        for (var item : list.body().get("items")) {
            if (item.get("storeId").asString().equals(store.toString())) {
                reviewId = item.get("reviewId").asString();
                assertThat(item.get("flagReasons").toString()).contains("OWNERSHIP_VERIFICATION_REQUIRED");
            }
        }
        assertThat(reviewId).isNotNull();
        Response detail = admin.client().get("/api/v1/admin/payment-configuration-reviews/" + reviewId);
        assertThat(detail.body().get("detail").get("accountName").asString()).isEqualTo("SOK DARA");
        String link = detail.body().get("detail").get("evidence").get(0).get("url").asString();
        Response file = admin.client().get(link);
        assertThat(file.status()).isEqualTo(200);
        assertThat(file.raw().getHeader("Content-Disposition")).startsWith("attachment");
        assertThat(file.raw().getHeader("Cache-Control")).contains("no-store");
        // The link is bound to this administrator and expires after five minutes (RD-J02).
        Admin other = enrolledAdmin();
        assertThat(other.client().get(link).status()).isEqualTo(404);
        assertThat(seller.client().get(link).status()).isIn(401, 403);
        clock.advance(Duration.ofMinutes(6));
        assertThat(admin.client().get(link).status()).isIn(401, 404);
        assertThat(platform(() -> jdbc.sql("SELECT count(*) FROM audit_event WHERE action = 'payment.evidence_downloaded' AND actor_id = :a")
                .param("a", admin.id()).query(Integer.class).single())).isEqualTo(1);

        Admin decider = enrolledAdmin();
        Response verified = decider.client().send(HttpMethod.POST, "/api/v1/admin/payment-configuration-reviews/" + reviewId + "/decision",
                Map.of("decision", "VERIFY", "reason", "Statement shows the same holder and account"),
                Map.of("Idempotency-Key", UUID.randomUUID().toString()));
        assertThat(verified.body().get("status").asString()).isEqualTo("VERIFIED");
        assertThat(status(seller, store, "BANK_TRANSFER")).isEqualTo("ACTIVE");

        // A new holder name sends the method back to review with the matching trigger; REVERT restores verified details.
        seller.client().post("/api/v1/seller/auth/reauthentication", Map.of("password", STRONG_PASSWORD));
        putMethod(seller, store, "BANK_TRANSFER", Map.of("enabled", true, "accountName", "SOMEONE ELSE"), version(seller, store, "BANK_TRANSFER"));
        assertThat(status(seller, store, "BANK_TRANSFER")).isEqualTo("PENDING_REVIEW");
        String second = platform(() -> jdbc.sql("SELECT CAST(id AS text) FROM payment_config_review WHERE store_id = :s AND status = 'FLAGGED'")
                .param("s", store).query(String.class).single());
        String reasons = platform(() -> jdbc.sql("SELECT array_to_string(flag_reasons, ',') FROM payment_config_review WHERE id = CAST(:id AS uuid)")
                .param("id", second).query(String.class).single());
        assertThat(reasons).contains("ACCOUNT_HOLDER_CHANGED");
        Response noEvidence = decider.client().send(HttpMethod.POST, "/api/v1/admin/payment-configuration-reviews/" + second + "/decision",
                Map.of("decision", "VERIFY", "reason", "x"), Map.of("Idempotency-Key", UUID.randomUUID().toString()));
        assertThat(noEvidence.status()).isEqualTo(422);
        decider.client().post("/api/v1/admin/auth/mfa-verification", Map.of("code", totp.codeAt(decider.secret(), clock.instant())));
        Response reverted = decider.client().send(HttpMethod.POST, "/api/v1/admin/payment-configuration-reviews/" + second + "/decision",
                Map.of("decision", "REVERT", "reason", "Holder change not explained"), Map.of("Idempotency-Key", UUID.randomUUID().toString()));
        assertThat(reverted.body().get("status").asString()).isEqualTo("REVERTED");
        Response after = seller.client().get("/api/v1/seller/stores/" + store + "/payment-settings");
        assertThat(after.body().toString()).contains("SOK DARA").contains("\"status\":\"ACTIVE\"");
        // Every change and decision is audited; audit details never contain the account number.
        assertThat(platform(() -> jdbc.sql("SELECT count(*) FROM audit_event WHERE store_id = :s AND action = 'payment.method_updated'")
                .param("s", store).query(Integer.class).single())).isEqualTo(2);
        assertThat(platform(() -> jdbc.sql("SELECT count(*) FROM audit_event WHERE store_id = :s AND action = 'payment.review_decided'")
                .param("s", store).query(Integer.class).single())).isEqualTo(2);
        assertThat(platform(() -> jdbc.sql("SELECT count(*) FROM audit_event WHERE CAST(details AS text) LIKE '%111222333%'")
                .query(Integer.class).single())).isZero();
    }

    @Test
    void detailsChangedDuringAReviewCannotBeVerifiedByADecisionAboutTheOldDetails() {
        Seller seller = sellerWithTelegram();
        UUID store = newStore(seller);
        seller.client().post("/api/v1/seller/auth/reauthentication", Map.of("password", STRONG_PASSWORD));
        String evidencePath = "/api/v1/seller/stores/" + store + "/payment-settings/methods/BANK_TRANSFER/ownership-evidence";
        putMethod(seller, store, "BANK_TRANSFER", Map.of("enabled", true, "accountName", "SOK DARA", "bankName", "Synthetic Bank",
                "accountNumber", "000111222333"), 0);
        assertThat(seller.client().multipart(evidencePath, Map.of(), "a.pdf", "application/pdf", pdf()).status()).isEqualTo(201);
        String seen = openReviewId(store);
        Admin admin = enrolledAdmin();
        String base = "/api/v1/admin/payment-configuration-reviews/";
        assertThat(admin.client().get(base + seen).body().get("detail").get("accountNumberMasked").asString()).endsWith("2333");

        // The seller changes the account, and even adds new evidence, while the administrator looks at the old one.
        assertThat(putMethod(seller, store, "BANK_TRANSFER", Map.of("enabled", true, "accountNumber", "000999888777"),
                version(seller, store, "BANK_TRANSFER")).status()).isEqualTo(200);
        assertThat(seller.client().multipart(evidencePath, Map.of(), "b.pdf", "application/pdf", pdf()).status()).isEqualTo(201);
        for (String decision : new String[] {"VERIFY", "KEEP_DISABLED", "REVERT"}) {
            assertThat(decide(admin, seen, decision).status()).isEqualTo(404);
        }
        assertThat(status(seller, store, "BANK_TRANSFER")).isEqualTo("PENDING_REVIEW");

        // One review is open; it shows the current details and can be decided.
        String current = openReviewId(store);
        assertThat(current).isNotEqualTo(seen);
        var detail = admin.client().get(base + current).body().get("detail");
        assertThat(detail.get("accountNumberMasked").asString()).endsWith("8777");
        assertThat(detail.get("evidence").size()).isEqualTo(2);
        assertThat(decide(admin, current, "VERIFY").body().get("status").asString()).isEqualTo("VERIFIED");
        assertThat(status(seller, store, "BANK_TRANSFER")).isEqualTo("ACTIVE");
        assertThat(platform(() -> jdbc.sql("SELECT count(*) FROM audit_event WHERE store_id = :s AND action = 'payment.review_restarted'")
                .param("s", store).query(Integer.class).single())).isEqualTo(1);
    }

    private String openReviewId(UUID store) {
        return platform(() -> jdbc.sql("SELECT CAST(id AS text) FROM payment_config_review WHERE store_id = :s AND status = 'FLAGGED'")
                .param("s", store).query(String.class).single());
    }

    private Response decide(Admin admin, String reviewId, String decision) {
        return admin.client().send(HttpMethod.POST, "/api/v1/admin/payment-configuration-reviews/" + reviewId + "/decision",
                Map.of("decision", decision, "reason", "Synthetic reason"), Map.of("Idempotency-Key", UUID.randomUUID().toString()));
    }

    @Test
    void cashMethodsNeedNoReviewAndKhqrImagesMustBelongToTheStore() {
        Seller seller = sellerWithTelegram();
        UUID store = newStore(seller);
        UUID otherStore = newStore(seller);
        seller.client().post("/api/v1/seller/auth/reauthentication", Map.of("password", STRONG_PASSWORD));
        assertThat(putMethod(seller, store, "CASH_ON_DELIVERY", Map.of("enabled", true), 0).status()).isEqualTo(200);
        assertThat(status(seller, store, "CASH_ON_DELIVERY")).isEqualTo("ACTIVE");
        Response qr = seller.client().multipart("/api/v1/seller/stores/" + otherStore + "/payment-settings/khqr-images", Map.of(),
                "qr.png", "image/png", png(200, 200));
        assertThat(qr.status()).isEqualTo(201);
        Response foreign = putMethod(seller, store, "KHQR", Map.of("enabled", true, "accountName", "SOK DARA",
                "khqrImageId", qr.body().get("mediaId").asString()), 0);
        assertThat(foreign.status()).isEqualTo(422);
        assertThat(status(seller, store, "KHQR")).isEqualTo("DISABLED");
    }

    @Test
    void administratorRestrictionsAndStoreTransitionsFollowTheStateMachines() {
        Admin admin = enrolledAdmin();
        Seller seller = sellerWithTelegram();
        UUID store = newStore(seller);
        String base = "/api/v1/admin/stores/" + store + "/lifecycle-transitions";
        Response suspendDraft = admin.client().send(HttpMethod.POST, base, Map.of("action", "SUSPEND", "reason", "Policy breach"),
                Map.of("Idempotency-Key", UUID.randomUUID().toString()));
        assertThat(suspendDraft.code()).isEqualTo("INVALID_STATE_TRANSITION");
        // Fixture: a published store (publication itself is blocked until IM3).
        ownerExecute("UPDATE store SET status = 'PUBLISHED', published_at = now() WHERE id = '" + store + "'");
        Response suspended = admin.client().send(HttpMethod.POST, base, Map.of("action", "SUSPEND", "reason", "Counterfeit goods report"),
                Map.of("Idempotency-Key", UUID.randomUUID().toString()));
        assertThat(suspended.body().get("status").asString()).isEqualTo("SUSPENDED");
        Response detail = admin.client().get("/api/v1/admin/stores/" + store);
        assertThat(detail.body().get("suspensionReason").asString()).isEqualTo("Counterfeit goods report");
        assertThat(detail.body().get("ownerUsername").asString()).isEqualTo(seller.username());
        assertThat(detail.body().get("ownerVerification").asString()).isEqualTo("NOT_SUBMITTED");
        assertThat(detail.body().get("ownerRestriction").asString()).isEqualTo("ACTIVE");
        assertThat(detail.body().toString()).doesNotContain("phone").doesNotContain("@example.test");
        Response reinstate = admin.client().send(HttpMethod.POST, base, Map.of("action", "REINSTATE", "reason", "Cleared"),
                Map.of("Idempotency-Key", UUID.randomUUID().toString()));
        assertThat(reinstate.code()).isIn("SELLER_RESTRICTED", "PUBLICATION_REQUIREMENTS_UNMET");
        Response restored = admin.client().send(HttpMethod.POST, base, Map.of("action", "RESTORE_TO_PAUSED", "reason", "Cleared"),
                Map.of("Idempotency-Key", UUID.randomUUID().toString()));
        assertThat(restored.body().get("status").asString()).isEqualTo("PAUSED");

        String sellerBase = "/api/v1/admin/sellers/" + seller.id() + "/restriction-transitions";
        Response restricted = admin.client().send(HttpMethod.POST, sellerBase, Map.of("action", "RESTRICT", "reason", "Fraud review"),
                Map.of("Idempotency-Key", UUID.randomUUID().toString()));
        assertThat(restricted.body().get("restriction").asString()).isEqualTo("RESTRICTED");
        assertThat(seller.client().get("/api/v1/seller/account").status()).isEqualTo(401);
        Response resolve = admin.client().send(HttpMethod.POST, sellerBase, Map.of("action", "RESOLVE_LOCKDOWN_TO_ACTIVE", "reason", "x"),
                Map.of("Idempotency-Key", UUID.randomUUID().toString()));
        assertThat(resolve.code()).isEqualTo("INVALID_STATE_TRANSITION");
        Response list = admin.client().get("/api/v1/admin/sellers?q=" + seller.username());
        assertThat(list.body().get("items").get(0).get("storeCount").asInt()).isEqualTo(1);
        // Sellers cannot use administrator endpoints.
        assertThat(sellerWithTelegram().client().get("/api/v1/admin/stores").status()).isIn(401, 403);
    }
}
