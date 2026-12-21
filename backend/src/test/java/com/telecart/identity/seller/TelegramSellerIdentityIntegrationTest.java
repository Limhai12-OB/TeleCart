package com.telecart.identity.seller;

import com.telecart.support.HttpClientSession;
import com.telecart.support.HttpClientSession.Response;
import com.telecart.support.Im2TestSupport;
import com.telecart.support.TelegramTestSigner;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;

import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * PROMPT-014A batch B: Telegram-first seller identity (PDV2-021 D-01..D-08; FR-AUTH-020..026;
 * owner decisions Q1-Q4, Q7) through the real validation, session and security filter chain.
 * Telegram launch data is synthetic and signed with the synthetic test bot token.
 */
class TelegramSellerIdentityIntegrationTest extends Im2TestSupport {

    private static final String SESSIONS = "/api/v1/seller/telegram-auth/sessions";
    private static final String TERMS = "provisional-2026-12";

    /** A client of the seller Mini App: no cookies, no CSRF token, only the in-memory bearer credential. */
    private HttpClientSession app() {
        return new HttpClientSession(mvc, SELLER_ORIGIN);
    }

    private String launch(long telegramUser) {
        return TelegramTestSigner.sign(TEST_BOT_TOKEN, telegramUser, "Sokha", "km", clock.instant(), null);
    }

    private Response start(long telegramUser) {
        return app().post(SESSIONS, Map.of("initData", launch(telegramUser)));
    }

    private String ticket(long telegramUser) {
        Response r = start(telegramUser);
        assertThat(r.status()).as(r.body().toString()).isEqualTo(200);
        assertThat(r.body().get("state").asString()).isEqualTo("NOT_LINKED");
        return r.body().get("enrolmentTicket").asString();
    }

    /** A new Telegram-first seller; returns the signed-in app client. */
    private HttpClientSession telegramSeller(long telegramUser) {
        Response r = app().post("/api/v1/seller/telegram-auth/registrations",
                Map.of("enrolmentTicket", ticket(telegramUser), "acceptedTermsVersion", TERMS));
        assertThat(r.status()).as(r.body().toString()).isEqualTo(201);
        return app().bearer(r.body().get("accessToken").asString());
    }

    private HttpClientSession linkedApp(long telegramUser, String username) {
        Response r = app().post("/api/v1/seller/telegram-auth/account-links",
                Map.of("enrolmentTicket", ticket(telegramUser), "username", username, "password", STRONG_PASSWORD));
        assertThat(r.status()).as(r.body().toString()).isEqualTo(201);
        return app().bearer(r.body().get("accessToken").asString());
    }

    private UUID accountOf(HttpClientSession client) {
        return UUID.fromString(client.get("/api/v1/seller/account/identity").body().get("sellerId").asString());
    }

    @Test
    void aNewSellerStartsInTelegramWithoutUsernamePasswordOrEmailAndReplaysAreRefused() {
        long user = newTelegramUser();
        String initData = launch(user);
        Response first = app().post(SESSIONS, Map.of("initData", initData));
        assertThat(first.status()).isEqualTo(200);
        assertThat(first.body().get("state").asString()).isEqualTo("NOT_LINKED");
        assertThat(first.body().has("accessToken")).isFalse();
        assertThat(first.raw().getHeader("Cache-Control")).contains("no-store");
        assertThat(first.setCookies()).isEmpty();
        // The same launch data is never accepted twice (replay), also not for registration.
        assertThat(app().post(SESSIONS, Map.of("initData", initData)).code()).isEqualTo("TELEGRAM_INIT_DATA_REPLAYED");

        String ticket = first.body().get("enrolmentTicket").asString();
        assertThat(app().post("/api/v1/seller/telegram-auth/registrations",
                Map.of("enrolmentTicket", ticket, "acceptedTermsVersion", "old-terms")).code()).isEqualTo("VALIDATION_FAILED");
        Response registered = app().post("/api/v1/seller/telegram-auth/registrations",
                Map.of("enrolmentTicket", ticket, "acceptedTermsVersion", TERMS));
        assertThat(registered.status()).as(registered.body().toString()).isEqualTo(201);
        assertThat(registered.setCookies()).isEmpty();
        assertThat(app().post("/api/v1/seller/telegram-auth/registrations",
                Map.of("enrolmentTicket", ticket, "acceptedTermsVersion", TERMS)).code()).isEqualTo("ENROLMENT_TICKET_INVALID");

        HttpClientSession seller = app().bearer(registered.body().get("accessToken").asString());
        UUID id = accountOf(seller);
        Map<String, Object> row = jdbc.sql("""
                SELECT username_normalized IS NULL AS no_user, password_hash IS NULL AS no_password, recovery_email IS NULL AS no_email,
                       created_via, terms_version_accepted FROM seller_account WHERE id = :id
                """).param("id", id).query().singleRow();
        assertThat(row).containsEntry("no_user", true).containsEntry("no_password", true).containsEntry("no_email", true)
                .containsEntry("created_via", "TELEGRAM").containsEntry("terms_version_accepted", TERMS);
        Map<String, Object> session = jdbc.sql("""
                SELECT credential_type, recent_auth_at IS NULL AS not_recent, remembered_device_id IS NULL AS no_device,
                       absolute_expires_at - created_at <= interval '24 hours' AS bounded FROM auth_session WHERE seller_id = :id
                """).param("id", id).query().singleRow();
        assertThat(session).containsEntry("credential_type", "MINI_APP").containsEntry("not_recent", true)
                .containsEntry("no_device", true).containsEntry("bounded", true);

        // The seller API works with the bearer credential alone: no cookie and no CSRF token.
        Response store = seller.send(HttpMethod.POST, "/api/v1/seller/stores", Map.of("name", "Synthetic Tea", "slug", uniqueSlug(),
                "primaryCurrency", "USD"), Map.of("Idempotency-Key", UUID.randomUUID().toString()));
        assertThat(store.status()).as(store.body().toString()).isEqualTo(201);

        // Fresh launch data of the same Telegram user signs straight in.
        Response again = start(user);
        assertThat(again.status()).isEqualTo(201);
        assertThat(again.body().get("state").asString()).isEqualTo("SIGNED_IN");
        assertThat(again.body().get("sellerId").asString()).isEqualTo(id.toString());
    }

    @Test
    void forgedOldAndForeignLaunchDataNeverSignsIn() {
        long user = newTelegramUser();
        telegramSeller(user);
        String valid = launch(user);
        String tampered = valid.replace("Sokha", "Dara");
        assertThat(app().post(SESSIONS, Map.of("initData", tampered)).code()).isEqualTo("TELEGRAM_INIT_DATA_INVALID");
        String otherBot = TelegramTestSigner.sign("987654321:another-synthetic-token-value", user, "Sokha", "km", clock.instant(), null);
        assertThat(app().post(SESSIONS, Map.of("initData", otherBot)).code()).isEqualTo("TELEGRAM_INIT_DATA_INVALID");
        String old = TelegramTestSigner.sign(TEST_BOT_TOKEN, user, "Sokha", "km", clock.instant().minus(Duration.ofMinutes(6)), null);
        assertThat(app().post(SESSIONS, Map.of("initData", old)).code()).isEqualTo("TELEGRAM_INIT_DATA_EXPIRED");
        // A Telegram user id supplied next to the launch data is ignored: the response names nobody.
        Response withClaim = app().post(SESSIONS, Map.of("initData", launch(newTelegramUser()), "telegramUserId", user));
        assertThat(withClaim.status()).isIn(200, 400);
        if (withClaim.status() == 200) {
            assertThat(withClaim.body().get("state").asString()).isEqualTo("NOT_LINKED");
        }
    }

    @Test
    void theSellerAppCredentialIsSeparateFromCustomerWebsiteAndAdministratorCredentials() {
        HttpClientSession seller = telegramSeller(newTelegramUser());
        assertThat(seller.get("/api/v1/seller/account/identity").status()).isEqualTo(200);
        String token = seller.bearer();
        // Not a customer token, never on administrator paths, never as a cookie.
        assertThat(new HttpClientSession(mvc, CUSTOMER_ORIGIN).bearer(token).get("/api/v1/customer/me").status()).isEqualTo(401);
        assertThat(new HttpClientSession(mvc, ADMIN_ORIGIN).bearer(token).get("/api/v1/admin/sellers").status()).isEqualTo(401);
        HttpClientSession asCookie = new HttpClientSession(mvc, SELLER_ORIGIN);
        asCookie.cookies().put("tc_sid", token);
        assertThat(asCookie.get("/api/v1/seller/account").status()).isEqualTo(401);

        // A website session secret is not a seller app credential.
        String username = uniqueUsername();
        HttpClientSession website = registeredSeller(username);
        String websiteSecret = website.cookies().get("tc_sid");
        assertThat(app().bearer(websiteSecret).get("/api/v1/seller/account").status()).isEqualTo(401);
        // A customer token is not a seller app credential.
        Response customer = new HttpClientSession(mvc, CUSTOMER_ORIGIN).post("/api/v1/customer/auth/telegram-sessions",
                Map.of("initData", launch(newTelegramUser())));
        assertThat(app().bearer(customer.body().get("accessToken").asString()).get("/api/v1/seller/account").status()).isEqualTo(401);

        // A bearer request that also carries a cookie keeps CSRF protection.
        HttpClientSession mixed = app().bearer(token);
        mixed.cookies().put("unrelated", "x");
        assertThat(mixed.send(HttpMethod.POST, "/api/v1/seller/stores", Map.of("name", "Mixed", "slug", uniqueSlug(), "primaryCurrency", "USD"),
                Map.of("Idempotency-Key", UUID.randomUUID().toString())).code()).isEqualTo("CSRF_TOKEN_INVALID");

        // Telegram sign-in is never recent authentication; this account has no password to confirm with.
        assertThat(seller.put("/api/v1/seller/account/recovery-email", Map.of("recoveryEmail", "a@example.test")).code())
                .isEqualTo("REAUTHENTICATION_REQUIRED");
        assertThat(seller.post("/api/v1/seller/auth/reauthentication", Map.of("password", STRONG_PASSWORD)).code())
                .isEqualTo("PASSWORD_NOT_SET");
    }

    @Test
    void sessionsExpireWhenIdleOrOldAndSignOutEndsOnlyTheAppSession() {
        long user = newTelegramUser();
        HttpClientSession seller = telegramSeller(user);
        clock.advance(Duration.ofMinutes(31));
        Response idle = seller.get("/api/v1/seller/account/identity");
        assertThat(idle.status()).isEqualTo(401);
        assertThat(idle.code()).isEqualTo("SESSION_EXPIRED");

        HttpClientSession aged = app().bearer(start(user).body().get("accessToken").asString());
        UUID id = accountOf(aged);
        clock.advance(Duration.ofHours(24).plusMinutes(1));
        jdbc.sql("UPDATE auth_session SET last_activity_at = :now WHERE seller_id = :s AND credential_type = 'MINI_APP' AND state = 'ACTIVE'")
                .param("now", java.sql.Timestamp.from(clock.instant().minusSeconds(30))).param("s", id).update();
        assertThat(aged.get("/api/v1/seller/account/identity").status()).isEqualTo(401);

        HttpClientSession one = app().bearer(start(user).body().get("accessToken").asString());
        HttpClientSession two = app().bearer(start(user).body().get("accessToken").asString());
        Response list = one.get("/api/v1/seller/auth/sessions");
        assertThat(list.body().get("items").toString()).contains("SELLER_APP");
        assertThat(one.delete("/api/v1/seller/telegram-auth/session").status()).isEqualTo(204);
        assertThat(one.get("/api/v1/seller/account/identity").status()).isEqualTo(401);
        assertThat(two.get("/api/v1/seller/account/identity").status()).isEqualTo(200);
    }

    @Test
    void anExistingAccountIsLinkedOnlyWithItsPasswordAndNeverMergedAutomatically() {
        Seller website = sellerWithTelegram(); // verified Telegram identity through seller_verification
        verifyRecoveryEmail(website.client(), website.id());
        // The verified Telegram identity is not a sign-in link: the same Telegram user is not signed in.
        String ticket = ticket(website.telegramUserId());
        Response wrong = app().post("/api/v1/seller/telegram-auth/account-links",
                Map.of("enrolmentTicket", ticket, "username", website.username(), "password", "not the right password 77"));
        assertThat(wrong.code()).isEqualTo("AUTHENTICATION_FAILED");
        // A mistyped password does not spend the ticket.
        Response linked = app().post("/api/v1/seller/telegram-auth/account-links",
                Map.of("enrolmentTicket", ticket, "username", website.username(), "password", STRONG_PASSWORD));
        assertThat(linked.status()).as(linked.body().toString()).isEqualTo(201);
        assertThat(linked.body().get("sellerId").asString()).isEqualTo(website.id().toString());
        assertThat(jdbc.sql("SELECT linked_via FROM seller_telegram_auth_link WHERE seller_id = :s AND status = 'ACTIVE'")
                .param("s", website.id()).query(String.class).single()).isEqualTo("PASSWORD_PROOF");
        assertThat(latestMail(website.id(), "TELEGRAM_SIGN_IN_LINKED").get("to").asString()).endsWith("@example.test");
        assertThat(website.client().get("/api/v1/seller/account/telegram-sign-in").body().get("linked").asBoolean()).isTrue();
        assertThat(website.client().get("/api/v1/seller/auth/sessions").body().get("items").toString()).contains("SELLER_APP");

        // A second Telegram account cannot take over the linked seller.
        Response second = app().post("/api/v1/seller/telegram-auth/account-links",
                Map.of("enrolmentTicket", ticket(newTelegramUser()), "username", website.username(), "password", STRONG_PASSWORD));
        assertThat(second.code()).isEqualTo("SELLER_ALREADY_LINKED");
        assertThat(start(website.telegramUserId()).body().get("sellerId").asString()).isEqualTo(website.id().toString());

        // A Telegram user who is linked cannot be linked to another seller: the launch signs in, no ticket.
        assertThat(start(website.telegramUserId()).body().has("enrolmentTicket")).isFalse();
    }

    @Test
    void turningTelegramSignInOffNeedsARecentPasswordEndsAppSessionsAndLinkingAgainWorks() {
        String username = uniqueUsername();
        HttpClientSession website = registeredSeller(username);
        UUID id = sellerId(username);
        long user = newTelegramUser();
        HttpClientSession appSession = linkedApp(user, username);

        clock.advance(Duration.ofMinutes(11)); // beyond the recent-authentication window
        assertThat(website.get("/api/v1/seller/account").status()).isEqualTo(200);
        assertThat(website.delete("/api/v1/seller/account/telegram-sign-in").code()).isEqualTo("REAUTHENTICATION_REQUIRED");
        assertThat(appSession.get("/api/v1/seller/account/identity").status()).isEqualTo(200);
        assertThat(website.post("/api/v1/seller/auth/reauthentication", Map.of("password", STRONG_PASSWORD)).status()).isEqualTo(200);
        assertThat(website.delete("/api/v1/seller/account/telegram-sign-in").status()).isEqualTo(204);
        assertThat(appSession.get("/api/v1/seller/account/identity").status()).isEqualTo(401);
        assertThat(jdbc.sql("SELECT count(*) FROM auth_session WHERE seller_id = :s AND credential_type = 'MINI_APP' AND state = 'REVOKED' "
                + "AND revoke_reason = 'TELEGRAM_UNLINKED'").param("s", id).query(Long.class).single()).isEqualTo(1L);
        assertThat(website.get("/api/v1/seller/account").status()).isEqualTo(200); // the website session stays
        assertThat(jdbc.sql("SELECT count(*) FROM audit_event WHERE action = 'seller.telegram_unlink' AND actor_id = :s")
                .param("s", id).query(Long.class).single()).isEqualTo(1L);

        // After unlinking, the Telegram launch no longer signs in; linking again needs the password again.
        Response relinked = app().post("/api/v1/seller/telegram-auth/account-links",
                Map.of("enrolmentTicket", ticket(user), "username", username, "password", STRONG_PASSWORD));
        assertThat(relinked.status()).isEqualTo(201);
        assertThat(jdbc.sql("SELECT count(*) FROM seller_telegram_auth_link WHERE seller_id = :s").param("s", id)
                .query(Long.class).single()).isEqualTo(2L);

        // The only way into a Telegram-first account cannot be removed.
        HttpClientSession telegramOnly = telegramSeller(newTelegramUser());
        assertThat(telegramOnly.delete("/api/v1/seller/account/telegram-sign-in").code()).isEqualTo("REAUTHENTICATION_REQUIRED");
        assertThat(telegramOnly.get("/api/v1/seller/account/telegram-sign-in").body().get("canUnlink").asBoolean()).isFalse();
    }

    @Test
    void concurrentRegistrationsAndLinksCreateAtMostOneActiveLinkPerSideAndNoOtherSessions() throws Exception {
        long user = newTelegramUser();
        List<String> tickets = List.of(ticket(user), ticket(user), ticket(user), ticket(user));
        List<Integer> statuses = runConcurrently(tickets.stream().<Callable<Integer>>map(t -> () -> app().post(
                "/api/v1/seller/telegram-auth/registrations", Map.of("enrolmentTicket", t, "acceptedTermsVersion", TERMS)).status()).toList());
        assertThat(statuses.stream().filter(s -> s == 201).count()).isEqualTo(1);
        assertThat(statuses).allMatch(s -> s == 201 || s == 409);
        assertThat(jdbc.sql("SELECT count(*) FROM seller_telegram_auth_link WHERE telegram_user_id = :u").param("u", user)
                .query(Long.class).single()).isEqualTo(1L);

        String username = uniqueUsername();
        registeredSeller(username);
        UUID id = sellerId(username);
        long sessionsBefore = jdbc.sql("SELECT count(*) FROM auth_session WHERE seller_id = :s").param("s", id).query(Long.class).single();
        List<String> foreign = List.of(ticket(newTelegramUser()), ticket(newTelegramUser()), ticket(newTelegramUser()));
        List<Integer> links = runConcurrently(foreign.stream().<Callable<Integer>>map(t -> () -> app().post(
                "/api/v1/seller/telegram-auth/account-links", Map.of("enrolmentTicket", t, "username", username,
                        "password", STRONG_PASSWORD)).status()).toList());
        assertThat(links.stream().filter(s -> s == 201).count()).isEqualTo(1);
        assertThat(jdbc.sql("SELECT count(*) FROM seller_telegram_auth_link WHERE seller_id = :s AND status = 'ACTIVE'").param("s", id)
                .query(Long.class).single()).isEqualTo(1L);
        // Exactly one new session: the seller app session of the successful link.
        assertThat(jdbc.sql("SELECT count(*) FROM auth_session WHERE seller_id = :s").param("s", id).query(Long.class).single())
                .isEqualTo(sessionsBefore + 1);
    }

    @Test
    void theFirstPasswordNeedsAFreshTelegramSignInAndEndsOtherSessions() {
        long user = newTelegramUser();
        HttpClientSession older = telegramSeller(user);
        clock.advance(Duration.ofMinutes(11));
        assertThat(older.post("/api/v1/seller/account/password-enrolment", Map.of("username", uniqueUsername(), "password", STRONG_PASSWORD))
                .code()).isEqualTo("TELEGRAM_SIGN_IN_REQUIRED");
        HttpClientSession fresh = app().bearer(start(user).body().get("accessToken").asString());
        String taken = uniqueUsername();
        registeredSeller(taken);
        assertThat(fresh.post("/api/v1/seller/account/password-enrolment", Map.of("username", taken, "password", STRONG_PASSWORD))
                .code()).isEqualTo("REGISTRATION_REFUSED");
        String username = uniqueUsername();
        Response enrolled = fresh.post("/api/v1/seller/account/password-enrolment", Map.of("username", username, "password", STRONG_PASSWORD));
        assertThat(enrolled.status()).as(enrolled.body().toString()).isEqualTo(200);
        assertThat(enrolled.body().get("passwordSet").asBoolean()).isTrue();
        assertThat(fresh.post("/api/v1/seller/account/password-enrolment", Map.of("username", uniqueUsername(), "password", STRONG_PASSWORD))
                .code()).isEqualTo("PASSWORD_ALREADY_SET");
        assertThat(older.get("/api/v1/seller/account/identity").status()).isEqualTo(401);
        assertThat(fresh.get("/api/v1/seller/account/identity").status()).isEqualTo(200);
        // Setting the password is not recent authentication; confirming it is.
        assertThat(fresh.put("/api/v1/seller/account/recovery-email/code-delivery", Map.of("recoveryEmail", "x@example.test")).status())
                .isEqualTo(200); // the first address needs only the fresh Telegram sign-in
        assertThat(fresh.put("/api/v1/seller/account/recovery-email/code-delivery", Map.of("recoveryEmail", "y@example.test")).code())
                .isEqualTo("REAUTHENTICATION_REQUIRED");
        Response reauthenticated = fresh.post("/api/v1/seller/auth/reauthentication", Map.of("password", STRONG_PASSWORD));
        assertThat(reauthenticated.status()).isEqualTo(200);
        assertThat(reauthenticated.setCookies()).isEmpty(); // a bearer request never receives a cookie
        Response replaced = fresh.put("/api/v1/seller/account/recovery-email/code-delivery", Map.of("recoveryEmail", "y@example.test"));
        assertThat(replaced.status()).as(replaced.body().toString()).isEqualTo(200);
        // The website sign-in now works with the new username and password.
        HttpClientSession website = seller();
        assertThat(website.post("/api/v1/seller/auth/login", Map.of("username", username, "password", STRONG_PASSWORD)).status())
                .isEqualTo(200);
    }

    @Test
    void recoveryEmailCodesAreSingleUseLimitedAndBoundToTheAddress() {
        HttpClientSession seller = telegramSeller(newTelegramUser());
        UUID id = accountOf(seller);
        assertThat(seller.post("/api/v1/seller/account/recovery-email/codes", null).code()).isEqualTo("NO_EMAIL_TO_CONFIRM");
        Response set = seller.put("/api/v1/seller/account/recovery-email/code-delivery", Map.of("recoveryEmail", "Owner@Example.test"));
        assertThat(set.status()).isEqualTo(200);
        assertThat(set.body().get("recoveryEmailVerified").asBoolean()).isFalse();
        assertThat(set.body().get("recoveryEmailMasked").asString()).doesNotContain("wner");
        String code = latestMail(id, "EMAIL_CODE").get("link").asString();
        assertThat(code).matches("^[0-9]{6}$");
        assertThat(jdbc.sql("SELECT count(*) FROM one_time_token WHERE subject_id = :s AND purpose = 'EMAIL_CODE' AND token_hash = sha256(convert_to(:c, 'UTF8'))")
                .param("s", id).param("c", code).query(Long.class).single()).isZero(); // never stored as a plain digest

        String wrongCode = code.equals("000000") ? "111111" : "000000";
        assertThat(seller.post("/api/v1/seller/account/recovery-email/code-confirmation", Map.of("code", wrongCode)).code())
                .isEqualTo("CODE_INVALID");
        assertThat(jdbc.sql("SELECT attempts FROM one_time_token WHERE subject_id = :s AND purpose = 'EMAIL_CODE' AND consumed_at IS NULL")
                .param("s", id).query(Integer.class).single()).isEqualTo(1);
        Response confirmed = seller.post("/api/v1/seller/account/recovery-email/code-confirmation", Map.of("code", code));
        assertThat(confirmed.status()).isEqualTo(200);
        assertThat(confirmed.body().get("recoveryEmailVerified").asBoolean()).isTrue();
        assertThat(seller.post("/api/v1/seller/account/recovery-email/code-confirmation", Map.of("code", code)).code())
                .isEqualTo("CODE_INVALID");

        // Five wrong attempts spend a code; the right code no longer works.
        HttpClientSession other = telegramSeller(newTelegramUser());
        UUID otherId = accountOf(other);
        other.put("/api/v1/seller/account/recovery-email/code-delivery", Map.of("recoveryEmail", "second@example.test"));
        String otherCode = latestMail(otherId, "EMAIL_CODE").get("link").asString();
        String miss = otherCode.equals("000000") ? "111111" : "000000";
        for (int i = 0; i < 5; i++) {
            assertThat(other.post("/api/v1/seller/account/recovery-email/code-confirmation", Map.of("code", miss)).code()).isEqualTo("CODE_INVALID");
        }
        assertThat(other.post("/api/v1/seller/account/recovery-email/code-confirmation", Map.of("code", otherCode)).code())
                .isEqualTo("CODE_INVALID");
        // Sending is limited.
        for (int i = 0; i < 3; i++) {
            assertThat(other.post("/api/v1/seller/account/recovery-email/codes", null).status()).isEqualTo(204);
        }
        assertThat(other.post("/api/v1/seller/account/recovery-email/codes", null).status()).isEqualTo(429);
        // A code sent before the address changed does not confirm the new address.
        jdbc.sql("DELETE FROM auth_throttle").update();
        String beforeChange = latestMail(otherId, "EMAIL_CODE").get("link").asString();
        jdbc.sql("UPDATE seller_account SET recovery_email = 'changed@example.test' WHERE id = :s").param("s", otherId).update();
        assertThat(other.post("/api/v1/seller/account/recovery-email/code-confirmation", Map.of("code", beforeChange)).code())
                .isEqualTo("CODE_INVALID");
    }

    // ---------------------------------------------------------------- IM2 linking criteria (AC-T008-039, 041, 043, 061)

    @Test
    void concurrentTelegramVerificationLinksVerifyAtMostOneSellerAndCreateNoSessions() throws Exception {
        long user = newTelegramUser();
        List<HttpClientSession> sellers = new ArrayList<>();
        List<String> urls = new ArrayList<>();
        for (int i = 0; i < 3; i++) {
            String username = uniqueUsername();
            HttpClientSession client = registeredSeller(username);
            sellers.add(client);
            urls.add(client.post("/api/v1/seller/verification/telegram-links", null).body().get("url").asString());
        }
        long sessionsBefore = jdbc.sql("SELECT count(*) FROM auth_session").query(Long.class).single();
        runConcurrently(urls.stream().<Callable<Integer>>map(u -> () -> completeDeepLink(u, user).status()).toList());
        assertThat(jdbc.sql("SELECT count(*) FROM seller_verification WHERE telegram_user_id = :u").param("u", user)
                .query(Long.class).single()).isEqualTo(1L);
        long verified = sellers.stream().filter(c -> c.get("/api/v1/seller/account").body().get("telegramVerified").asBoolean()).count();
        assertThat(verified).isEqualTo(1);
        // AC-T008-041: completing links through the bot creates no session of any kind.
        assertThat(jdbc.sql("SELECT count(*) FROM auth_session").query(Long.class).single()).isEqualTo(sessionsBefore);
        assertThat(jdbc.sql("SELECT count(*) FROM seller_telegram_auth_link WHERE telegram_user_id = :u").param("u", user)
                .query(Long.class).single()).isZero();
    }

    @Test
    void theNotificationLinkCanBeLinkedAgainAfterACompletedUnlink() {
        Seller seller = sellerWithTelegram();
        String url = seller.client().post("/api/v1/seller/telegram-link/tokens", null).body().get("url").asString();
        completeDeepLink(url, seller.telegramUserId());
        assertThat(seller.client().get("/api/v1/seller/telegram-link").body().get("linked").asBoolean()).isTrue();
        assertThat(seller.client().delete("/api/v1/seller/telegram-link").status()).isEqualTo(204);
        assertThat(seller.client().get("/api/v1/seller/telegram-link").body().get("linked").asBoolean()).isFalse();
        String again = seller.client().post("/api/v1/seller/telegram-link/tokens", null).body().get("url").asString();
        completeDeepLink(again, seller.telegramUserId());
        assertThat(seller.client().get("/api/v1/seller/telegram-link").body().get("linked").asBoolean()).isTrue();
        assertThat(jdbc.sql("SELECT count(*) FROM bot_link WHERE seller_id = :s").param("s", seller.id()).query(Long.class).single())
                .isEqualTo(2L);
        // The notification link never signs in to the seller app.
        assertThat(start(seller.telegramUserId()).body().get("state").asString()).isEqualTo("NOT_LINKED");
    }

    @Test
    void concurrentReviewDecisionsApplyExactlyOnce() throws Exception {
        Seller seller = sellerWithTelegram();
        verifyPhone(seller, uniquePhone());
        assertThat(submit(seller).status()).isEqualTo(201);
        UUID submission = jdbc.sql("SELECT id FROM seller_verification WHERE seller_id = :s").param("s", seller.id())
                .query(UUID.class).single();
        Admin admin = enrolledAdmin();
        long decisionsBefore = jdbc.sql("SELECT count(*) FROM verification_decision WHERE seller_id = :s").param("s", seller.id())
                .query(Long.class).single();
        List<Callable<Integer>> decisions = new ArrayList<>();
        for (int i = 0; i < 4; i++) {
            Map<String, Object> body = i % 2 == 0 ? Map.of("decision", "APPROVE")
                    : Map.of("decision", "REJECT", "note", "Synthetic rejection for a concurrency test.");
            decisions.add(() -> admin.client().send(HttpMethod.POST, "/api/v1/admin/verification-submissions/" + submission + "/decision",
                    body, Map.of("Idempotency-Key", UUID.randomUUID().toString())).status());
        }
        List<Integer> statuses = runConcurrently(decisions);
        assertThat(statuses.stream().filter(s -> s == 200).count()).isEqualTo(1);
        assertThat(jdbc.sql("SELECT count(*) FROM verification_decision WHERE seller_id = :s").param("s", seller.id())
                .query(Long.class).single()).isEqualTo(decisionsBefore + 1);
        assertThat(jdbc.sql("""
                SELECT count(*) FROM audit_event WHERE action IN ('seller.verification_approved', 'seller.verification_rejected')
                   AND outcome = 'SUCCESS' AND (target_id = :t OR target_id = :s)
                """).param("t", submission.toString()).param("s", seller.id().toString()).query(Long.class).single()).isEqualTo(1L);
    }

    private static List<Integer> runConcurrently(List<Callable<Integer>> tasks) throws Exception {
        ExecutorService pool = Executors.newFixedThreadPool(tasks.size());
        try {
            List<Future<Integer>> futures = pool.invokeAll(tasks);
            List<Integer> results = new ArrayList<>();
            for (Future<Integer> f : futures) {
                results.add(f.get());
            }
            return results;
        } finally {
            pool.shutdown();
        }
    }
}
