package com.telecart.inventory;

import com.telecart.identity.authorization.StoreAccess;
import com.telecart.platform.idempotency.IdempotencyScope;
import com.telecart.platform.idempotency.IdempotentCommands;
import com.telecart.platform.web.Versions;
import com.telecart.store.StoreService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

/** Seller inventory operations (TD-019 IM3). */
@RestController
@RequestMapping("/api/v1/seller/stores/{storeId}/inventory")
public class SellerInventoryController {

    private final StoreAccess access;
    private final StoreService stores;
    private final InventoryService inventory;
    private final IdempotentCommands idempotent;

    public SellerInventoryController(StoreAccess access, StoreService stores, InventoryService inventory, IdempotentCommands idempotent) {
        this.access = access;
        this.stores = stores;
        this.inventory = inventory;
        this.idempotent = idempotent;
    }

    @GetMapping
    InventoryViews.InventoryPage list(@PathVariable UUID storeId, @RequestParam(required = false) String q,
                                      @RequestParam(required = false) String availability, @RequestParam(required = false) UUID productId,
                                      @RequestParam(required = false) String cursor, @RequestParam(defaultValue = "25") int limit) {
        return access.inOwnedStore(storeId, () -> inventory.list(storeId, new InventoryService.ListQuery(q, availability, productId, cursor, limit)));
    }

    @PostMapping("/adjustments")
    ResponseEntity<InventoryViews.InventoryBalance> adjust(@PathVariable UUID storeId,
                                                           @RequestHeader(value = "Idempotency-Key", required = false) String key,
                                                           @RequestBody InventoryViews.StockAdjustment body) {
        UUID seller = access.currentSeller();
        return idempotent.execute(IdempotencyScope.SELLER, seller, key, "createStockAdjustment:" + storeId, body,
                InventoryViews.InventoryBalance.class, () -> {
                    InventoryViews.InventoryBalance b = access.inOwnedStore(storeId, () -> {
                        stores.requireMutable(storeId);
                        return inventory.adjust(seller, storeId, body);
                    });
                    return ResponseEntity.status(HttpStatus.CREATED).eTag(Versions.etag(b.version())).body(b);
                });
    }

    @PostMapping("/bulk-adjustments")
    ResponseEntity<InventoryViews.BulkResult> bulk(@PathVariable UUID storeId,
                                                   @RequestHeader(value = "Idempotency-Key", required = false) String key,
                                                   @RequestBody InventoryViews.BulkStockAdjustment body) {
        UUID seller = access.currentSeller();
        return idempotent.execute(IdempotencyScope.SELLER, seller, key, "createBulkStockAdjustment:" + storeId, body,
                InventoryViews.BulkResult.class, () -> {
                    List<InventoryViews.StockAdjustment> list = body.adjustments();
                    List<InventoryViews.InventoryBalance> balances = access.inOwnedStore(storeId, () -> {
                        stores.requireMutable(storeId);
                        return inventory.bulk(seller, storeId, list);
                    });
                    return ResponseEntity.status(HttpStatus.CREATED).body(new InventoryViews.BulkResult(list.size(), balances));
                });
    }

    @GetMapping("/movements")
    InventoryViews.MovementPage movements(@PathVariable UUID storeId, @RequestParam(required = false) UUID skuId,
                                          @RequestParam(required = false) String cursor, @RequestParam(defaultValue = "25") int limit) {
        return access.inOwnedStore(storeId, () -> inventory.movements(storeId, skuId, cursor, limit));
    }

    @GetMapping("/low-stock-settings")
    ResponseEntity<InventoryViews.LowStockSettings> settings(@PathVariable UUID storeId) {
        InventoryViews.LowStockSettings s = access.inOwnedStore(storeId, () -> inventory.settingsView(storeId));
        return ResponseEntity.ok().eTag(Versions.etag(s.version())).body(s);
    }

    @PutMapping("/low-stock-settings")
    ResponseEntity<InventoryViews.LowStockSettings> updateSettings(@PathVariable UUID storeId,
                                                                   @RequestHeader(value = "If-Match", required = false) String ifMatch,
                                                                   @RequestBody InventoryViews.LowStockSettings body) {
        long version = Versions.ifMatch(ifMatch, true);
        UUID seller = access.currentSeller();
        InventoryViews.LowStockSettings s = access.inOwnedStore(storeId, () -> {
            stores.requireMutable(storeId);
            return inventory.updateSettings(seller, storeId, new InventoryViews.LowStockSettings(body.defaultThreshold(), body.perSku(),
                    body.quantityDisplay(), body.soldOutDisplay(), version));
        });
        return ResponseEntity.ok().eTag(Versions.etag(s.version())).body(s);
    }
}
