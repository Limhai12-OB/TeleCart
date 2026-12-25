package com.telecart.ordering;

import com.telecart.identity.RecentAuthentication;
import com.telecart.identity.TeleCartPrincipal;
import com.telecart.platform.idempotency.IdempotencyScope;
import com.telecart.platform.idempotency.IdempotentCommands;
import com.telecart.platform.tenant.TenantTransactions;
import com.telecart.platform.web.FieldValidationException;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

/**
 * Administrator case queue (listReconciliationEscalations, getOrderEscalation, actOnOrderEscalation; OI-097, FR-PAY-027).
 * Administrator session realm with MFA (the security configuration admits administrators only); platform scope; the detail
 * view is audited; actions need a recent MFA step-up ({@link RecentAuthentication#require()}) and an Idempotency-Key.
 */
@RestController
@RequestMapping("/api/v1/admin/payment-reconciliation-escalations")
public class AdminEscalationController {

    private final TenantTransactions tenants;
    private final RecentAuthentication principals;
    private final IdempotentCommands idempotent;
    private final AdminEscalations escalations;

    public AdminEscalationController(TenantTransactions tenants, RecentAuthentication principals, IdempotentCommands idempotent,
                                     AdminEscalations escalations) {
        this.tenants = tenants;
        this.principals = principals;
        this.idempotent = idempotent;
        this.escalations = escalations;
    }

    @GetMapping
    ResponseEntity<AftersalesViews.OrderEscalationPage> list(@RequestParam(required = false) String status,
                                                             @RequestParam(required = false) String kind,
                                                             @RequestParam(required = false) String cursor,
                                                             @RequestParam(required = false) Integer limit) {
        principals.current();
        if (status != null && !AdminEscalations.STATUS_FILTERS.contains(status)) {
            throw new FieldValidationException("status", "VALIDATION_FAILED", "Unknown status.");
        }
        if (kind != null && !OrderEscalations.KINDS.contains(kind)) {
            throw new FieldValidationException("kind", "VALIDATION_FAILED", "Unknown kind.");
        }
        int lim = SellerAftersalesController.limit(limit);
        int offset = CustomerOrderService.OrderCursor.decode(cursor);
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(tenants.inPlatformScope(() -> escalations.list(status, kind, lim, offset)));
    }

    @GetMapping("/{escalationId}")
    ResponseEntity<AftersalesViews.OrderEscalationView> get(@PathVariable UUID escalationId) {
        UUID admin = principals.current().accountId();
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(tenants.inPlatformScope(() -> escalations.view(admin, escalationId)));
    }

    @PostMapping("/{escalationId}/actions")
    ResponseEntity<AftersalesViews.OrderEscalationView> act(@PathVariable UUID escalationId,
                                                            @RequestHeader(value = "Idempotency-Key", required = false) String key,
                                                            @RequestBody(required = false) AftersalesViews.OrderEscalationAction body) {
        TeleCartPrincipal admin = principals.require();
        AftersalesViews.OrderEscalationAction b = body == null ? new AftersalesViews.OrderEscalationAction(null, null, null, null) : body;
        // The action and its stored answer commit together: a retry with the same key replays the original answer.
        return idempotent.executeAtomically(IdempotencyScope.ADMIN, admin.accountId(), key, "actOnOrderEscalation:" + escalationId, b,
                AftersalesViews.OrderEscalationView.class, () -> { },
                completion -> {
                    // A stale correction is marked STALE in a committed transaction; the refusal is raised afterwards, so the key
                    // is released (PROMPT-017.1, RD-V07).
                    AdminEscalations.ActResult result = tenants.inPlatformScope(() -> {
                        AdminEscalations.ActResult r = escalations.act(admin.accountId(), escalationId, b);
                        if (r.refusal() == null) {
                            completion.complete(200, r.view(), escalationId);
                        }
                        return r;
                    });
                    if (result.refusal() != null) {
                        throw result.refusal();
                    }
                    return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(result.view());
                });
    }
}
