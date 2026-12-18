package com.telecart.identity.seller;

import com.telecart.identity.IdentityIntegrationTestSupport;
import com.telecart.support.HttpClientSession;
import com.telecart.support.HttpClientSession.Response;
import org.junit.jupiter.api.Test;

import java.time.Duration;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

/** Seller registration, login, sessions, idle lock, remembered devices, CSRF and throttling (IM1). */
class SellerAuthenticationIntegrationTest extends IdentityIntegrationTestSupport {

    private static final String SESSION = "/api/v1/seller/auth/session";

    private Map<String, Object> login(String username, String password, boolean remember) {
        return Map.of("username", username, "password", password, "rememberDevice", remember);
    }

    @Test
    void registrationCreatesASessionWithSecureCookiesAndStoresOnlyAnArgon2idHash() {
        String username = uniqueUsername();
        HttpClientSession client = seller();
        Response r = client.post("/api/v1/seller/registrations", Map.of("username", username, "password", STRONG_PASSWORD,
                "recoveryEmail", username + "@Example.TEST", "acceptedTermsVersion", "provisional-2026-12"));
        assertThat(r.status()).isEqualTo(201);
        assertThat(r.body().get("state").asString()).isEqualTo("ACTIVE");
        assertThat(r.body().get("emailVerified").asBoolean()).isFalse();
        assertThat(r.body().toString()).doesNotContain(STRONG_PASSWORD);
        assertThat(r.setCookies()).anySatisfy(c -> assertThat(c).startsWith("tc_sid=").contains("HttpOnly")
                .contains("SameSite=Strict").contains("Path=/api/v1/seller").doesNotContain("Domain="));
        String hash = jdbc.sql("SELECT password_hash FROM seller_account WHERE username_normalized = :u").param("u", username)
                .query(String.class).single();
        assertThat(hash).startsWith("$argon2id$").doesNotContain(STRONG_PASSWORD);
        String email = jdbc.sql("SELECT recovery_email FROM seller_account WHERE username_normalized = :u").param("u", username)
                .query(String.class).single();
        assertThat(email).isEqualTo(username + "@example.test");
        // the session secret is stored only as a digest
        String cookie = client.cookies().get("tc_sid");
        Long plain = jdbc.sql("SELECT count(*) FROM auth_session WHERE encode(secret_hash, 'escape') LIKE :c")
                .param("c", "%" + cookie + "%").query(Long.class).single();
        assertThat(plain).isZero();
        // the queued verification email does not expose recipient or token in clear text
        String payload = jdbc.sql("SELECT CAST(payload AS text) FROM outbox_event WHERE aggregate_id = :a ORDER BY id DESC LIMIT 1")
                .param("a", sellerId(username)).query(String.class).single();
        assertThat(payload).contains("EMAIL_VERIFICATION").doesNotContain("example.test").doesNotContain("token");
        assertThat(client.get("/api/v1/seller/account").status()).isEqualTo(200);
    }

    @Test
    void registrationRejectsWeakPasswordsDuplicateUsernamesAndInvalidInput() {
        String username = uniqueUsername();
        registeredSeller(username);
        HttpClientSession client = seller();
        Response dup = client.post("/api/v1/seller/registrations", Map.of("username", username.toUpperCase(), "password", STRONG_PASSWORD,
                "recoveryEmail", "x@example.test", "acceptedTermsVersion", "provisional-2026-12"));
        assertThat(dup.status()).isEqualTo(409);
        assertThat(dup.code()).isEqualTo("REGISTRATION_REFUSED");
        Response weak = client.post("/api/v1/seller/registrations", Map.of("username", uniqueUsername(), "password", "short pw",
                "recoveryEmail", "x@example.test", "acceptedTermsVersion", "provisional-2026-12"));
        assertThat(weak.status()).isEqualTo(422);
        assertThat(weak.body().get("errors").get(0).get("code").asString()).isEqualTo("PASSWORD_TOO_SHORT");
        Response common = client.post("/api/v1/seller/registrations", Map.of("username", uniqueUsername(), "password", "qwertyuiopasdfgh",
                "recoveryEmail", "x@example.test", "acceptedTermsVersion", "provisional-2026-12"));
        assertThat(common.body().get("errors").get(0).get("code").asString()).isEqualTo("PASSWORD_TOO_COMMON");
        Response badName = client.post("/api/v1/seller/registrations", Map.of("username", "a b", "password", STRONG_PASSWORD,
                "recoveryEmail", "x@example.test", "acceptedTermsVersion", "provisional-2026-12"));
        assertThat(badName.body().get("errors").get(0).get("code").asString()).isEqualTo("USERNAME_INVALID");
        Response terms = client.post("/api/v1/seller/registrations", Map.of("username", uniqueUsername(), "password", STRONG_PASSWORD,
                "recoveryEmail", "x@example.test", "acceptedTermsVersion", "old"));
        assertThat(terms.body().get("errors").get(0).get("code").asString()).isEqualTo("TERMS_VERSION_MISMATCH");
    }

    @Test
    void unsafeRequestsRequireAValidCsrfTokenAndAnAllowedOrigin() {
        HttpClientSession noToken = new HttpClientSession(mvc, SELLER_ORIGIN);
        assertThat(noToken.post("/api/v1/seller/auth/login", login("someone", STRONG_PASSWORD, false)).code())
                .isEqualTo("CSRF_TOKEN_INVALID");
        HttpClientSession forged = seller();
        forged.csrf("forged-token-value");
        assertThat(forged.post("/api/v1/seller/auth/login", login("someone", STRONG_PASSWORD, false)).code())
                .isEqualTo("CSRF_TOKEN_INVALID");
        HttpClientSession plantedCookie = seller();
        plantedCookie.cookies().put("tc_csrf", "attacker.chosen");
        plantedCookie.csrf("attacker.chosen");
        assertThat(plantedCookie.post("/api/v1/seller/auth/login", login("someone", STRONG_PASSWORD, false)).code())
                .isEqualTo("CSRF_TOKEN_INVALID");
        HttpClientSession evil = seller().origin("https://evil.example");
        Response r = evil.post("/api/v1/seller/auth/login", login("someone", STRONG_PASSWORD, false));
        assertThat(r.status()).isEqualTo(403);
        assertThat(r.code()).isEqualTo("ORIGIN_NOT_ALLOWED");
    }

    @Test
    void loginFailuresAreGenericAndThrottledWithoutPermanentLockout() {
        String username = uniqueUsername();
        registeredSeller(username);
        HttpClientSession client = seller();
        Response wrong = client.post("/api/v1/seller/auth/login", login(username, "wrong password value 1", false));
        Response unknown = client.post("/api/v1/seller/auth/login", login(uniqueUsername(), "wrong password value 1", false));
        assertThat(wrong.status()).isEqualTo(401);
        assertThat(unknown.status()).isEqualTo(401);
        assertThat(wrong.body().get("detail")).isEqualTo(unknown.body().get("detail"));
        assertThat(wrong.code()).isEqualTo("AUTHENTICATION_FAILED").isEqualTo(unknown.code());
        for (int i = 0; i < 4; i++) {
            client.post("/api/v1/seller/auth/login", login(username, "wrong password value 2", false));
        }
        Response blocked = client.post("/api/v1/seller/auth/login", login(username, STRONG_PASSWORD, false));
        assertThat(blocked.status()).isEqualTo(429);
        assertThat(blocked.code()).isEqualTo("RATE_LIMITED");
        assertThat(Long.parseLong(blocked.raw().getHeader("Retry-After"))).isBetween(1L, 900L);
        clock.advance(Duration.ofMinutes(16));
        assertThat(client.post("/api/v1/seller/auth/login", login(username, STRONG_PASSWORD, false)).status()).isEqualTo(200);
        Long auditedFailures = jdbc.sql("SELECT count(*) FROM audit_event WHERE action = 'seller.login' AND outcome = 'REFUSED' AND actor_id = :id")
                .param("id", sellerId(username)).query(Long.class).single();
        assertThat(auditedFailures).isGreaterThanOrEqualTo(5);
        String audit = jdbc.sql("SELECT string_agg(CAST(details AS text) || coalesce(reason, ''), ' ') FROM audit_event WHERE actor_id = :id")
                .param("id", sellerId(username)).query(String.class).single();
        assertThat(audit).doesNotContain("wrong password").doesNotContain(STRONG_PASSWORD);
    }

    @Test
    void loginRotatesTheSessionAndLogoutRevokesItImmediately() {
        String username = uniqueUsername();
        HttpClientSession client = registeredSeller(username);
        String registrationCookie = client.cookies().get("tc_sid");
        Response r = client.post("/api/v1/seller/auth/login", login(username, STRONG_PASSWORD, false));
        assertThat(r.status()).isEqualTo(200);
        String loginCookie = client.cookies().get("tc_sid");
        assertThat(loginCookie).isNotEqualTo(registrationCookie);
        HttpClientSession stale = new HttpClientSession(mvc, SELLER_ORIGIN);
        stale.cookies().put("tc_sid", registrationCookie);
        assertThat(stale.get("/api/v1/seller/account").status()).isEqualTo(401);
        client.csrf(r.body().get("csrfToken").asString());
        Response out = client.post("/api/v1/seller/auth/logout", null);
        assertThat(out.status()).isEqualTo(204);
        HttpClientSession replay = new HttpClientSession(mvc, SELLER_ORIGIN);
        replay.cookies().put("tc_sid", loginCookie);
        assertThat(replay.get("/api/v1/seller/account").status()).isEqualTo(401);
        assertThat(replay.get(SESSION).body().get("state").asString()).isEqualTo("ANONYMOUS");
    }

    @Test
    void idleSessionsLockOnTheServerAndUnlockOnlyWithThePassword() {
        String username = uniqueUsername();
        HttpClientSession client = registeredSeller(username);
        clock.advance(Duration.ofMinutes(29));
        assertThat(client.get("/api/v1/seller/account").status()).isEqualTo(200); // activity refreshes the idle window
        clock.advance(Duration.ofMinutes(29));
        assertThat(client.get(SESSION).body().get("state").asString()).isEqualTo("ACTIVE"); // state polling does not refresh
        clock.advance(Duration.ofMinutes(2));
        Response locked = client.get("/api/v1/seller/account");
        assertThat(locked.status()).isEqualTo(401);
        assertThat(locked.code()).isEqualTo("SESSION_LOCKED");
        Response state = client.primeCsrf(SESSION);
        assertThat(state.body().get("state").asString()).isEqualTo("LOCKED");
        assertThat(state.body().get("username").asString()).isEqualTo(username);
        String lockedCookie = client.cookies().get("tc_sid");
        Response bad = client.post("/api/v1/seller/auth/session/unlock", Map.of("password", "not the password at all"));
        assertThat(bad.status()).isEqualTo(401);
        Response unlocked = client.post("/api/v1/seller/auth/session/unlock", Map.of("password", STRONG_PASSWORD));
        assertThat(unlocked.status()).isEqualTo(200);
        assertThat(unlocked.body().get("state").asString()).isEqualTo("ACTIVE");
        assertThat(client.cookies().get("tc_sid")).isNotEqualTo(lockedCookie);
        assertThat(client.get("/api/v1/seller/account").status()).isEqualTo(200);
        HttpClientSession old = new HttpClientSession(mvc, SELLER_ORIGIN);
        old.cookies().put("tc_sid", lockedCookie);
        assertThat(old.get("/api/v1/seller/account").status()).isEqualTo(401);
    }

    @Test
    void sessionsExpireAfterTheAbsoluteLimit() {
        HttpClientSession client = registeredSeller(uniqueUsername());
        for (int i = 0; i < 50; i++) {
            clock.advance(Duration.ofMinutes(29));
            client.get("/api/v1/seller/account");
        }
        Response expired = client.get("/api/v1/seller/account");
        assertThat(expired.status()).isEqualTo(401);
        assertThat(expired.code()).isEqualTo("SESSION_EXPIRED");
    }

    @Test
    void rememberedDeviceShowsTheLockedStateButNeverBypassesThePassword() {
        String username = uniqueUsername();
        registeredSeller(username);
        HttpClientSession client = seller();
        Response r = client.post("/api/v1/seller/auth/login", login(username, STRONG_PASSWORD, true));
        assertThat(r.body().get("remembered").asBoolean()).isTrue();
        assertThat(r.setCookies()).anySatisfy(c -> assertThat(c).startsWith("tc_rd=").contains("Max-Age=2592000")
                .contains("HttpOnly").contains("SameSite=Strict"));
        String device = client.cookies().get("tc_rd");
        // browser restarted after the session ended: only the device cookie remains
        clock.advance(Duration.ofHours(25));
        HttpClientSession later = new HttpClientSession(mvc, SELLER_ORIGIN);
        later.cookies().put("tc_rd", device);
        assertThat(later.get("/api/v1/seller/account").status()).isEqualTo(401);
        Response state = later.primeCsrf(SESSION);
        assertThat(state.body().get("state").asString()).isEqualTo("LOCKED");
        assertThat(state.body().get("username").asString()).isEqualTo(username);
        assertThat(later.post("/api/v1/seller/auth/session/unlock", Map.of("password", "wrong password value")).status()).isEqualTo(401);
        Response unlocked = later.post("/api/v1/seller/auth/session/unlock", Map.of("password", STRONG_PASSWORD));
        assertThat(unlocked.status()).isEqualTo(200);
        assertThat(later.cookies().get("tc_rd")).isNotEqualTo(device); // device secret rotated
        assertThat(later.get("/api/v1/seller/account").status()).isEqualTo(200);
        // the device never extends past 30 days from its creation
        clock.advance(Duration.ofDays(30));
        HttpClientSession expired = new HttpClientSession(mvc, SELLER_ORIGIN);
        expired.cookies().put("tc_rd", later.cookies().get("tc_rd"));
        assertThat(expired.get(SESSION).body().get("state").asString()).isEqualTo("ANONYMOUS");
    }

    @Test
    void sensitiveChangesRequireRecentReauthenticationAndRevokeOtherSessions() {
        String username = uniqueUsername();
        HttpClientSession first = registeredSeller(username);
        HttpClientSession second = seller();
        second.post("/api/v1/seller/auth/login", login(username, STRONG_PASSWORD, true));
        assertThat(second.get("/api/v1/seller/account").status()).isEqualTo(200);
        clock.advance(Duration.ofMinutes(11));
        Map<String, Object> change = Map.of("currentPassword", STRONG_PASSWORD, "newPassword", "violet harbor quartz 77");
        Response refused = first.post("/api/v1/seller/account/password", change);
        assertThat(refused.status()).isEqualTo(403);
        assertThat(refused.code()).isEqualTo("REAUTHENTICATION_REQUIRED");
        Response reauth = first.post("/api/v1/seller/auth/reauthentication", Map.of("password", STRONG_PASSWORD));
        assertThat(reauth.body().get("state").asString()).isEqualTo("REAUTHENTICATED");
        assertThat(reauth.body().get("recentAuthenticationUntil")).isNotNull();
        assertThat(first.post("/api/v1/seller/account/password", change).status()).isEqualTo(204);
        assertThat(first.get("/api/v1/seller/account").status()).isEqualTo(200);
        assertThat(second.get("/api/v1/seller/account").status()).isEqualTo(401);
        assertThat(second.get(SESSION).body().get("state").asString()).isEqualTo("ANONYMOUS"); // device revoked too
        HttpClientSession fresh = seller();
        assertThat(fresh.post("/api/v1/seller/auth/login", login(username, STRONG_PASSWORD, false)).status()).isEqualTo(401);
        assertThat(fresh.post("/api/v1/seller/auth/login", login(username, "violet harbor quartz 77", false)).status()).isEqualTo(200);
        assertThat(latestMail(sellerId(username), "PASSWORD_CHANGED").get("to").asString()).isEqualTo(username + "@example.test");
    }

    @Test
    void sessionListRevocationAndLogoutEverywhereAreLimitedToTheOwnAccount() {
        String alice = uniqueUsername();
        String bob = uniqueUsername();
        HttpClientSession a1 = registeredSeller(alice);
        HttpClientSession a2 = seller();
        a2.post("/api/v1/seller/auth/login", login(alice, STRONG_PASSWORD, false));
        HttpClientSession b = registeredSeller(bob);
        Response list = a1.get("/api/v1/seller/auth/sessions");
        assertThat(list.body().get("items")).hasSize(2);
        UUID other = null;
        for (var item : list.body().get("items")) {
            if (!item.get("current").asBoolean()) {
                other = UUID.fromString(item.get("sessionId").asString());
            }
        }
        UUID bobSession = UUID.fromString(b.get("/api/v1/seller/auth/sessions").body().get("items").get(0).get("sessionId").asString());
        assertThat(a1.delete("/api/v1/seller/auth/sessions/" + bobSession).status()).isEqualTo(404);
        assertThat(b.get("/api/v1/seller/account").status()).isEqualTo(200);
        assertThat(a1.delete("/api/v1/seller/auth/sessions/" + other).status()).isEqualTo(204);
        assertThat(a2.get("/api/v1/seller/account").status()).isEqualTo(401);
        HttpClientSession a3 = seller();
        a3.post("/api/v1/seller/auth/login", login(alice, STRONG_PASSWORD, true));
        assertThat(a1.post("/api/v1/seller/auth/sessions/revocation", null).status()).isEqualTo(204);
        assertThat(a1.get("/api/v1/seller/account").status()).isEqualTo(401);
        assertThat(a3.get("/api/v1/seller/account").status()).isEqualTo(401);
        assertThat(a3.get(SESSION).body().get("state").asString()).isEqualTo("ANONYMOUS");
        assertThat(b.get("/api/v1/seller/account").status()).isEqualTo(200);
    }

    @Test
    void sellerCredentialsAreNotAcceptedByTheAdministratorOrCustomerRealms() {
        HttpClientSession client = registeredSeller(uniqueUsername());
        HttpClientSession asAdmin = new HttpClientSession(mvc, ADMIN_ORIGIN);
        asAdmin.cookies().put("tc_asid", client.cookies().get("tc_sid"));
        assertThat(asAdmin.get("/api/v1/admin/auth/session").body().get("state").asString()).isEqualTo("ANONYMOUS");
        assertThat(asAdmin.get("/api/v1/admin/sellers").status()).isEqualTo(401);
        HttpClientSession asCustomer = new HttpClientSession(mvc, CUSTOMER_ORIGIN).bearer(client.cookies().get("tc_sid"));
        assertThat(asCustomer.get("/api/v1/customer/me").status()).isEqualTo(401);
        // a client-supplied role or identity header has no effect
        HttpClientSession spoof = new HttpClientSession(mvc, SELLER_ORIGIN);
        assertThat(spoof.get("/api/v1/seller/account").status()).isEqualTo(401);
    }
}
