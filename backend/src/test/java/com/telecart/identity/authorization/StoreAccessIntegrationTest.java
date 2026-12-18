package com.telecart.identity.authorization;

import com.telecart.identity.ActorType;
import com.telecart.identity.TeleCartPrincipal;
import com.telecart.platform.tenant.TenantTransactions;
import com.telecart.platform.web.BusinessRuleViolation;
import com.telecart.support.PostgresTestSupport;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.support.StaticListableBeanFactory;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.authentication.TestingAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;

import java.time.Instant;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * The reusable store-ownership guard fails closed in IM1 (no ownership source exists yet) and,
 * given an ownership source, admits only the owner and runs the work in that store's tenant
 * context. No fake store records are created; real store isolation is tested in IM2.
 */
@SpringBootTest(properties = "telecart.environment=test")
class StoreAccessIntegrationTest extends PostgresTestSupport {

    @Autowired
    StoreAccess storeAccess;
    @Autowired
    TenantTransactions tenants;
    @Autowired
    JdbcClient jdbc;
    @Autowired
    com.telecart.identity.RecentAuthentication principals;

    private static void signIn(ActorType type, UUID id) {
        SecurityContextHolder.getContext().setAuthentication(new TestingAuthenticationToken(
                new TeleCartPrincipal(type, id, UUID.randomUUID(), "x", Instant.now(), null), null));
    }

    @AfterEach
    void clear() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void failsClosedWhileNoStoreOwnershipSourceExists() {
        signIn(ActorType.SELLER, UUID.randomUUID());
        assertThatThrownBy(() -> storeAccess.inOwnedStore(UUID.randomUUID(), () -> "x"))
                .isInstanceOf(BusinessRuleViolation.class).hasMessageContaining("not found");
    }

    @Test
    void admitsOnlyTheOwningSellerAndSetsTheTenantContext() {
        UUID seller = UUID.randomUUID();
        UUID store = UUID.randomUUID();
        StaticListableBeanFactory beans = new StaticListableBeanFactory();
        beans.addBean("ownership", (StoreOwnership) (s, st) -> s.equals(seller) && st.equals(store));
        StoreAccess guard = new StoreAccess(principals, beans.getBeanProvider(StoreOwnership.class), tenants);

        signIn(ActorType.SELLER, seller);
        String scoped = guard.inOwnedStore(store, () -> jdbc.sql("SELECT CAST(telecart.current_store_id() AS text)").query(String.class).single());
        assertThat(scoped).isEqualTo(store.toString());
        assertThatThrownBy(() -> guard.inOwnedStore(UUID.randomUUID(), () -> "x")).hasMessageContaining("not found");

        signIn(ActorType.SELLER, UUID.randomUUID());
        assertThatThrownBy(() -> guard.inOwnedStore(store, () -> "x")).hasMessageContaining("not found");
        signIn(ActorType.ADMIN, seller);
        assertThatThrownBy(() -> guard.inOwnedStore(store, () -> "x")).hasMessageContaining("not found");
        signIn(ActorType.CUSTOMER, seller);
        assertThatThrownBy(() -> guard.inOwnedStore(store, () -> "x")).hasMessageContaining("not found");
    }
}
