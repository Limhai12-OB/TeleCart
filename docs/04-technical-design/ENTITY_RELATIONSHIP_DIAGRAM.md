# TeleCart — Entity Relationship Diagram

| Attribute | Value |
|---|---|
| Document ID | TD-010 |
| Version | 1.0.0 |
| Status | Draft — Pending Technical and Product Owner Review |
| Last updated | 2026-12-17 |
| Purpose | Conceptual, logical, domain-specific and cross-module entity relationship diagrams. |
| Related documents | [Database Architecture](DATABASE_ARCHITECTURE.md), [Database Schema Specification](DATABASE_SCHEMA_SPECIFICATION.md), [Data Dictionary](DATA_DICTIONARY.md) |
| Source references | PROMPT-005 §18 |

---

Diagrams use Mermaid `erDiagram`. They were generated from the same table model as the [Database Schema Specification](DATABASE_SCHEMA_SPECIFICATION.md), so names and keys match it. **Mermaid syntax was not machine-validated** (no Mermaid renderer is installed in the task environment); generation guarantees consistent entity and attribute tokens, but rendering must be checked when the documents are reviewed.

## 1. Conceptual ERD

```mermaid
erDiagram
    SELLER_ACCOUNT ||--o{ STORE : owns
    SELLER_ACCOUNT ||--|| SELLER_VERIFICATION : has
    SELLER_ACCOUNT ||--o{ AUTH_SESSION : signs_in_with
    SELLER_ACCOUNT ||--o| BOT_LINK : receives_notifications_via
    ADMINISTRATOR ||--o{ AUTH_SESSION : signs_in_with
    STORE ||--o{ STORE_POLICY_VERSION : publishes
    STORE ||--o{ PAYMENT_METHOD_CONFIG : configures
    STORE ||--|| FULFILLMENT_CONFIG : configures
    STORE ||--o{ PRODUCT : lists
    PRODUCT ||--|{ PRODUCT_VARIANT : sold_as
    PRODUCT_VARIANT ||--|| INVENTORY_BALANCE : stocked_as
    PRODUCT_VARIANT ||--o{ INVENTORY_MOVEMENT : moves
    CUSTOMER_IDENTITY ||--o{ STORE_CUSTOMER : known_to_store_as
    CUSTOMER_IDENTITY ||--o{ CART : keeps
    STORE ||--o{ CUSTOMER_ORDER : receives
    STORE_CUSTOMER ||--o{ CUSTOMER_ORDER : places
    CUSTOMER_ORDER ||--|{ ORDER_LINE : contains
    ORDER_LINE ||--o| INVENTORY_RESERVATION : reserves
    CUSTOMER_ORDER }o--|| STORE_POLICY_VERSION : governed_by
    CUSTOMER_ORDER ||--o| PAYMENT_INSTRUCTION_SNAPSHOT : pays_with
    CUSTOMER_ORDER ||--o{ PAYMENT_SUBMISSION : evidenced_by
    CUSTOMER_ORDER ||--o{ PAYMENT_DECISION : decided_by
    CUSTOMER_ORDER ||--o{ RECONCILIATION_CASE : reconciled_in
    CUSTOMER_ORDER ||--o{ DELIVERY_ATTEMPT : delivered_by
    CUSTOMER_ORDER ||--o{ CANCELLATION_REQUEST : may_have
    CUSTOMER_ORDER ||--o{ RETURN_REQUEST : may_have
    CUSTOMER_ORDER ||--o{ REFUND : owes
    REFUND ||--o{ REFUND_ALLOCATION : broken_down_into
    CUSTOMER_ORDER ||--o{ ORDER_STATUS_HISTORY : records
    CUSTOMER_ORDER ||--o{ SUPPORT_CASE : subject_of
    OUTBOX_EVENT ||--o{ NOTIFICATION : produces
```

## 2. Logical ERD (all 72 tables, keys only)

```mermaid
erDiagram
    administrator ||--o{ administrator : "created_by"
    seller_account ||--o{ auth_session : "seller_id"
    administrator ||--o{ auth_session : "administrator_id"
    seller_account ||--o{ customer_identity : "owner_seller_id"
    customer_identity ||--|{ customer_session : "customer_id"
    seller_account ||--|{ seller_verification : "seller_id"
    administrator ||--o{ seller_verification : "decided_by"
    seller_account ||--|{ verification_decision : "seller_id"
    administrator ||--o{ verification_decision : "administrator_id"
    seller_account ||--|{ phone_verification_challenge : "seller_id"
    seller_account ||--|{ store : "owner_seller_id"
    customer_identity ||--o{ store : "test_customer_id"
    store ||--|{ store_slug_history : "store_id"
    store ||--|{ store_lifecycle_event : "store_id"
    store ||--|{ store_policy_version : "store_id"
    seller_account ||--|{ store_policy_version : "created_by"
    store ||--|{ payment_method_config : "store_id"
    payment_method_config ||--|{ payment_method_config_history : "store_id, config_id"
    payment_method_config_history ||--|{ payment_config_review : "store_id, history_id"
    administrator ||--o{ payment_config_review : "decided_by"
    store ||--|{ fulfillment_config : "store_id"
    store ||--|{ delivery_zone : "store_id"
    seller_account ||--|{ limit_override : "seller_id"
    store ||--o{ limit_override : "store_id"
    administrator ||--|{ limit_override : "granted_by"
    store ||--|{ ownership_transfer : "store_id"
    seller_account ||--|{ ownership_transfer : "from_seller_id"
    seller_account ||--|{ ownership_transfer : "to_seller_id"
    store ||--|{ category : "store_id"
    category ||--o{ category : "store_id, parent_id"
    store ||--|{ product : "store_id"
    category ||--o{ product : "store_id, category_id"
    product ||--|{ product_variant : "store_id, product_id"
    product ||--|{ product_media : "store_id, product_id"
    product_media ||--|{ product_media_variant : "store_id, media_id"
    product_variant ||--|{ product_media_variant : "store_id, variant_id"
    store ||--|{ catalog_import : "store_id"
    catalog_import ||--|{ catalog_import_error : "store_id, import_id"
    product_variant ||--|{ inventory_balance : "store_id, variant_id"
    customer_order ||--|{ inventory_reservation : "store_id, order_id, order_mode"
    order_line ||--|{ inventory_reservation : "store_id, order_line_id"
    product_variant ||--|{ inventory_reservation : "store_id, variant_id"
    product_variant ||--|{ inventory_movement : "store_id, variant_id"
    customer_order ||--o{ inventory_movement : "store_id, order_id, order_mode"
    store ||--|{ inventory_integrity_result : "store_id"
    store ||--|{ cart : "store_id"
    customer_identity ||--|{ cart : "customer_id"
    cart ||--|{ cart_item : "store_id, cart_id"
    product_variant ||--|{ cart_item : "store_id, variant_id"
    store ||--|{ store_customer : "store_id"
    customer_identity ||--|{ store_customer : "customer_id"
    store_policy_version ||--|{ checkout_quote : "store_id, policy_version_id"
    store ||--|{ customer_order : "store_id"
    customer_identity ||--|{ customer_order : "customer_id"
    store_customer ||--o{ customer_order : "store_id, store_customer_id"
    store_policy_version ||--|{ customer_order : "store_id, policy_version_id"
    customer_order ||--|{ order_line : "store_id, order_id"
    product_variant ||--|{ order_line : "store_id, variant_id"
    customer_order ||--|{ order_status_history : "store_id, order_id"
    customer_order ||--|{ payment_instruction_snapshot : "store_id, order_id, order_mode"
    customer_order ||--|{ payment_submission : "store_id, order_id"
    customer_identity ||--|{ payment_submission : "submitted_by"
    customer_order ||--|{ payment_decision : "store_id, order_id"
    payment_submission ||--o{ payment_decision : "store_id, submission_id"
    seller_account ||--|{ payment_decision : "decided_by"
    customer_order ||--|{ reconciliation_case : "store_id, order_id"
    customer_order ||--|{ delivery_attempt : "store_id, order_id"
    customer_order ||--|{ cancellation_request : "store_id, order_id"
    customer_order ||--|{ return_request : "store_id, order_id"
    return_request ||--|{ return_item : "store_id, return_id"
    order_line ||--|{ return_item : "store_id, order_line_id"
    customer_order ||--|{ refund : "store_id, order_id"
    refund ||--|{ refund_allocation : "store_id, refund_id"
    outbox_event ||--|{ notification : "event_id"
    notification ||--|{ notification_attempt : "notification_id"
    seller_account ||--|{ bot_link : "seller_id"
    customer_order ||--|{ bot_action_token : "store_id, order_id"
    seller_account ||--|{ bot_action_token : "seller_id"
    store ||--|{ export_job : "store_id"
    seller_account ||--|{ export_job : "requested_by"
    customer_order ||--o{ kpi_event : "store_id, order_id, order_mode"
    store ||--o{ support_case : "store_id"
    customer_order ||--o{ support_case : "store_id, order_id"
    refund ||--o{ support_case : "store_id, refund_id"
    support_case ||--|{ support_case_event : "case_id"
    administrator ||--|{ support_access_grant : "administrator_id"
    support_case ||--|{ support_access_grant : "case_id"
    store ||--|{ support_access_grant : "store_id"
    administrator ||--o{ platform_setting : "updated_by"
    platform_setting ||--|{ platform_setting_history : "key"
    product ||--|{ moderation_action : "store_id, product_id"
    administrator ||--|{ moderation_action : "administrator_id"
    administrator ||--|{ legal_hold : "created_by"
    administrator ||--o{ data_request : "decided_by"
    administrator ||--|{ release_gate_evidence : "recorded_by"
    store ||--o{ stored_object : "store_id"
    seller_account {
        uuid id PK
    }
    administrator {
        uuid id PK
    }
    auth_session {
        uuid id PK
    }
    customer_identity {
        uuid id PK
    }
    customer_session {
        uuid id PK
    }
    telegram_init_data_receipt {
        uuid id PK
    }
    one_time_token {
        uuid id PK
    }
    seller_verification {
        uuid id PK
    }
    verification_decision {
        uuid id PK
    }
    phone_verification_challenge {
        uuid id PK
    }
    store {
        uuid id PK
    }
    store_slug_history {
        uuid id PK
    }
    store_lifecycle_event {
        uuid id PK
    }
    store_policy_version {
        uuid id PK
    }
    payment_method_config {
        uuid id PK
    }
    payment_method_config_history {
        uuid id PK
    }
    payment_config_review {
        uuid id PK
    }
    fulfillment_config {
        uuid id PK
    }
    delivery_zone {
        uuid id PK
    }
    limit_override {
        uuid id PK
    }
    ownership_transfer {
        uuid id PK
    }
    category {
        uuid id PK
    }
    attribute_template {
        uuid id PK
    }
    product {
        uuid id PK
    }
    product_variant {
        uuid id PK
    }
    product_media {
        uuid id PK
    }
    product_media_variant {
        uuid id PK
    }
    catalog_import {
        uuid id PK
    }
    catalog_import_error {
        uuid id PK
    }
    inventory_balance {
        uuid id PK
    }
    inventory_reservation {
        uuid id PK
    }
    inventory_movement {
        uuid id PK
    }
    inventory_integrity_result {
        uuid id PK
    }
    cart {
        uuid id PK
    }
    cart_item {
        uuid id PK
    }
    store_customer {
        uuid id PK
    }
    checkout_quote {
        uuid id PK
    }
    customer_order {
        uuid id PK
    }
    order_line {
        uuid id PK
    }
    order_status_history {
        uuid id PK
    }
    payment_instruction_snapshot {
        uuid id PK
    }
    payment_submission {
        uuid id PK
    }
    payment_decision {
        uuid id PK
    }
    reconciliation_case {
        uuid id PK
    }
    delivery_attempt {
        uuid id PK
    }
    cancellation_request {
        uuid id PK
    }
    return_request {
        uuid id PK
    }
    return_item {
        uuid id PK
    }
    refund {
        uuid id PK
    }
    refund_allocation {
        uuid id PK
    }
    outbox_event {
        uuid id PK
    }
    notification {
        uuid id PK
    }
    notification_attempt {
        uuid id PK
    }
    bot_link {
        uuid id PK
    }
    bot_action_token {
        uuid id PK
    }
    telegram_update_receipt {
        uuid id PK
    }
    export_job {
        uuid id PK
    }
    kpi_event {
        uuid id PK
    }
    support_case {
        uuid id PK
    }
    support_case_event {
        uuid id PK
    }
    support_access_grant {
        uuid id PK
    }
    platform_setting {
        uuid id PK
    }
    platform_setting_history {
        uuid id PK
    }
    moderation_action {
        uuid id PK
    }
    legal_hold {
        uuid id PK
    }
    data_request {
        uuid id PK
    }
    release_gate_evidence {
        uuid id PK
    }
    audit_event {
        uuid id PK
    }
    idempotency_record {
        uuid id PK
    }
    stored_object {
        uuid id PK
    }
    job_run {
        uuid id PK
    }
    shedlock {
        uuid id PK
    }
```

## 3. Domain-specific ERDs (with columns)

### Identity and access

```mermaid
erDiagram
    administrator ||--o{ administrator : "created_by"
    seller_account ||--o{ auth_session : "seller_id"
    administrator ||--o{ auth_session : "administrator_id"
    seller_account ||--o{ customer_identity : "owner_seller_id"
    customer_identity ||--|{ customer_session : "customer_id"
    seller_account {
        uuid id PK
        varchar username_normalized
        varchar username_display
        varchar password_hash
        timestamptz password_changed_at
        varchar recovery_email
        timestamptz recovery_email_verified_at
        varchar restriction_status
        text restriction_reason
        timestamptz deactivated_at
        varchar terms_version_accepted
        timestamptz created_at
        bigint version
    }
    administrator {
        uuid id PK
        varchar username
        varchar display_name
        varchar password_hash
        varchar status
        bytea mfa_secret_ciphertext
        timestamptz mfa_enrolled_at
        bigint last_totp_step
        uuid created_by FK
        timestamptz deactivated_at
        timestamptz created_at
        bigint version
    }
    auth_session {
        uuid id PK
        varchar actor_type
        uuid seller_id FK
        uuid administrator_id FK
        bytea session_secret_hash
        bytea remembered_device_hash
        varchar state
        timestamptz last_activity_at
        integer idle_timeout_seconds
        timestamptz absolute_expires_at
        timestamptz last_password_at
        timestamptz last_mfa_at
        timestamptz revoked_at
        varchar revoke_reason
        varchar user_agent_label
        bytea ip_prefix_hash
        timestamptz created_at
    }
    customer_identity {
        uuid id PK
        varchar kind
        bigint telegram_user_id
        varchar display_name
        varchar language
        uuid owner_seller_id FK
        timestamptz last_seen_at
        timestamptz anonymized_at
        timestamptz created_at
    }
    customer_session {
        uuid id PK
        uuid customer_id FK
        bytea token_hash
        timestamptz init_data_auth_date
        timestamptz expires_at
        timestamptz revoked_at
        timestamptz created_at
    }
    telegram_init_data_receipt {
        bytea init_data_hash PK
        bigint telegram_user_id
        timestamptz auth_date
        timestamptz accepted_at
        timestamptz expires_at
    }
    one_time_token {
        uuid id PK
        varchar purpose
        varchar subject_type
        uuid subject_id
        bytea token_hash
        timestamptz expires_at
        timestamptz consumed_at
        smallint attempts
        timestamptz created_at
    }
```

### Seller verification

```mermaid
erDiagram
    seller_account ||--|{ seller_verification : "seller_id"
    administrator ||--o{ seller_verification : "decided_by"
    seller_account ||--|{ verification_decision : "seller_id"
    administrator ||--o{ verification_decision : "administrator_id"
    seller_account ||--|{ phone_verification_challenge : "seller_id"
    administrator ||--o{ administrator : "created_by"
    seller_account {
        uuid id PK
        varchar username_normalized
        varchar username_display
        varchar password_hash
        timestamptz password_changed_at
        varchar recovery_email
        timestamptz recovery_email_verified_at
        varchar restriction_status
        text restriction_reason
        timestamptz deactivated_at
        varchar terms_version_accepted
        timestamptz created_at
        bigint version
    }
    seller_verification {
        uuid id PK
        uuid seller_id FK
        varchar status
        bigint telegram_user_id
        timestamptz telegram_verified_at
        varchar phone_e164
        timestamptz phone_verified_at
        varchar phone_method
        timestamptz submitted_at
        timestamptz decided_at
        uuid decided_by FK
        text rejection_reason
        bigint version
    }
    verification_decision {
        uuid id PK
        uuid seller_id FK
        varchar event
        text reason
        uuid administrator_id FK
        timestamptz occurred_at
    }
    phone_verification_challenge {
        uuid id PK
        uuid seller_id FK
        varchar phone_e164
        varchar method
        bytea code_hash
        smallint attempts
        timestamptz expires_at
        timestamptz consumed_at
        timestamptz created_at
    }
    administrator {
        uuid id PK
        varchar username
        varchar display_name
        varchar password_hash
        varchar status
        bytea mfa_secret_ciphertext
        timestamptz mfa_enrolled_at
        bigint last_totp_step
        uuid created_by FK
        timestamptz deactivated_at
        timestamptz created_at
        bigint version
    }
```

### Store and configuration

```mermaid
erDiagram
    seller_account ||--|{ store : "owner_seller_id"
    store ||--|{ store_slug_history : "store_id"
    store ||--|{ store_lifecycle_event : "store_id"
    store ||--|{ store_policy_version : "store_id"
    seller_account ||--|{ store_policy_version : "created_by"
    store ||--|{ payment_method_config : "store_id"
    payment_method_config ||--|{ payment_method_config_history : "store_id, config_id"
    payment_method_config_history ||--|{ payment_config_review : "store_id, history_id"
    store ||--|{ fulfillment_config : "store_id"
    store ||--|{ delivery_zone : "store_id"
    seller_account ||--|{ limit_override : "seller_id"
    store ||--o{ limit_override : "store_id"
    store ||--|{ ownership_transfer : "store_id"
    seller_account ||--|{ ownership_transfer : "from_seller_id"
    seller_account ||--|{ ownership_transfer : "to_seller_id"
    seller_account {
        uuid id PK
        varchar username_normalized
        varchar username_display
        varchar password_hash
        timestamptz password_changed_at
        varchar recovery_email
        timestamptz recovery_email_verified_at
        varchar restriction_status
        text restriction_reason
        timestamptz deactivated_at
        varchar terms_version_accepted
        timestamptz created_at
        bigint version
    }
    store {
        uuid id PK
        uuid owner_seller_id FK
        varchar name
        varchar slug
        varchar status
        char primary_currency
        varchar default_language
        jsonb description
        jsonb contact
        varchar theme_color
        uuid logo_object_id
        uuid banner_object_id
        timestamptz published_at
        timestamptz closing_started_at
        timestamptz closed_at
        boolean counts_toward_quota
        uuid test_customer_id FK
        timestamptz created_at
        bigint version
    }
    store_slug_history {
        uuid id PK
        uuid store_id FK
        varchar slug
        timestamptz active_from
        timestamptz retired_at
        timestamptz redirect_until
    }
    store_lifecycle_event {
        uuid id PK
        uuid store_id FK
        varchar from_status
        varchar to_status
        varchar actor_type
        uuid actor_id
        text reason
        timestamptz reauthenticated_at
        boolean confirmation_captured
        timestamptz occurred_at
    }
    store_policy_version {
        uuid id PK
        uuid store_id FK
        integer version_number
        integer return_window_days
        jsonb return_conditions
        varchar delivery_fee_refundable
        jsonb delivery_fee_refund_treatment
        jsonb disclosures
        timestamptz effective_from
        uuid created_by FK
    }
    payment_method_config {
        uuid id PK
        uuid store_id FK
        varchar method
        boolean enabled
        varchar status
        varchar account_name
        varchar bank_name
        bytea account_number_ciphertext
        varchar account_number_last4
        uuid khqr_object_id
        bigint version
        timestamptz updated_at
    }
    payment_method_config_history {
        uuid id PK
        uuid store_id FK
        uuid config_id FK
        varchar change_type
        bytea values_ciphertext
        uuid changed_by
        timestamptz reauthenticated_at
        boolean flagged
        timestamptz occurred_at
    }
    payment_config_review {
        uuid id PK
        uuid store_id FK
        uuid history_id FK
        varchar status
        text flag_reasons
        uuid decided_by FK
        text decision_reason
        timestamptz decided_at
        timestamptz created_at
    }
    fulfillment_config {
        uuid store_id PK
        boolean delivery_enabled
        boolean pickup_enabled
        text pickup_location
        jsonb pickup_instructions
        integer collection_period_hours
        jsonb estimated_delivery
        bigint version
    }
    delivery_zone {
        uuid id PK
        uuid store_id FK
        jsonb name
        numeric fee_amount
        char currency
        boolean active
        integer position
        bigint version
    }
    limit_override {
        uuid id PK
        uuid seller_id FK
        uuid store_id FK
        varchar limit_key
        integer value
        text reason
        uuid granted_by FK
        timestamptz revoked_at
        timestamptz created_at
    }
    ownership_transfer {
        uuid id PK
        uuid store_id FK
        uuid from_seller_id FK
        uuid to_seller_id FK
        varchar status
        uuid decided_by
        text decision_reason
        timestamptz completed_at
        timestamptz created_at
        bigint version
    }
```

### Catalog

```mermaid
erDiagram
    store ||--|{ category : "store_id"
    category ||--o{ category : "store_id, parent_id"
    store ||--|{ product : "store_id"
    category ||--o{ product : "store_id, category_id"
    product ||--|{ product_variant : "store_id, product_id"
    product ||--|{ product_media : "store_id, product_id"
    product_media ||--|{ product_media_variant : "store_id, media_id"
    product_variant ||--|{ product_media_variant : "store_id, variant_id"
    store ||--|{ catalog_import : "store_id"
    catalog_import ||--|{ catalog_import_error : "store_id, import_id"
    store {
        uuid id PK
        uuid owner_seller_id FK
        varchar name
        varchar slug
        varchar status
        char primary_currency
        varchar default_language
        jsonb description
        jsonb contact
        varchar theme_color
        uuid logo_object_id
        uuid banner_object_id
        timestamptz published_at
        timestamptz closing_started_at
        timestamptz closed_at
        boolean counts_toward_quota
        uuid test_customer_id FK
        timestamptz created_at
        bigint version
    }
    category {
        uuid id PK
        uuid store_id FK
        uuid parent_id FK
        jsonb name
        integer position
        bigint version
    }
    attribute_template {
        uuid id PK
        varchar code
        jsonb name
        jsonb values
    }
    product {
        uuid id PK
        uuid store_id FK
        uuid category_id FK
        varchar status
        boolean moderation_hidden
        jsonb name
        jsonb description
        char currency
        numeric base_price
        numeric cost_price
        varchar discount_type
        numeric discount_value
        boolean discount_active
        jsonb attributes
        boolean ever_ordered
        boolean counts_toward_quota
        timestamptz archived_at
        timestamptz created_at
        bigint version
    }
    product_variant {
        uuid id PK
        uuid store_id FK
        uuid product_id FK
        varchar sku_code
        jsonb attribute_values
        numeric price
        numeric cost_price
        boolean active
        integer position
        timestamptz created_at
        bigint version
    }
    product_media {
        uuid id PK
        uuid store_id FK
        uuid product_id FK
        uuid original_object_id
        uuid display_object_id
        uuid thumbnail_object_id
        integer width
        integer height
        integer position
        varchar status
        timestamptz created_at
    }
    product_media_variant {
        uuid store_id PK
        uuid media_id PK
        uuid variant_id PK
    }
    catalog_import {
        uuid id PK
        uuid store_id FK
        varchar format
        uuid file_object_id
        varchar status
        integer row_count
        integer error_count
        jsonb preview
        uuid error_report_object_id
        uuid requested_by
        timestamptz applied_at
        timestamptz created_at
        bigint version
    }
    catalog_import_error {
        uuid id PK
        uuid store_id FK
        uuid import_id FK
        integer row_number
        varchar field
        varchar code
        text message
    }
```

### Inventory

```mermaid
erDiagram
    product_variant ||--|{ inventory_balance : "store_id, variant_id"
    customer_order ||--|{ inventory_reservation : "store_id, order_id, order_mode"
    order_line ||--|{ inventory_reservation : "store_id, order_line_id"
    product_variant ||--|{ inventory_reservation : "store_id, variant_id"
    product_variant ||--|{ inventory_movement : "store_id, variant_id"
    customer_order ||--o{ inventory_movement : "store_id, order_id, order_mode"
    customer_order ||--|{ order_line : "store_id, order_id"
    product_variant ||--|{ order_line : "store_id, variant_id"
    product_variant {
        uuid id PK
        uuid store_id FK
        uuid product_id FK
        varchar sku_code
        jsonb attribute_values
        numeric price
        numeric cost_price
        boolean active
        integer position
        timestamptz created_at
        bigint version
    }
    inventory_balance {
        uuid store_id PK
        uuid variant_id PK
        integer on_hand
        integer reserved
        integer low_stock_threshold
        bigint version
        timestamptz updated_at
    }
    inventory_reservation {
        uuid id PK
        uuid store_id FK
        uuid order_id FK
        varchar order_mode FK
        uuid order_line_id FK
        uuid variant_id FK
        integer quantity
        varchar status
        timestamptz ended_at
        varchar end_reason
        timestamptz created_at
    }
    inventory_movement {
        uuid id PK
        uuid store_id FK
        uuid variant_id FK
        varchar type
        integer on_hand_delta
        integer reserved_delta
        integer on_hand_after
        integer reserved_after
        uuid order_id FK
        varchar order_mode FK
        uuid reservation_id
        uuid return_request_id
        varchar actor_type
        uuid actor_id
        text reason
        timestamptz occurred_at
    }
    inventory_integrity_result {
        uuid id PK
        uuid store_id FK
        uuid run_id
        uuid variant_id
        integer expected_on_hand
        integer actual_on_hand
        integer expected_reserved
        integer actual_reserved
        timestamptz checked_at
    }
    customer_order {
        uuid id PK
        uuid store_id FK
        varchar reference
        varchar mode
        uuid customer_id FK
        uuid store_customer_id FK
        varchar status
        varchar payment_status
        varchar fulfillment_status
        uuid open_cancellation_request_id
        varchar fulfillment_method
        varchar payment_method
        char currency
        numeric merchandise_total
        numeric discount_total
        numeric delivery_fee
        numeric order_total
        numeric received_total
        numeric refunded_total
        varchar contact_phone
        text delivery_address
        point map_pin
        text delivery_instructions
        jsonb delivery_zone_snapshot
        uuid policy_version_id FK
        timestamptz confirmation_deadline
        timestamptz payment_deadline
        timestamptz reconciliation_deadline
        timestamptz ready_for_pickup_at
        timestamptz collection_deadline
        timestamptz discarded_at
        timestamptz confirmed_at
        timestamptz completed_at
        timestamptz ended_at
        varchar end_reason
        boolean legal_hold
        timestamptz created_at
        bigint version
    }
    order_line {
        uuid id PK
        uuid store_id FK
        uuid order_id FK
        uuid variant_id FK
        uuid product_id
        jsonb product_name
        jsonb variant_label
        varchar sku_code
        integer quantity
        numeric unit_price
        numeric discount_amount
        numeric line_total
        numeric unit_cost_snapshot
    }
```

### Cart, checkout and orders

```mermaid
erDiagram
    customer_identity ||--|{ cart : "customer_id"
    cart ||--|{ cart_item : "store_id, cart_id"
    customer_identity ||--|{ store_customer : "customer_id"
    store_policy_version ||--|{ checkout_quote : "store_id, policy_version_id"
    customer_identity ||--|{ customer_order : "customer_id"
    store_customer ||--o{ customer_order : "store_id, store_customer_id"
    store_policy_version ||--|{ customer_order : "store_id, policy_version_id"
    customer_order ||--|{ order_line : "store_id, order_id"
    customer_order ||--|{ order_status_history : "store_id, order_id"
    customer_identity {
        uuid id PK
        varchar kind
        bigint telegram_user_id
        varchar display_name
        varchar language
        uuid owner_seller_id FK
        timestamptz last_seen_at
        timestamptz anonymized_at
        timestamptz created_at
    }
    cart {
        uuid id PK
        uuid store_id FK
        uuid customer_id FK
        timestamptz updated_at
        timestamptz expires_at
    }
    cart_item {
        uuid store_id FK
        uuid cart_id PK
        uuid variant_id PK
        integer quantity
        timestamptz added_at
    }
    store_customer {
        uuid id PK
        uuid store_id FK
        uuid customer_id FK
        timestamptz first_order_at
        timestamptz last_order_at
        integer live_order_count
    }
    checkout_quote {
        uuid id PK
        uuid store_id FK
        uuid customer_id
        jsonb request
        jsonb lines
        numeric order_total
        char currency
        uuid policy_version_id FK
        timestamptz expires_at
        timestamptz created_at
    }
    customer_order {
        uuid id PK
        uuid store_id FK
        varchar reference
        varchar mode
        uuid customer_id FK
        uuid store_customer_id FK
        varchar status
        varchar payment_status
        varchar fulfillment_status
        uuid open_cancellation_request_id
        varchar fulfillment_method
        varchar payment_method
        char currency
        numeric merchandise_total
        numeric discount_total
        numeric delivery_fee
        numeric order_total
        numeric received_total
        numeric refunded_total
        varchar contact_phone
        text delivery_address
        point map_pin
        text delivery_instructions
        jsonb delivery_zone_snapshot
        uuid policy_version_id FK
        timestamptz confirmation_deadline
        timestamptz payment_deadline
        timestamptz reconciliation_deadline
        timestamptz ready_for_pickup_at
        timestamptz collection_deadline
        timestamptz discarded_at
        timestamptz confirmed_at
        timestamptz completed_at
        timestamptz ended_at
        varchar end_reason
        boolean legal_hold
        timestamptz created_at
        bigint version
    }
    order_line {
        uuid id PK
        uuid store_id FK
        uuid order_id FK
        uuid variant_id FK
        uuid product_id
        jsonb product_name
        jsonb variant_label
        varchar sku_code
        integer quantity
        numeric unit_price
        numeric discount_amount
        numeric line_total
        numeric unit_cost_snapshot
    }
    order_status_history {
        uuid id PK
        uuid store_id FK
        uuid order_id FK
        varchar dimension
        uuid subject_id
        varchar from_state
        varchar to_state
        varchar actor_type
        uuid actor_id
        varchar reason_code
        text note
        varchar correlation_id
        timestamptz occurred_at
    }
    store_policy_version {
        uuid id PK
        uuid store_id FK
        integer version_number
        integer return_window_days
        jsonb return_conditions
        varchar delivery_fee_refundable
        jsonb delivery_fee_refund_treatment
        jsonb disclosures
        timestamptz effective_from
        uuid created_by FK
    }
    idempotency_record {
        varchar scope PK
        uuid actor_id PK
        uuid idempotency_key PK
        varchar operation_id
        uuid store_id
        bytea request_hash
        smallint response_status
        jsonb response_body
        uuid resource_id
        timestamptz created_at
        timestamptz expires_at
    }
```

### Payments

```mermaid
erDiagram
    customer_order ||--|{ payment_instruction_snapshot : "store_id, order_id, order_mode"
    customer_order ||--|{ payment_submission : "store_id, order_id"
    customer_order ||--|{ payment_decision : "store_id, order_id"
    payment_submission ||--o{ payment_decision : "store_id, submission_id"
    customer_order ||--|{ reconciliation_case : "store_id, order_id"
    customer_order {
        uuid id PK
        uuid store_id FK
        varchar reference
        varchar mode
        uuid customer_id FK
        uuid store_customer_id FK
        varchar status
        varchar payment_status
        varchar fulfillment_status
        uuid open_cancellation_request_id
        varchar fulfillment_method
        varchar payment_method
        char currency
        numeric merchandise_total
        numeric discount_total
        numeric delivery_fee
        numeric order_total
        numeric received_total
        numeric refunded_total
        varchar contact_phone
        text delivery_address
        point map_pin
        text delivery_instructions
        jsonb delivery_zone_snapshot
        uuid policy_version_id FK
        timestamptz confirmation_deadline
        timestamptz payment_deadline
        timestamptz reconciliation_deadline
        timestamptz ready_for_pickup_at
        timestamptz collection_deadline
        timestamptz discarded_at
        timestamptz confirmed_at
        timestamptz completed_at
        timestamptz ended_at
        varchar end_reason
        boolean legal_hold
        timestamptz created_at
        bigint version
    }
    payment_instruction_snapshot {
        uuid id PK
        uuid store_id FK
        uuid order_id FK
        varchar order_mode FK
        varchar method
        varchar account_name
        varchar bank_name
        bytea account_number_ciphertext
        varchar account_number_last4
        uuid khqr_object_id
        numeric amount
        char currency
        timestamptz captured_at
    }
    payment_submission {
        uuid id PK
        uuid store_id FK
        uuid order_id FK
        uuid evidence_object_id
        bytea evidence_sha256
        varchar transaction_reference
        varchar reference_normalized
        text note
        uuid submitted_by FK
        timestamptz submitted_at
    }
    payment_decision {
        uuid id PK
        uuid store_id FK
        uuid order_id FK
        uuid submission_id FK
        varchar decision_type
        numeric amount_received
        char currency_received
        boolean recipient_confirmed
        varchar reference_normalized
        text note
        uuid decided_by FK
        timestamptz decided_at
    }
    reconciliation_case {
        uuid id PK
        uuid store_id FK
        uuid order_id FK
        varchar kind
        varchar status
        timestamptz opened_at
        timestamptz window_ends_at
        timestamptz escalated_at
        timestamptz resolved_at
        varchar resolution
    }
```

### Fulfillment and aftersales

```mermaid
erDiagram
    customer_order ||--|{ order_line : "store_id, order_id"
    customer_order ||--|{ delivery_attempt : "store_id, order_id"
    customer_order ||--|{ cancellation_request : "store_id, order_id"
    customer_order ||--|{ return_request : "store_id, order_id"
    return_request ||--|{ return_item : "store_id, return_id"
    order_line ||--|{ return_item : "store_id, order_line_id"
    customer_order ||--|{ refund : "store_id, order_id"
    refund ||--|{ refund_allocation : "store_id, refund_id"
    customer_order {
        uuid id PK
        uuid store_id FK
        varchar reference
        varchar mode
        uuid customer_id FK
        uuid store_customer_id FK
        varchar status
        varchar payment_status
        varchar fulfillment_status
        uuid open_cancellation_request_id
        varchar fulfillment_method
        varchar payment_method
        char currency
        numeric merchandise_total
        numeric discount_total
        numeric delivery_fee
        numeric order_total
        numeric received_total
        numeric refunded_total
        varchar contact_phone
        text delivery_address
        point map_pin
        text delivery_instructions
        jsonb delivery_zone_snapshot
        uuid policy_version_id FK
        timestamptz confirmation_deadline
        timestamptz payment_deadline
        timestamptz reconciliation_deadline
        timestamptz ready_for_pickup_at
        timestamptz collection_deadline
        timestamptz discarded_at
        timestamptz confirmed_at
        timestamptz completed_at
        timestamptz ended_at
        varchar end_reason
        boolean legal_hold
        timestamptz created_at
        bigint version
    }
    order_line {
        uuid id PK
        uuid store_id FK
        uuid order_id FK
        uuid variant_id FK
        uuid product_id
        jsonb product_name
        jsonb variant_label
        varchar sku_code
        integer quantity
        numeric unit_price
        numeric discount_amount
        numeric line_total
        numeric unit_cost_snapshot
    }
    delivery_attempt {
        uuid id PK
        uuid store_id FK
        uuid order_id FK
        integer attempt_number
        varchar outcome
        text failure_reason
        text customer_agreement_note
        timestamptz agreed_at
        timestamptz started_at
        timestamptz ended_at
        uuid recorded_by
    }
    cancellation_request {
        uuid id PK
        uuid store_id FK
        uuid order_id FK
        varchar status
        varchar reason_code
        text note
        uuid decided_by
        text decision_reason
        varchar withdrawal_condition
        timestamptz decided_at
        timestamptz created_at
    }
    return_request {
        uuid id PK
        uuid store_id FK
        uuid order_id FK
        varchar status
        varchar reason_code
        text note
        text decision_reason
        timestamptz decided_at
        timestamptz created_at
        bigint version
    }
    return_item {
        uuid id PK
        uuid store_id FK
        uuid return_id FK
        uuid order_line_id FK
        integer quantity
        varchar inspection_outcome
        timestamptz inspected_at
    }
    refund {
        uuid id PK
        uuid store_id FK
        uuid order_id FK
        varchar source_type
        uuid source_id
        varchar status
        numeric obligation_amount
        char currency
        numeric refunded_amount
        varchar method
        varchar reference
        timestamptz acknowledged_at
        timestamptz initiated_at
        timestamptz completed_at
        varchar dispute_status
        timestamptz closed_at
        timestamptz created_at
        bigint version
    }
    refund_allocation {
        uuid id PK
        uuid store_id FK
        uuid refund_id FK
        varchar component
        numeric amount
        uuid recorded_by
        timestamptz recorded_at
    }
```

### Platform operations

```mermaid
erDiagram
    outbox_event ||--|{ notification : "event_id"
    notification ||--|{ notification_attempt : "notification_id"
    support_case ||--|{ support_case_event : "case_id"
    support_case ||--|{ support_access_grant : "case_id"
    platform_setting ||--|{ platform_setting_history : "key"
    outbox_event {
        uuid id PK
        varchar event_type
        smallint event_version
        varchar aggregate_type
        uuid aggregate_id
        uuid store_id
        varchar order_mode
        jsonb payload
        varchar correlation_id
        uuid causation_id
        timestamptz occurred_at
        varchar status
        integer attempts
        timestamptz next_attempt_at
        varchar claimed_by
        timestamptz claimed_until
        varchar last_error
        timestamptz processed_at
    }
    notification {
        uuid id PK
        uuid event_id FK
        uuid store_id
        varchar recipient_type
        uuid recipient_id
        varchar channel
        varchar template_code
        varchar language
        boolean is_test
        varchar status
        integer attempts
        timestamptz next_attempt_at
        varchar provider_message_id
        varchar last_error_code
        timestamptz accepted_at
        timestamptz read_at
        timestamptz created_at
    }
    notification_attempt {
        uuid id PK
        uuid notification_id FK
        timestamptz attempted_at
        varchar outcome
        smallint http_status
        varchar error_code
        integer retry_after_seconds
    }
    bot_link {
        uuid id PK
        uuid seller_id FK
        bigint telegram_user_id
        bigint telegram_chat_id
        varchar status
        timestamptz linked_at
        timestamptz unlinked_at
    }
    bot_action_token {
        varchar id PK
        uuid store_id FK
        uuid seller_id FK
        uuid order_id FK
        varchar action
        timestamptz expires_at
        timestamptz consumed_at
        timestamptz created_at
    }
    telegram_update_receipt {
        bigint update_id PK
        timestamptz received_at
        varchar update_type
        varchar outcome
    }
    export_job {
        uuid id PK
        uuid store_id FK
        uuid requested_by FK
        varchar type
        varchar format
        jsonb params
        varchar status
        uuid object_id
        integer row_count
        timestamptz completed_at
        timestamptz expires_at
        timestamptz created_at
    }
    kpi_event {
        uuid id PK
        uuid store_id FK
        varchar event_type
        uuid order_id FK
        varchar order_mode FK
        timestamptz occurred_at
        jsonb attributes
    }
    support_case {
        uuid id PK
        uuid store_id FK
        uuid order_id FK
        uuid refund_id FK
        varchar opened_by_type
        uuid opened_by_id
        varchar category
        varchar priority
        varchar status
        text description
        timestamptz acknowledge_by
        text resolution
        timestamptz resolved_at
        timestamptz created_at
        bigint version
    }
    support_case_event {
        uuid id PK
        uuid case_id FK
        varchar action
        varchar actor_type
        uuid actor_id
        text note
        timestamptz occurred_at
    }
    support_access_grant {
        uuid id PK
        uuid administrator_id FK
        uuid case_id FK
        uuid store_id FK
        text purpose
        timestamptz granted_at
        timestamptz expires_at
        timestamptz revoked_at
    }
    platform_setting {
        varchar key PK
        jsonb value
        uuid updated_by FK
        timestamptz updated_at
        bigint version
    }
    platform_setting_history {
        uuid id PK
        varchar key FK
        jsonb old_value
        jsonb new_value
        uuid changed_by
        text reason
        timestamptz changed_at
    }
    moderation_action {
        uuid id PK
        uuid store_id FK
        uuid product_id FK
        varchar action
        text reason
        uuid administrator_id FK
        timestamptz occurred_at
    }
    legal_hold {
        uuid id PK
        varchar scope_type
        uuid scope_id
        text reason
        varchar status
        uuid created_by FK
        uuid released_by
        timestamptz released_at
        timestamptz created_at
    }
    data_request {
        uuid id PK
        varchar subject_type
        uuid subject_id
        varchar type
        varchar status
        text reason
        uuid decided_by FK
        timestamptz completed_at
        timestamptz created_at
    }
    release_gate_evidence {
        uuid id PK
        varchar gate_id
        varchar item_code
        text evidence_reference
        text note
        uuid recorded_by FK
        timestamptz recorded_at
    }
    audit_event {
        uuid id PK
        timestamptz occurred_at
        varchar actor_type
        uuid actor_id
        uuid store_id
        varchar action
        varchar target_type
        varchar target_id
        varchar outcome
        text reason
        varchar correlation_id
        bytea ip_prefix_hash
        jsonb details
        bytea prev_hash
        bytea hash
    }
    stored_object {
        uuid id PK
        uuid store_id FK
        varchar bucket_class
        varchar object_key
        varchar content_type
        bigint bytes
        bytea sha256
        varchar owner_type
        uuid owner_id
        varchar status
        varchar scan_status
        timestamptz delete_after
        timestamptz created_at
    }
    job_run {
        uuid id PK
        varchar job_name
        timestamptz started_at
        timestamptz finished_at
        varchar status
        integer items_processed
        varchar error
    }
    shedlock {
        varchar name PK
        timestamptz lock_until
        timestamptz locked_at
        varchar locked_by
    }
```

## 4. Cross-module relationships

```mermaid
flowchart LR
    subgraph identity
        seller_account
        customer_identity
        administrator
    end
    subgraph store
        store_t[store]
        store_policy_version
        payment_method_config
    end
    subgraph catalog
        product_variant
    end
    subgraph inventory
        inventory_balance
        inventory_reservation
        inventory_movement
    end
    subgraph ordering
        customer_order
        order_line
        store_customer
    end
    subgraph payment
        payment_decision
        reconciliation_case
    end
    subgraph aftersales
        refund
        cancellation_request
    end
    seller_account --> store_t
    customer_identity --> store_customer
    store_t --> customer_order
    store_policy_version --> customer_order
    product_variant --> order_line
    product_variant --> inventory_balance
    customer_order --> inventory_reservation
    customer_order --> inventory_movement
    customer_order --> payment_decision
    customer_order --> reconciliation_case
    customer_order --> refund
    customer_order --> cancellation_request
```

Cross-module foreign keys are allowed **only** from a higher module to a lower module's table (the same direction as code dependencies, TD-006 §3), with two documented exceptions: `inventory_reservation → customer_order` and `inventory_movement → customer_order`. Both tables belong to `inventory` (lower) but reference the order. This is accepted because they are written only inside ordering, payment, fulfillment or aftersales transactions through `ReservationService`, and the composite FK `(store_id, order_id, order_mode)` is what enforces test-order isolation at the database level (ADR-022). Code dependencies remain one-directional: `inventory` code never reads orders.

## 5. Coverage of PROMPT-005 §18 candidates and exclusions

| Candidate | Final entity | Note |
|---|---|---|
| Users / actor identities | `seller_account`, `administrator`, `customer_identity` | Separate realms instead of one users table (different credentials and lifecycles) |
| Seller credentials, sessions, remembered devices, recovery tokens, MFA | `seller_account.password_hash`, `auth_session` (incl. remembered-device hash), `one_time_token`, `administrator.mfa_secret_ciphertext` | Remembered device is a column of the session (one device per session) |
| Customer Telegram identities | `customer_identity`, `customer_session`, `telegram_init_data_receipt` | — |
| Verification records | `seller_verification`, `verification_decision`, `phone_verification_challenge` | — |
| Sellers, stores, lifecycle history, settings, policy versions, payment and fulfillment configuration, quota overrides | `store`, `store_lifecycle_event`, `store_policy_version`, `payment_method_config(+_history, payment_config_review)`, `fulfillment_config`, `delivery_zone`, `limit_override` | Seller profile fields live in `seller_account`/`seller_verification` (no separate seller table needed) |
| Categories, products, translations, attributes, variants, SKUs, media, imports | `category`, `product`, `product_variant`, `product_media(+_variant)`, `attribute_template`, `catalog_import(+_error)` | Translations stored as `{km,en}` JSON columns (two fixed languages); attribute values as JSON on product/variant — separate translation and attribute-value tables excluded as unnecessary for two languages and ≤ 100 variants |
| Inventory balances, movements, reservations | `inventory_balance`, `inventory_movement`, `inventory_reservation`, `inventory_integrity_result` | Single location (multi-location is P2) |
| Carts, orders, lines, snapshots, histories, checkout idempotency | `cart`, `cart_item`, `customer_order`, `order_line`, `order_status_history`, `checkout_quote`, `idempotency_record` | Address and price snapshots are columns of the order/lines; policy snapshot is a reference to an immutable version |
| Payments | `payment_instruction_snapshot`, `payment_submission`, `payment_decision`, `reconciliation_case` | Cash collection is a `payment_decision` of type CASH_COLLECTED (unique per order); payment obligation is represented by order totals and payment status |
| Fulfillment and aftersales | `delivery_attempt`, `cancellation_request`, `return_request`, `return_item`, `refund`, `refund_allocation` | Pickup details are order columns; disputes are tracked on `refund.dispute_status` and `support_case` |
| Platform operations | `outbox_event`, `notification`, `notification_attempt`, `audit_event`, `support_case(+_event)`, `support_access_grant`, `export_job`, `platform_setting(+_history)`, `legal_hold`, `data_request`, `release_gate_evidence`, `moderation_action`, `kpi_event`, `stored_object`, `job_run`, `shedlock`, `bot_link`, `bot_action_token`, `telegram_update_receipt` | — |
| Test-order isolation structures | `customer_order.mode`, composite FKs with `order_mode`, `customer_identity.kind = TEST`, `store.test_customer_id`, CHECKs on `notification` and `kpi_event` | No separate sandbox tables (ADR-022) |
| Excluded | Employees/staff/roles, subscriptions/billing, multi-location inventory, coupons, couriers, marketplace | P2 or out of scope (AGENTS.md §4) |

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-17 | TASK-005 | Initial draft. |
