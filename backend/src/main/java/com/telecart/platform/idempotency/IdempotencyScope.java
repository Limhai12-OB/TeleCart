package com.telecart.platform.idempotency;

/** Actor realm of an idempotency key. */
public enum IdempotencyScope {
    CUSTOMER, SELLER, ADMIN, SYSTEM
}
