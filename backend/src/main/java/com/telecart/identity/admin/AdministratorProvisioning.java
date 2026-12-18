package com.telecart.identity.admin;

import com.telecart.audit.AuditEntry;
import com.telecart.identity.audit.SecurityAuditor;
import com.telecart.identity.password.PasswordHasher;
import com.telecart.identity.password.PasswordPolicy;
import com.telecart.platform.id.IdGenerator;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.stereotype.Service;

import java.time.Clock;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

/**
 * Controlled administrator provisioning (decision I3). Used only by the operator command
 * ({@link AdministratorProvisioningRunner}); there is no public or API registration. The account
 * starts PROVISIONED and must enrol MFA at first sign-in.
 */
@Service
public class AdministratorProvisioning {

    private final Administrators administrators;
    private final PasswordHasher hasher;
    private final PasswordPolicy policy;
    private final SecurityAuditor audit;
    private final IdGenerator ids;
    private final Clock clock;

    public AdministratorProvisioning(Administrators administrators, PasswordHasher hasher, PasswordPolicy policy,
                                     SecurityAuditor audit, IdGenerator ids, Clock clock) {
        this.administrators = administrators;
        this.hasher = hasher;
        this.policy = policy;
        this.audit = audit;
        this.ids = ids;
        this.clock = clock;
    }

    @Transactional
    public UUID provision(String rawUsername, String displayName, char[] password) {
        String username = rawUsername.trim().toLowerCase(Locale.ROOT);
        if (!username.matches("^[a-z0-9._]{3,64}$")) {
            throw new IllegalArgumentException("Username must be 3-64 characters of a-z, 0-9, dot or underscore");
        }
        if (displayName == null || displayName.isBlank() || displayName.length() > 128) {
            throw new IllegalArgumentException("Display name is required (at most 128 characters)");
        }
        String value = new String(password);
        policy.check(value, username).ifPresent(v -> {
            throw new IllegalArgumentException("Password rejected by policy: " + v);
        });
        UUID id = ids.newId();
        if (!administrators.insert(id, username, displayName.trim(), hasher.hash(value), clock.instant())) {
            throw new IllegalArgumentException("An administrator with this username already exists");
        }
        audit.success(AuditEntry.ActorType.SYSTEM, null, "admin.provisioned", "administrator", id,
                Map.of("channel", "operator-command"));
        return id;
    }
}
