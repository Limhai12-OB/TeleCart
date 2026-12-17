package com.telecart.platform.tenant;

/** Database scope of a transaction for row-level security (TD-009 §6). */
public enum TenantScope {
    /** Tenant rows of exactly one store are visible. */
    TENANT,
    /** Explicit platform-wide scope for audited administrative or job selection queries. */
    PLATFORM
}
