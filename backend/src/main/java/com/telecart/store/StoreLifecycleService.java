package com.telecart.store;

import com.telecart.audit.AuditEntry;
import com.telecart.audit.AuditRecorder;
import com.telecart.platform.id.IdGenerator;
import com.telecart.platform.web.BusinessRuleViolation;
import com.telecart.platform.web.FieldValidationException;
import com.telecart.seller.SellerStanding;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import tools.jackson.databind.json.JsonMapper;

import java.sql.Timestamp;
import java.time.Clock;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

/**
 * Publication checklist (FR-STORE-009) and store lifecycle (SM-02). Publication cannot succeed in
 * IM2: the active-product requirement is provided by the catalog in IM3, and required disclosures
 * wait for OI-019. No requirement is bypassed. Closure finalization and cancellation fail closed
 * until the ordering obligations (IM5) and the OI-047 guard exist.
 */
@Service
public class StoreLifecycleService {

    private final StoreRepository stores;
    private final StoreService storeService;
    private final StoreSettingsService settings;
    private final PaymentSettingsService payments;
    private final SellerStanding standing;
    private final AuditRecorder audit;
    private final IdGenerator ids;
    private final Clock clock;
    private final JsonMapper json;

    private final StoreDisclosures disclosures;
    private final PlatformPolicies platformPolicies;
    private final org.springframework.beans.factory.ObjectProvider<ProductReadiness> products;

    public StoreLifecycleService(StoreRepository stores, StoreService storeService, StoreSettingsService settings,
                                 PaymentSettingsService payments, SellerStanding standing, AuditRecorder audit, IdGenerator ids,
                                 Clock clock, JsonMapper json, StoreDisclosures disclosures, PlatformPolicies platformPolicies,
                                 org.springframework.beans.factory.ObjectProvider<ProductReadiness> products) {
        this.disclosures = disclosures;
        this.platformPolicies = platformPolicies;
        this.products = products;
        this.stores = stores;
        this.storeService = storeService;
        this.settings = settings;
        this.payments = payments;
        this.standing = standing;
        this.audit = audit;
        this.ids = ids;
        this.clock = clock;
        this.json = json;
    }

    public StoreViews.PublicationChecklist checklist(StoreRecord store) {
        List<StoreViews.ChecklistItem> items = new ArrayList<>();
        items.add(new StoreViews.ChecklistItem("SELLER_VERIFIED", standing.approvedAndActive(store.ownerSellerId()), null));
        items.add(new StoreViews.ChecklistItem("RECOVERY_EMAIL", standing.recoveryEmailVerified(store.ownerSellerId()), null));
        items.add(new StoreViews.ChecklistItem("STORE_NAME", store.name() != null && !store.name().isBlank(), null));
        items.add(new StoreViews.ChecklistItem("SLUG", store.slug() != null, null));
        StoreViews.StoreContact contact = store.contactJson() == null ? null : json.readValue(store.contactJson(), StoreViews.StoreContact.class);
        items.add(new StoreViews.ChecklistItem("CONTACT_TELEGRAM", contact != null && contact.telegramUsername() != null, null));
        ProductReadiness catalog = products.getIfAvailable();
        items.add(new StoreViews.ChecklistItem("ACTIVE_PRODUCT", catalog != null && catalog.hasEligibleActiveProduct(store.id()), null));
        // RD-O02: at least one usable method; predefined delivery zones and fees are no longer required (RD-O04).
        Optional<StoreSettingsService.Fulfillment> f = settings.fulfillment(store.id());
        boolean delivery = f.map(StoreSettingsService.Fulfillment::delivery).orElse(false);
        boolean pickup = f.map(StoreSettingsService.Fulfillment::pickup).orElse(false);
        items.add(new StoreViews.ChecklistItem("FULFILLMENT", f.map(StoreSettingsService.Fulfillment::usable).orElse(false), null));
        items.add(new StoreViews.ChecklistItem("PAYMENT_METHOD", payments.hasUsableMethod(store.id(), delivery, pickup), null));
        items.add(new StoreViews.ChecklistItem("POLICY", settings.currentPolicy(store.id()).isPresent(), null));
        // RD-O01: TeleCart's policies must be published and acknowledged for this store.
        boolean published = !platformPolicies.current().isEmpty();
        items.add(new StoreViews.ChecklistItem("PLATFORM_POLICIES", platformPolicies.acknowledged(store.id()), published ? null : "OI-019"));
        items.add(new StoreViews.ChecklistItem("DISCLOSURES", disclosures.complete(store), null));
        // Legal approval is separate from completeness and cannot be set by sellers (RD-K04, OI-019).
        boolean legal = disclosures.legallyApproved();
        items.add(new StoreViews.ChecklistItem("LEGAL_APPROVAL", legal, legal ? null : "OI-019"));
        return new StoreViews.PublicationChecklist(items.stream().allMatch(StoreViews.ChecklistItem::satisfied), items);
    }

    // ---------------------------------------------------------------- seller transitions

    public StoreRecord publish(UUID sellerId, UUID storeId) {
        StoreRecord store = stores.lock(storeId).orElseThrow(StoreService::notFound);
        if ("PUBLISHED".equals(store.status())) {
            return store;
        }
        if (!"DRAFT".equals(store.status())) {
            throw invalid("Only a draft store can be published.");
        }
        requireGoodStanding(sellerId);
        requireReady(store);
        transition(store, "PUBLISHED", "SELLER", sellerId, null, null, false);
        stores.jdbc().sql("UPDATE store SET published_at = :now WHERE id = :id").param("now", Timestamp.from(clock.instant()))
                .param("id", storeId).update();
        return storeService.get(storeId);
    }

    public StoreRecord pause(UUID sellerId, UUID storeId, StoreViews.ReasonRequest reason) {
        if (reason == null || reason.reasonCode() == null || reason.reasonCode().isBlank() || reason.reasonCode().length() > 100) {
            throw new FieldValidationException("reasonCode", "VALIDATION_FAILED", "Choose a reason for pausing.");
        }
        StoreRecord store = stores.lock(storeId).orElseThrow(StoreService::notFound);
        if ("PAUSED".equals(store.status())) {
            return store;
        }
        if (!"PUBLISHED".equals(store.status())) {
            throw invalid("Only a published store can be paused.");
        }
        transition(store, "PAUSED", "SELLER", sellerId, reasonText(reason), null, false);
        return storeService.get(storeId);
    }

    public StoreRecord resume(UUID sellerId, UUID storeId) {
        StoreRecord store = stores.lock(storeId).orElseThrow(StoreService::notFound);
        if ("PUBLISHED".equals(store.status())) {
            return store;
        }
        if (!"PAUSED".equals(store.status())) {
            throw invalid("Only a paused store can be resumed.");
        }
        requireGoodStanding(sellerId);
        requireReady(store);
        transition(store, "PUBLISHED", "SELLER", sellerId, null, null, false);
        return storeService.get(storeId);
    }

    public StoreRecord requestClosure(UUID sellerId, UUID storeId, Instant reauthenticatedAt, StoreViews.ClosureConfirmation c) {
        StoreRecord store = stores.lock(storeId).orElseThrow(StoreService::notFound);
        confirm(store, c);
        if ("CLOSING".equals(store.status()) || "CLOSED".equals(store.status())) {
            return store;
        }
        if (!List.of("DRAFT", "PUBLISHED", "PAUSED").contains(store.status())) {
            throw invalid("This store cannot be closed now. Contact TeleCart support.");
        }
        boolean draft = "DRAFT".equals(store.status());
        transition(store, "CLOSING", "SELLER", sellerId, null, reauthenticatedAt, true);
        stores.jdbc().sql("UPDATE store SET closing_started_at = :now WHERE id = :id").param("now", Timestamp.from(clock.instant()))
                .param("id", storeId).update();
        if (draft) {
            // A draft never sold anything: Draft → Closing → Closed (SM-02).
            StoreRecord closing = stores.lock(storeId).orElseThrow();
            transition(closing, "CLOSED", "SELLER", sellerId, null, reauthenticatedAt, true);
        }
        return storeService.get(storeId);
    }

    public StoreRecord finalizeClosure(UUID sellerId, UUID storeId, Instant reauthenticatedAt, StoreViews.ClosureConfirmation c) {
        StoreRecord store = stores.lock(storeId).orElseThrow(StoreService::notFound);
        confirm(store, c);
        if ("CLOSED".equals(store.status())) {
            return store;
        }
        if (!"CLOSING".equals(store.status())) {
            throw invalid("Request closure first.");
        }
        audit.record(new AuditEntry(AuditEntry.ActorType.SELLER, sellerId, storeId, "store.closure_finalization", "store", storeId.toString(),
                AuditEntry.Outcome.REFUSED, "OBLIGATIONS_UNVERIFIABLE", Map.of()));
        throw new BusinessRuleViolation(HttpStatus.CONFLICT, "CLOSURE_OBLIGATIONS_OUTSTANDING",
                "TeleCart cannot yet confirm that all orders, payments and returns of this store are settled, so closure cannot be finalized.");
    }

    public StoreRecord cancelClosure(UUID sellerId, UUID storeId) {
        StoreRecord store = stores.lock(storeId).orElseThrow(StoreService::notFound);
        if (!"CLOSING".equals(store.status())) {
            throw invalid("This store is not closing.");
        }
        throw new BusinessRuleViolation(HttpStatus.CONFLICT, "CLOSURE_CANCELLATION_NOT_ELIGIBLE",
                "Closure cannot be cancelled yet. Contact TeleCart support.");
    }

    // ---------------------------------------------------------------- administrator transitions (platform scope)

    public StoreRecord adminTransition(UUID adminId, UUID storeId, String action, String reason) {
        String trimmed = reason == null ? "" : reason.strip();
        if (trimmed.isEmpty() || trimmed.length() > 4000) {
            throw new FieldValidationException("reason", "VALIDATION_FAILED", "Enter a reason.");
        }
        StoreRecord store = stores.lock(storeId).orElseThrow(StoreService::notFound);
        switch (action) {
            case "SUSPEND" -> {
                if (!List.of("PUBLISHED", "PAUSED").contains(store.status())) {
                    throw invalid("Only a published or paused store can be suspended.");
                }
                transition(store, "SUSPENDED", "ADMIN", adminId, trimmed, null, false);
            }
            case "REINSTATE" -> {
                if (!"SUSPENDED".equals(store.status())) {
                    throw invalid("Only a suspended store can be reinstated.");
                }
                requireGoodStanding(store.ownerSellerId());
                requireReady(store);
                transition(store, "PUBLISHED", "ADMIN", adminId, trimmed, null, false);
            }
            case "RESTORE_TO_PAUSED" -> {
                if (!"SUSPENDED".equals(store.status())) {
                    throw invalid("Only a suspended store can be restored.");
                }
                if (store.publishedAt() == null) {
                    throw invalid("This store was never published; it cannot be restored to paused.");
                }
                transition(store, "PAUSED", "ADMIN", adminId, trimmed, null, false);
            }
            default -> throw new FieldValidationException("action", "VALIDATION_FAILED", "Unknown action.");
        }
        return storeService.get(storeId);
    }

    public Optional<String> suspensionReason(UUID storeId) {
        return stores.jdbc().sql("SELECT reason FROM store_lifecycle_event WHERE store_id = :s AND to_status = 'SUSPENDED' "
                        + "ORDER BY occurred_at DESC, id DESC LIMIT 1").param("s", storeId).query(String.class).optional();
    }

    // ---------------------------------------------------------------- helpers

    private void transition(StoreRecord store, String to, String actorType, UUID actorId, String reason, Instant reauthAt,
                            boolean confirmed) {
        Instant now = clock.instant();
        int updated = stores.jdbc().sql("UPDATE store SET status = :to, closed_at = :closed, version = version + 1 WHERE id = :id AND status = :from")
                .param("to", to).param("closed", "CLOSED".equals(to) ? Timestamp.from(now) : null).param("id", store.id())
                .param("from", store.status()).update();
        if (updated == 0) {
            throw invalid("The store changed meanwhile. Reload and try again.");
        }
        stores.jdbc().sql("""
                INSERT INTO store_lifecycle_event (id, store_id, from_status, to_status, actor_type, actor_id, reason, reauthenticated_at,
                    confirmation_captured, occurred_at) VALUES (:id, :s, :from, :to, :at, :aid, :r, :ra, :c, :now)
                """).param("id", ids.newId()).param("s", store.id()).param("from", store.status()).param("to", to).param("at", actorType)
                .param("aid", actorId).param("r", reason).param("ra", reauthAt == null ? null : Timestamp.from(reauthAt)).param("c", confirmed)
                .param("now", Timestamp.from(now)).update();
        audit.record(new AuditEntry("ADMIN".equals(actorType) ? AuditEntry.ActorType.ADMIN : AuditEntry.ActorType.SELLER, actorId,
                store.id(), "store.lifecycle_changed", "store", store.id().toString(), AuditEntry.Outcome.SUCCESS, reason,
                Map.of("from", store.status(), "to", to)));
    }

    private void requireGoodStanding(UUID sellerId) {
        if (!standing.approvedAndActive(sellerId)) {
            throw new BusinessRuleViolation(HttpStatus.FORBIDDEN, "SELLER_RESTRICTED",
                    "The seller must be verified and in good standing to publish.");
        }
    }

    private void requireReady(StoreRecord store) {
        StoreViews.PublicationChecklist checklist = checklist(store);
        if (!checklist.ready()) {
            throw new BusinessRuleViolation(HttpStatus.CONFLICT, "PUBLICATION_REQUIREMENTS_UNMET",
                    "Complete the publication checklist first: " + String.join(", ",
                            checklist.items().stream().filter(i -> !i.satisfied()).map(StoreViews.ChecklistItem::code).toList()) + ".");
        }
    }

    private static void confirm(StoreRecord store, StoreViews.ClosureConfirmation c) {
        if (c == null || !Boolean.TRUE.equals(c.acknowledged()) || c.confirmStoreSlug() == null
                || !store.slug().equals(c.confirmStoreSlug().strip().toLowerCase(java.util.Locale.ROOT))) {
            throw new BusinessRuleViolation(HttpStatus.UNPROCESSABLE_CONTENT, "CONFIRMATION_REQUIRED",
                    "Type the store link name and confirm that you understand the consequences.");
        }
    }

    private static String reasonText(StoreViews.ReasonRequest r) {
        return r.note() == null || r.note().isBlank() ? r.reasonCode() : r.reasonCode() + ": " + r.note().strip();
    }

    private static BusinessRuleViolation invalid(String message) {
        return new BusinessRuleViolation(HttpStatus.CONFLICT, "INVALID_STATE_TRANSITION", message);
    }
}
