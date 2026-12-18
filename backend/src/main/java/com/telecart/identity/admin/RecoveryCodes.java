package com.telecart.identity.admin;

import com.telecart.platform.crypto.Digests;
import com.telecart.platform.crypto.SecureTokens;
import com.telecart.platform.id.IdGenerator;
import org.apache.commons.codec.binary.Base32;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

import java.sql.Timestamp;
import java.time.Clock;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

/**
 * Single-use administrator recovery codes (decision I3): 80 random bits each, shown once, stored
 * as SHA-256 digests. Generating a new set invalidates the previous set.
 */
@Component
public class RecoveryCodes {

    private final JdbcClient jdbc;
    private final IdGenerator ids;
    private final Clock clock;

    public RecoveryCodes(JdbcClient jdbc, IdGenerator ids, Clock clock) {
        this.jdbc = jdbc;
        this.ids = ids;
        this.clock = clock;
    }

    public List<String> replace(UUID administratorId, int count) {
        Instant now = clock.instant();
        jdbc.sql("UPDATE admin_recovery_code SET invalidated_at = :now WHERE administrator_id = :a AND consumed_at IS NULL AND invalidated_at IS NULL")
                .param("now", Timestamp.from(now)).param("a", administratorId).update();
        List<String> codes = new ArrayList<>(count);
        Base32 base32 = new Base32();
        for (int i = 0; i < count; i++) {
            String raw = base32.encodeToString(SecureTokens.randomBytes(10)); // 16 characters, no padding
            String code = raw.substring(0, 4) + "-" + raw.substring(4, 8) + "-" + raw.substring(8, 12) + "-" + raw.substring(12, 16);
            jdbc.sql("INSERT INTO admin_recovery_code (id, administrator_id, code_hash, created_at) VALUES (:id, :a, :h, :now)")
                    .param("id", ids.newId()).param("a", administratorId).param("h", digest(code)).param("now", Timestamp.from(now)).update();
            codes.add(code);
        }
        return codes;
    }

    /** Consumes a code atomically; concurrent use of the same code succeeds at most once. */
    public boolean consume(UUID administratorId, String code) {
        if (code == null || code.length() > 64) {
            return false;
        }
        return jdbc.sql("""
                UPDATE admin_recovery_code SET consumed_at = :now
                 WHERE administrator_id = :a AND code_hash = :h AND consumed_at IS NULL AND invalidated_at IS NULL
                """).param("now", Timestamp.from(clock.instant())).param("a", administratorId).param("h", digest(code)).update() == 1;
    }

    public int remaining(UUID administratorId) {
        return jdbc.sql("SELECT count(*) FROM admin_recovery_code WHERE administrator_id = :a AND consumed_at IS NULL AND invalidated_at IS NULL")
                .param("a", administratorId).query(Integer.class).single();
    }

    static byte[] digest(String code) {
        String normalized = code.toUpperCase(Locale.ROOT).replaceAll("[^A-Z2-7]", "");
        return Digests.sha256("admin-recovery-code:" + normalized);
    }

    static boolean looksLikeRecoveryCode(String code) {
        return code != null && code.toUpperCase(Locale.ROOT).replaceAll("[^A-Z2-7]", "").length() == 16;
    }
}
