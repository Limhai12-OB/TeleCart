# TeleCart — Database Schema Specification

| Attribute | Value |
|---|---|
| Document ID | TD-011 |
| Version | 1.10.0 |
| Status | Draft — Pending Technical and Product Owner Review |
| Last updated | 2026-12-25 |
| Purpose | Non-executable, implementation-ready specification of every proposed PostgreSQL table. |
| Related documents | [Database Architecture](DATABASE_ARCHITECTURE.md), [Entity Relationship Diagram](ENTITY_RELATIONSHIP_DIAGRAM.md), [Data Dictionary](DATA_DICTIONARY.md), [Data Integrity and Concurrency](DATA_INTEGRITY_AND_CONCURRENCY.md) |
| Source references | PROMPT-005 §19; DR-001 to DR-036 |

---

> **Not a migration.** This specification is the input for Flyway migrations written in PROMPT-006 and later. Column types, constraint expressions and index definitions are written in PostgreSQL syntax for precision but have **not been executed** against a database.

## 1. Conventions

| Topic | Convention |
|---|---|
| Names | `snake_case`, singular table names; `customer_order` avoids the reserved word `order`; constraint names `pk_<table>`, `fk_<table>__<ref>`, `uq_<table>__<cols>`, `ck_<table>__<rule>`, `ix_<table>__<cols>` |
| Primary keys | `id uuid` (UUIDv7 from the application) unless stated |
| Tenant columns | `store_id uuid NOT NULL` first in composite keys and indexes |
| Money | `numeric(14,2)` with a `currency char(3)` column (USD, KHR); KHR whole-number CHECKs |
| Time | `timestamptz`; defaults `now()` (transaction time) except audit (`clock_timestamp()`) |
| Localized text | `jsonb` `{"km": "...", "en": "..."}`; at least one language required (application validation) |
| States | `varchar` with CHECK lists (not PostgreSQL enums) so that adding a state is a simple migration |
| Optimistic locking | `version bigint NOT NULL DEFAULT 0`, incremented on update; exposed as ETag |
| Insert-only tables | No UPDATE/DELETE privilege for `telecart_app`: `inventory_movement`, `order_status_history`, `order_line`, `store_policy_version`, `payment_instruction_snapshot`, `payment_submission`, `payment_decision`, `refund_allocation`, `verification_decision`, `store_lifecycle_event`, `payment_method_config_history`, `platform_setting_history`, `moderation_action`, `audit_event`, `support_case_event` |
| Encryption | Storage-level encryption for the whole database (provider or disk); application-level envelope encryption (`*_ciphertext bytea`) for bank account numbers and MFA secrets; key in the secret store, rotation by re-encryption job |
| RLS | Enabled and forced on all `TENANT` tables (DATABASE_ARCHITECTURE §6) |

## 2. Roles and privileges

| Role | Purpose | Attributes |
|---|---|---|
| `telecart_owner` | Owns schema; runs Flyway | Login only from the migration job; not used by the application |
| `telecart_app` | Application runtime | No `BYPASSRLS`, not owner; DML per table as listed in §1; no DDL |
| `telecart_retention` | Retention/anonymization job for insert-only tables | DELETE/UPDATE on specific tables only; used only when retention is approved |
| `telecart_readonly` | Future reporting replica, support diagnostics | SELECT on approved views only |
| `telecart_backup` | Backup tooling | Replication/backup privileges only |

## 3. Reporting views

| View | Definition (summary) | Purpose |
|---|---|---|
| `v_live_completed_order` | `customer_order` WHERE `mode='LIVE' AND status='COMPLETED'` | Sales (RD-E04): every analytics and KPI query starts here or from `v_live_order` |
| `v_live_order` | `customer_order` WHERE `mode='LIVE'` | Order summaries, exports |
| `v_live_refund_allocation` | `refund_allocation` joined to LIVE orders | Refund reporting by period recorded |

Reporting code is denied direct SELECT on `customer_order` by an ArchUnit rule; it uses these views, which makes test-order exclusion structural (ADR-022).

## 4. Statistics

| Measure | Value |
|---|---|
| Tables | 72 |
| Tenant-scoped (incl. `store` root) | 42 (41 + 1) |
| Global identity and reference | 13 |
| Platform operations | 17 |
| Columns | 730 |
| Foreign keys | 96 |
| Unique constraints (beyond PK) | 45 |
| Check constraints | 109 |
| Additional indexes (incl. partial unique) | 84 |
| Modules owning tables | 16 |

## 5. Table specifications

## Module `identity` (7 tables)

> **IM1 implementation (migration `V202612180001__identity_foundation`, 2026-12-18).** The seven tables below were implemented with these recorded refinements: `seller_account` gains `credential_version` and `recovery_email_verified_at` and has no `seller_verification` row at registration (IM2); `administrator` gains `credential_version`, `status` (`PROVISIONED`, `ACTIVE`, `DEACTIVATED`; ACTIVE requires an enrolled MFA secret), AES-GCM `mfa_secret_ciphertext`/`mfa_pending_secret_ciphertext` and `last_totp_step`; `auth_session` gains `MFA_ENROLMENT_REQUIRED`, `challenge_expires_at`, `recent_auth_at`, `credential_version`, `remembered_device_id` and `failed_challenge_attempts`; `customer_session` is capped at 24 h by a CHECK; `one_time_token` gains `bound_value_hash` (verification tokens are bound to the address). **Three tables were added:** `remembered_device` (decision I2: a device lives up to 30 days, longer than a 24-hour session), `admin_recovery_code` (decision I3: SHA-256 digests, single use) and `auth_throttle` (PostgreSQL-backed throttling with HMAC-keyed rows). Roles and permissions are derived from the actor type (owner-only MVP), so no role tables exist. FKs `platform_setting.updated_by` and `platform_setting_history.changed_by` → `administrator` were added. `audit_event.actor_id` stays without FK (polymorphic actor, history must survive account changes). Runtime grants: no DELETE on account tables; DELETE only on session, token, throttle and replay-receipt tables (housekeeping).

### seller_account

| Attribute | Value |
|---|---|
| Owning module | `identity` |
| Purpose | Seller login identity, credentials and restriction status (one person may own several stores). |
| Tenant scope | GLOBAL |
| Primary key | (id) |
| Foreign keys | — |
| Unique constraints | (username_normalized) |
| Check constraints | `restriction_status IN ('ACTIVE','RESTRICTED','SECURITY_LOCKDOWN','DEACTIVATED')` |
| Indexes (beyond keys) | (lower(recovery_email)) for reset lookup |
| Sensitivity | PII; credential hash |
| Retention | Life of account; anonymized on deletion (OI-008) |
| Lifecycle | SM-01b |
| Transactional considerations | Restriction change and session revocation in one transaction |
| Related requirements | FR-AUTH-001, FR-AUTH-013, FR-AUTH-014, FR-AUTH-010, DR-002, DR-034 |
| Release | P0 |

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | uuid | NOT NULL | — | — |
| `username_normalized` | varchar(32) | NOT NULL | — | NFKC, lower-case, normalized (OI-036) |
| `username_display` | varchar(32) | NOT NULL | — | — |
| `password_hash` | varchar(255) | NOT NULL | — | Encoded Argon2id hash incl. parameters (proposed) |
| `password_changed_at` | timestamptz | NOT NULL | — | — |
| `recovery_email` | varchar(254) | NOT NULL | — | PII; encrypted at rest by storage encryption |
| `recovery_email_verified_at` | timestamptz | NULL | — | — |
| `restriction_status` | varchar(24) | NOT NULL | 'ACTIVE' | SM-01b |
| `restriction_reason` | text | NULL | — | — |
| `deactivated_at` | timestamptz | NULL | — | — |
| `terms_version_accepted` | varchar(32) | NOT NULL | — | — |
| `created_at` | timestamptz | NOT NULL | now() | UTC |
| `version` | bigint | NOT NULL | 0 | Optimistic lock |

### administrator

| Attribute | Value |
|---|---|
| Owning module | `identity` |
| Purpose | Individually attributable administrator accounts with mandatory TOTP. |
| Tenant scope | GLOBAL |
| Primary key | (id) |
| Foreign keys | (created_by) → administrator(id) ON DELETE RESTRICT |
| Unique constraints | (username) |
| Check constraints | `status IN ('PROVISIONED','ACTIVE','DEACTIVATED')`; `status <> 'ACTIVE' OR mfa_enrolled_at IS NOT NULL` |
| Indexes (beyond keys) | — |
| Sensitivity | Credential; MFA secret (confidential) |
| Retention | Account life + audit retention (12 months proposed, RD-E07) |
| Lifecycle | Provisioned → Active → Deactivated |
| Transactional considerations | — |
| Related requirements | FR-ADMIN-013, FR-ADMIN-015, NFR-SEC-015 |
| Release | P0 |

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | uuid | NOT NULL | — | — |
| `username` | varchar(64) | NOT NULL | — | — |
| `display_name` | varchar(128) | NOT NULL | — | — |
| `password_hash` | varchar(255) | NOT NULL | — | — |
| `status` | varchar(16) | NOT NULL | 'PROVISIONED' | — |
| `mfa_secret_ciphertext` | bytea | NULL | — | Application-level envelope encryption; never logged |
| `mfa_enrolled_at` | timestamptz | NULL | — | — |
| `last_totp_step` | bigint | NULL | — | Prevents TOTP code reuse |
| `created_by` | uuid | NULL | — | Null only for the bootstrap administrator |
| `deactivated_at` | timestamptz | NULL | — | — |
| `created_at` | timestamptz | NOT NULL | now() | UTC |
| `version` | bigint | NOT NULL | 0 | Optimistic lock |

### auth_session

| Attribute | Value |
|---|---|
| Owning module | `identity` |
| Purpose | Server-side sessions for sellers and administrators (idle lock, absolute expiry, remembered device, revocation). |
| Tenant scope | GLOBAL |
| Primary key | (id) |
| Foreign keys | (seller_id) → seller_account(id) ON DELETE CASCADE; (administrator_id) → administrator(id) ON DELETE CASCADE |
| Unique constraints | (session_secret_hash); (remembered_device_hash) |
| Check constraints | `(actor_type='SELLER' AND seller_id IS NOT NULL AND administrator_id IS NULL) OR (actor_type='ADMIN' AND administrator_id IS NOT NULL AND seller_id IS NULL)`; `state IN ('ACTIVE','LOCKED','REVOKED','EXPIRED')` |
| Indexes (beyond keys) | (seller_id) WHERE state IN ('ACTIVE','LOCKED'); (absolute_expires_at) for cleanup |
| Sensitivity | Credential material (hashes only) |
| Retention | Deleted 30 days after expiry or revocation (proposed) |
| Lifecycle | ACTIVE ↔ LOCKED → REVOKED/EXPIRED |
| Transactional considerations | Row lock on unlock/re-authentication; revocation is a single UPDATE |
| Related requirements | FR-AUTH-007, FR-AUTH-008, FR-AUTH-016, FR-AUTH-017, DR-034, RD-G08 |
| Release | P0 |

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | uuid | NOT NULL | — | Public session handle (not the secret) |
| `actor_type` | varchar(8) | NOT NULL | — | SELLER or ADMIN |
| `seller_id` | uuid | NULL | — | — |
| `administrator_id` | uuid | NULL | — | — |
| `session_secret_hash` | bytea | NOT NULL | — | SHA-256 of the cookie secret; rotated on unlock and re-authentication |
| `remembered_device_hash` | bytea | NULL | — | SHA-256 of the remembered-device secret; cannot authorize requests |
| `state` | varchar(12) | NOT NULL | 'ACTIVE' | ACTIVE, LOCKED, REVOKED, EXPIRED |
| `last_activity_at` | timestamptz | NOT NULL | — | Server-side idle clock |
| `idle_timeout_seconds` | integer | NOT NULL | — | 1800 for sellers (RD-B03) |
| `absolute_expires_at` | timestamptz | NOT NULL | — | ≤ 30 days when remembered (RD-B03) |
| `last_password_at` | timestamptz | NOT NULL | — | Recent re-authentication evidence |
| `last_mfa_at` | timestamptz | NULL | — | Administrators |
| `revoked_at` | timestamptz | NULL | — | — |
| `revoke_reason` | varchar(32) | NULL | — | — |
| `user_agent_label` | varchar(128) | NULL | — | Coarse device label for the session list |
| `ip_prefix_hash` | bytea | NULL | — | Keyed hash; no raw IP stored |
| `created_at` | timestamptz | NOT NULL | now() | UTC |

### customer_identity

| Attribute | Value |
|---|---|
| Owning module | `identity` |
| Purpose | One platform identity per validated Telegram user (RD-E06); test identities for test orders. |
| Tenant scope | GLOBAL |
| Primary key | (id) |
| Foreign keys | (owner_seller_id) → seller_account(id) ON DELETE CASCADE |
| Unique constraints | (telegram_user_id) |
| Check constraints | `kind IN ('REAL','TEST')`; `(kind='REAL' AND telegram_user_id IS NOT NULL AND owner_seller_id IS NULL) OR (kind='TEST' AND telegram_user_id IS NULL AND owner_seller_id IS NOT NULL)`; `language IN ('km','en')` |
| Indexes (beyond keys) | — |
| Sensitivity | PII |
| Retention | Anonymized on verified deletion request unless obligations or holds (OI-008) |
| Lifecycle | Created at first validated use |
| Transactional considerations | Upsert on session creation |
| Related requirements | FR-AUTH-005, DR-001, DR-003, FR-GOV-005 |
| Release | P0 |

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | uuid | NOT NULL | — | — |
| `kind` | varchar(8) | NOT NULL | 'REAL' | REAL or TEST |
| `telegram_user_id` | bigint | NULL | — | Validated from init data; null only for TEST |
| `display_name` | varchar(128) | NULL | — | From validated init data |
| `language` | varchar(2) | NOT NULL | 'km' | — |
| `owner_seller_id` | uuid | NULL | — | Only for TEST identities |
| `last_seen_at` | timestamptz | NULL | — | — |
| `anonymized_at` | timestamptz | NULL | — | — |
| `created_at` | timestamptz | NOT NULL | now() | UTC |

### customer_session

| Attribute | Value |
|---|---|
| Owning module | `identity` |
| Purpose | Opaque customer bearer sessions (≤ 24 h, RD-B11). |
| Tenant scope | GLOBAL |
| Primary key | (id) |
| Foreign keys | (customer_id) → customer_identity(id) ON DELETE CASCADE |
| Unique constraints | (token_hash) |
| Check constraints | `expires_at <= created_at + interval '24 hours'` |
| Indexes (beyond keys) | (expires_at) |
| Sensitivity | Credential material (hash) |
| Retention | Deleted 7 days after expiry (proposed) |
| Lifecycle | Active → expired/revoked |
| Transactional considerations | — |
| Related requirements | FR-AUTH-005, FR-AUTH-006, NFR-SEC-004 |
| Release | P0 |

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | uuid | NOT NULL | — | — |
| `customer_id` | uuid | NOT NULL | — | — |
| `token_hash` | bytea | NOT NULL | — | SHA-256 of bearer token |
| `init_data_auth_date` | timestamptz | NOT NULL | — | From validated init data |
| `expires_at` | timestamptz | NOT NULL | — | ≤ created_at + 24 h |
| `revoked_at` | timestamptz | NULL | — | — |
| `created_at` | timestamptz | NOT NULL | now() | UTC |

### telegram_init_data_receipt

| Attribute | Value |
|---|---|
| Owning module | `identity` |
| Purpose | Replay protection: hash of each accepted init data payload for its freshness window. |
| Tenant scope | GLOBAL |
| Primary key | (init_data_hash) |
| Foreign keys | — |
| Unique constraints | — |
| Check constraints | — |
| Indexes (beyond keys) | (expires_at) for purge |
| Sensitivity | Pseudonymous identifier |
| Retention | Purged after expires_at |
| Lifecycle | Insert-once |
| Transactional considerations | INSERT … ON CONFLICT DO NOTHING; zero rows ⇒ replay |
| Related requirements | FR-AUTH-006, NFR-SEC-004, IR-TG-004 |
| Release | P0 |

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `init_data_hash` | bytea | NOT NULL | — | SHA-256 of the raw init data string |
| `telegram_user_id` | bigint | NOT NULL | — | — |
| `auth_date` | timestamptz | NOT NULL | — | — |
| `accepted_at` | timestamptz | NOT NULL | now() | — |
| `expires_at` | timestamptz | NOT NULL | — | auth_date + accepted window |

### one_time_token

| Attribute | Value |
|---|---|
| Owning module | `identity` |
| Purpose | Single-use, time-limited tokens (password reset, email verification, bot linking, Telegram verification, administrator setup). |
| Tenant scope | GLOBAL |
| Primary key | (id) |
| Foreign keys | — |
| Unique constraints | (token_hash) |
| Check constraints | `purpose IN ('PASSWORD_RESET','EMAIL_VERIFICATION','BOT_LINK','TELEGRAM_VERIFICATION','ADMIN_SETUP')` |
| Indexes (beyond keys) | (subject_type, subject_id, purpose) WHERE consumed_at IS NULL |
| Sensitivity | Credential material (hash) |
| Retention | Purged 7 days after expiry (proposed) |
| Lifecycle | Issued → consumed/expired |
| Transactional considerations | Consume with UPDATE … WHERE consumed_at IS NULL AND expires_at > now() |
| Related requirements | FR-AUTH-002, FR-AUTH-009, NFR-SEC-018, FR-NOTIF-002, FR-ONB-002 |
| Release | P0 |

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | uuid | NOT NULL | — | — |
| `purpose` | varchar(24) | NOT NULL | — | — |
| `subject_type` | varchar(16) | NOT NULL | — | — |
| `subject_id` | uuid | NOT NULL | — | — |
| `token_hash` | bytea | NOT NULL | — | Only the hash is stored |
| `expires_at` | timestamptz | NOT NULL | — | — |
| `consumed_at` | timestamptz | NULL | — | — |
| `attempts` | smallint | NOT NULL | 0 | — |
| `created_at` | timestamptz | NOT NULL | now() | UTC |

## Module `seller` (3 tables)

### seller_verification

| Attribute | Value |
|---|---|
| Owning module | `seller` |
| Purpose | Current verification state of a seller (Telegram, phone, administrator review). |
| Tenant scope | GLOBAL |
| Primary key | (id) |
| Foreign keys | (seller_id) → seller_account(id) ON DELETE CASCADE; (decided_by) → administrator(id) ON DELETE RESTRICT |
| Unique constraints | (seller_id); (telegram_user_id) |
| Check constraints | `status IN ('NOT_SUBMITTED','PENDING_REVIEW','APPROVED','REJECTED','REVOKED')`; `status <> 'PENDING_REVIEW' OR (telegram_verified_at IS NOT NULL AND phone_verified_at IS NOT NULL)` |
| Indexes (beyond keys) | (status, submitted_at) WHERE status='PENDING_REVIEW' |
| Sensitivity | Confidential — verification |
| Retention | Pending OI-008 |
| Lifecycle | SM-01 |
| Transactional considerations | Decision + history + audit in one transaction |
| Related requirements | FR-ONB-001 to FR-ONB-010, DR-004 |
| Release | P0 |

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | uuid | NOT NULL | — | — |
| `seller_id` | uuid | NOT NULL | — | — |
| `status` | varchar(16) | NOT NULL | 'NOT_SUBMITTED' | SM-01 |
| `telegram_user_id` | bigint | NULL | — | Verified via bot deep link; not a login |
| `telegram_verified_at` | timestamptz | NULL | — | — |
| `phone_e164` | varchar(16) | NULL | — | Confidential — verification |
| `phone_verified_at` | timestamptz | NULL | — | — |
| `phone_method` | varchar(24) | NULL | — | Pending OI-004 |
| `submitted_at` | timestamptz | NULL | — | — |
| `decided_at` | timestamptz | NULL | — | — |
| `decided_by` | uuid | NULL | — | — |
| `rejection_reason` | text | NULL | — | — |
| `version` | bigint | NOT NULL | 0 | Optimistic lock |

### verification_decision

| Attribute | Value |
|---|---|
| Owning module | `seller` |
| Purpose | Append-only history of verification submissions and decisions. |
| Tenant scope | GLOBAL |
| Primary key | (id) |
| Foreign keys | (seller_id) → seller_account(id) ON DELETE CASCADE; (administrator_id) → administrator(id) ON DELETE RESTRICT |
| Unique constraints | — |
| Check constraints | — |
| Indexes (beyond keys) | (seller_id, occurred_at) |
| Sensitivity | Confidential — verification |
| Retention | Pending OI-008 |
| Lifecycle | Append-only |
| Transactional considerations | — |
| Related requirements | FR-ONB-004, FR-ONB-005, FR-ADMIN-001 |
| Release | P0 |

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | uuid | NOT NULL | — | — |
| `seller_id` | uuid | NOT NULL | — | — |
| `event` | varchar(16) | NOT NULL | — | SUBMITTED, APPROVED, REJECTED, REVOKED |
| `reason` | text | NULL | — | — |
| `administrator_id` | uuid | NULL | — | — |
| `occurred_at` | timestamptz | NOT NULL | now() | — |

### phone_verification_challenge

| Attribute | Value |
|---|---|
| Owning module | `seller` |
| Purpose | Phone verification attempts (method and provider pending OI-004). |
| Tenant scope | GLOBAL |
| Primary key | (id) |
| Foreign keys | (seller_id) → seller_account(id) ON DELETE CASCADE |
| Unique constraints | — |
| Check constraints | `attempts <= 5` |
| Indexes (beyond keys) | (seller_id, created_at) |
| Sensitivity | Confidential — verification |
| Retention | Purged 30 days after expiry (proposed) |
| Lifecycle | Issued → consumed/expired |
| Transactional considerations | — |
| Related requirements | FR-ONB-001, IR-VER-001 |
| Release | P0 |

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | uuid | NOT NULL | — | — |
| `seller_id` | uuid | NOT NULL | — | — |
| `phone_e164` | varchar(16) | NOT NULL | — | — |
| `method` | varchar(24) | NOT NULL | — | — |
| `code_hash` | bytea | NULL | — | — |
| `attempts` | smallint | NOT NULL | 0 | — |
| `expires_at` | timestamptz | NOT NULL | — | — |
| `consumed_at` | timestamptz | NULL | — | — |
| `created_at` | timestamptz | NOT NULL | now() | UTC |

## Module `store` (11 tables)

### store

| Attribute | Value |
|---|---|
| Owning module | `store` |
| Purpose | Store (tenant root). Every tenant row references it. |
| Tenant scope | TENANT-ROOT |
| Primary key | (id) |
| Foreign keys | (owner_seller_id) → seller_account(id) ON DELETE RESTRICT; (test_customer_id) → customer_identity(id) ON DELETE RESTRICT |
| Unique constraints | (slug) |
| Check constraints | `status IN ('DRAFT','PUBLISHED','PAUSED','SUSPENDED','CLOSING','CLOSED')`; `primary_currency IN ('USD','KHR')`; `slug ~ '^[a-z0-9](?:[a-z0-9-]{1,30}[a-z0-9])$'`; `(status='CLOSED') = (closed_at IS NOT NULL)` |
| Indexes (beyond keys) | (owner_seller_id) WHERE counts_toward_quota; (status) |
| Sensitivity | Public (profile); private business (status details) |
| Retention | Never physically deleted; Closed retained per OI-008 |
| Lifecycle | SM-02 |
| Transactional considerations | Lifecycle change + lifecycle event + audit in one transaction; quota checks lock the owner row |
| Related requirements | FR-STORE-001 to FR-STORE-022, DR-005 |
| Release | P0 |

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | uuid | NOT NULL | — | Immutable internal identifier (RD-C02) |
| `owner_seller_id` | uuid | NOT NULL | — | Single owner (FR-STORE-017) |
| `name` | varchar(120) | NOT NULL | — | — |
| `slug` | varchar(32) | NOT NULL | — | Current slug |
| `status` | varchar(12) | NOT NULL | 'DRAFT' | SM-02 |
| `primary_currency` | char(3) | NOT NULL | — | USD or KHR |
| `default_language` | varchar(2) | NOT NULL | 'km' | — |
| `description` | jsonb | NULL | — | Localized text {km,en} |
| `contact` | jsonb | NULL | — | Public contact |
| `theme_color` | varchar(7) | NULL | — | — |
| `logo_object_id` | uuid | NULL | — | — |
| `banner_object_id` | uuid | NULL | — | — |
| `published_at` | timestamptz | NULL | — | — |
| `closing_started_at` | timestamptz | NULL | — | — |
| `closed_at` | timestamptz | NULL | — | — |
| `counts_toward_quota` | boolean | NOT NULL | — | GENERATED ALWAYS AS (status <> 'CLOSED') STORED (RD-G07) |
| `test_customer_id` | uuid | NULL | — | Seller's test identity for this store |
| `created_at` | timestamptz | NOT NULL | now() | UTC |
| `version` | bigint | NOT NULL | 0 | Optimistic lock |

### store_slug_history

| Attribute | Value |
|---|---|
| Owning module | `store` |
| Purpose | Every slug ever used; slugs never reassigned; 90-day redirect. |
| Tenant scope | TENANT |
| Primary key | (id) |
| Foreign keys | (store_id) → store(id) ON DELETE RESTRICT |
| Unique constraints | (slug) |
| Check constraints | — |
| Indexes (beyond keys) | (store_id) |
| Sensitivity | Public |
| Retention | Permanent (prevents reuse) |
| Lifecycle | Active → retired |
| Transactional considerations | Slug change inserts history and updates store in one transaction |
| Related requirements | FR-STORE-020, DR-035 |
| Release | P0 |

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | uuid | NOT NULL | — | — |
| `store_id` | uuid | NOT NULL | — | — |
| `slug` | varchar(32) | NOT NULL | — | — |
| `active_from` | timestamptz | NOT NULL | — | — |
| `retired_at` | timestamptz | NULL | — | — |
| `redirect_until` | timestamptz | NULL | — | retired_at + 90 days |

### store_lifecycle_event

| Attribute | Value |
|---|---|
| Owning module | `store` |
| Purpose | Append-only store lifecycle history incl. closure security evidence (RD-G10). |
| Tenant scope | TENANT |
| Primary key | (id) |
| Foreign keys | (store_id) → store(id) ON DELETE RESTRICT |
| Unique constraints | — |
| Check constraints | `to_status NOT IN ('CLOSING','CLOSED') OR actor_type <> 'SELLER' OR (reauthenticated_at IS NOT NULL AND confirmation_captured)` |
| Indexes (beyond keys) | (store_id, occurred_at) |
| Sensitivity | Audit |
| Retention | Audit retention (12 months proposed) or longer for closure history |
| Lifecycle | Append-only |
| Transactional considerations | Same transaction as the store change |
| Related requirements | FR-STORE-014, FR-STORE-019, RD-G10 |
| Release | P0 |

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | uuid | NOT NULL | — | — |
| `store_id` | uuid | NOT NULL | — | — |
| `from_status` | varchar(12) | NULL | — | — |
| `to_status` | varchar(12) | NOT NULL | — | — |
| `actor_type` | varchar(12) | NOT NULL | — | — |
| `actor_id` | uuid | NULL | — | — |
| `reason` | text | NULL | — | — |
| `reauthenticated_at` | timestamptz | NULL | — | Required for closure transitions |
| `confirmation_captured` | boolean | NOT NULL | false | — |
| `occurred_at` | timestamptz | NOT NULL | now() | — |

### store_policy_version

| Attribute | Value |
|---|---|
| Owning module | `store` |
| Purpose | Immutable versions of store return/refund policy and disclosures (RD-G03). |
| Tenant scope | TENANT |
| Primary key | (id) |
| Foreign keys | (store_id) → store(id) ON DELETE RESTRICT; (created_by) → seller_account(id) ON DELETE RESTRICT |
| Unique constraints | (store_id, version_number); (store_id, id) |
| Check constraints | `return_window_days >= 0`; `delivery_fee_refundable IN ('YES','NO','CONDITIONAL')` |
| Indexes (beyond keys) | — |
| Sensitivity | Public |
| Retention | Permanent while referenced by orders |
| Lifecycle | Insert-only; no UPDATE grant |
| Transactional considerations | — |
| Related requirements | FR-RET-009, FR-CHK-014, RD-G03 |
| Release | P0 |

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | uuid | NOT NULL | — | — |
| `store_id` | uuid | NOT NULL | — | — |
| `version_number` | integer | NOT NULL | — | — |
| `return_window_days` | integer | NOT NULL | — | — |
| `return_conditions` | jsonb | NOT NULL | — | Localized |
| `delivery_fee_refundable` | varchar(12) | NOT NULL | — | YES, NO, CONDITIONAL |
| `delivery_fee_refund_treatment` | jsonb | NOT NULL | — | Localized disclosure |
| `disclosures` | jsonb | NULL | — | Legal disclosures (OI-019) |
| `effective_from` | timestamptz | NOT NULL | — | — |
| `created_by` | uuid | NOT NULL | — | — |

### payment_method_config

| Attribute | Value |
|---|---|
| Owning module | `store` |
| Purpose | Current payment method configuration per store. |
| Tenant scope | TENANT |
| Primary key | (id) |
| Foreign keys | (store_id) → store(id) ON DELETE RESTRICT |
| Unique constraints | (store_id, method); (store_id, id) |
| Check constraints | `method IN ('KHQR','BANK_TRANSFER','CASH_ON_DELIVERY','CASH_ON_PICKUP')`; `status IN ('ACTIVE','PENDING_REVIEW','TEMPORARILY_DISABLED','DISABLED')` |
| Indexes (beyond keys) | — |
| Sensitivity | Sensitive payment-related |
| Retention | Life of store; history per OI-008 |
| Lifecycle | Changed with re-authentication (FR-PAY-005) |
| Transactional considerations | Change + history + review flag + session revocation + audit in one transaction |
| Related requirements | FR-PAY-001 to FR-PAY-005, FR-PAY-031, DR-018 |
| Release | P0 |

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | uuid | NOT NULL | — | — |
| `store_id` | uuid | NOT NULL | — | — |
| `method` | varchar(20) | NOT NULL | — | KHQR, BANK_TRANSFER, CASH_ON_DELIVERY, CASH_ON_PICKUP |
| `enabled` | boolean | NOT NULL | false | — |
| `status` | varchar(24) | NOT NULL | 'DISABLED' | ACTIVE, PENDING_REVIEW, TEMPORARILY_DISABLED, DISABLED |
| `account_name` | varchar(128) | NULL | — | — |
| `bank_name` | varchar(128) | NULL | — | — |
| `account_number_ciphertext` | bytea | NULL | — | Envelope-encrypted |
| `account_number_last4` | varchar(4) | NULL | — | — |
| `khqr_object_id` | uuid | NULL | — | Private object |
| `version` | bigint | NOT NULL | 0 | Optimistic lock |
| `updated_at` | timestamptz | NOT NULL | now() | — |

### payment_method_config_history

| Attribute | Value |
|---|---|
| Owning module | `store` |
| Purpose | Append-only payment configuration change history. |
| Tenant scope | TENANT |
| Primary key | (id) |
| Foreign keys | (store_id, config_id) → payment_method_config(store_id, id) ON DELETE RESTRICT |
| Unique constraints | (store_id, id) |
| Check constraints | — |
| Indexes (beyond keys) | (store_id, occurred_at) |
| Sensitivity | Sensitive payment-related |
| Retention | Pending OI-008 |
| Lifecycle | Append-only |
| Transactional considerations | Same transaction as the change |
| Related requirements | FR-PAY-005, DR-018 |
| Release | P0 |

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | uuid | NOT NULL | — | — |
| `store_id` | uuid | NOT NULL | — | — |
| `config_id` | uuid | NOT NULL | — | — |
| `change_type` | varchar(16) | NOT NULL | — | — |
| `values_ciphertext` | bytea | NOT NULL | — | Encrypted snapshot of the new values |
| `changed_by` | uuid | NOT NULL | — | — |
| `reauthenticated_at` | timestamptz | NOT NULL | — | — |
| `flagged` | boolean | NOT NULL | false | — |
| `occurred_at` | timestamptz | NOT NULL | now() | — |

### payment_config_review

| Attribute | Value |
|---|---|
| Owning module | `store` |
| Purpose | Administrator review of flagged payment configuration changes (RD-F02). |
| Tenant scope | TENANT |
| Primary key | (id) |
| Foreign keys | (store_id, history_id) → payment_method_config_history(store_id, id) ON DELETE RESTRICT; (decided_by) → administrator(id) ON DELETE RESTRICT |
| Unique constraints | — |
| Check constraints | `status IN ('FLAGGED','VERIFIED','KEPT_DISABLED','REVERTED')` |
| Indexes (beyond keys) | (status) WHERE status='FLAGGED' |
| Sensitivity | Sensitive payment-related |
| Retention | Pending OI-008 |
| Lifecycle | FLAGGED → decided |
| Transactional considerations | Decision updates config status in the same transaction |
| Related requirements | FR-PAY-031, IR-PAY-005 |
| Release | P0 |

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | uuid | NOT NULL | — | — |
| `store_id` | uuid | NOT NULL | — | — |
| `history_id` | uuid | NOT NULL | — | — |
| `status` | varchar(16) | NOT NULL | 'FLAGGED' | — |
| `flag_reasons` | text[] | NOT NULL | — | Rules pending OI-036 |
| `decided_by` | uuid | NULL | — | — |
| `decision_reason` | text | NULL | — | — |
| `decided_at` | timestamptz | NULL | — | — |
| `created_at` | timestamptz | NOT NULL | now() | UTC |

### fulfillment_config

| Attribute | Value |
|---|---|
| Owning module | `store` |
| Purpose | Delivery and pickup settings incl. optional pickup collection period (RD-G01). |
| Tenant scope | TENANT |
| Primary key | (store_id) |
| Foreign keys | (store_id) → store(id) ON DELETE RESTRICT |
| Unique constraints | — |
| Check constraints | `collection_period_hours IS NULL OR collection_period_hours > 0`; `NOT pickup_enabled OR pickup_location IS NOT NULL` |
| Indexes (beyond keys) | — |
| Sensitivity | Public |
| Retention | Life of store |
| Lifecycle | Editable; changes never alter existing order deadlines |
| Transactional considerations | — |
| Related requirements | FR-FUL-001 to FR-FUL-005, FR-FUL-019, DR-021 |
| Release | P0 |

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `store_id` | uuid | NOT NULL | — | Primary key and tenant key |
| `delivery_enabled` | boolean | NOT NULL | false | — |
| `pickup_enabled` | boolean | NOT NULL | false | — |
| `pickup_location` | text | NULL | — | — |
| `pickup_instructions` | jsonb | NULL | — | — |
| `collection_period_hours` | integer | NULL | — | Disclosed collection period; null = none (no bounds approved, OI-050) |
| `estimated_delivery` | jsonb | NULL | — | — |
| `version` | bigint | NOT NULL | 0 | Optimistic lock |

### delivery_zone

| Attribute | Value |
|---|---|
| Owning module | `store` |
| Purpose | Delivery zones and fees in the store currency. |
| Tenant scope | TENANT |
| Primary key | (id) |
| Foreign keys | (store_id) → store(id) ON DELETE RESTRICT |
| Unique constraints | (store_id, id) |
| Check constraints | `fee_amount >= 0`; `currency <> 'KHR' OR fee_amount = trunc(fee_amount)` |
| Indexes (beyond keys) | (store_id, active) |
| Sensitivity | Public |
| Retention | Life of store (orders keep snapshots) |
| Lifecycle | Editable |
| Transactional considerations | — |
| Related requirements | FR-FUL-002, FR-CHK-006 |
| Release | P0 |

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | uuid | NOT NULL | — | UUIDv7 generated by the application |
| `store_id` | uuid | NOT NULL | — | Tenant key; part of every tenant FK |
| `name` | jsonb | NOT NULL | — | Localized |
| `fee_amount` | numeric(14,2) | NOT NULL | — | — |
| `currency` | char(3) | NOT NULL | — | — |
| `active` | boolean | NOT NULL | true | — |
| `position` | integer | NOT NULL | 0 | — |
| `version` | bigint | NOT NULL | 0 | Optimistic lock |

### limit_override

| Attribute | Value |
|---|---|
| Owning module | `store` |
| Purpose | Audited administrator limit exceptions (RD-E02, RD-G07). |
| Tenant scope | GLOBAL |
| Primary key | (id) |
| Foreign keys | (seller_id) → seller_account(id) ON DELETE RESTRICT; (store_id) → store(id) ON DELETE RESTRICT; (granted_by) → administrator(id) ON DELETE RESTRICT |
| Unique constraints | — |
| Check constraints | `value > 0`; `limit_key IN ('STORES_PER_SELLER','PRODUCTS_PER_STORE','VARIANTS_PER_PRODUCT','IMAGES_PER_PRODUCT')` |
| Indexes (beyond keys) | (seller_id, limit_key) WHERE revoked_at IS NULL |
| Sensitivity | Operational |
| Retention | Audit retention |
| Lifecycle | Granted → revoked |
| Transactional considerations | — |
| Related requirements | FR-ADMIN-017, RD-G07 |
| Release | P0 |

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | uuid | NOT NULL | — | — |
| `seller_id` | uuid | NOT NULL | — | — |
| `store_id` | uuid | NULL | — | For per-store limits |
| `limit_key` | varchar(32) | NOT NULL | — | — |
| `value` | integer | NOT NULL | — | — |
| `reason` | text | NOT NULL | — | — |
| `granted_by` | uuid | NOT NULL | — | — |
| `revoked_at` | timestamptz | NULL | — | — |
| `created_at` | timestamptz | NOT NULL | now() | UTC |

### ownership_transfer

| Attribute | Value |
|---|---|
| Owning module | `store` |
| Purpose | Store ownership transfer workflow (P1). |
| Tenant scope | TENANT |
| Primary key | (id) |
| Foreign keys | (store_id) → store(id) ON DELETE RESTRICT; (from_seller_id) → seller_account(id) ON DELETE RESTRICT; (to_seller_id) → seller_account(id) ON DELETE RESTRICT |
| Unique constraints | — |
| Check constraints | `from_seller_id <> to_seller_id` |
| Indexes (beyond keys) | (store_id) WHERE status IN ('REQUESTED','ACCEPTED') |
| Sensitivity | Private business |
| Retention | Audit retention |
| Lifecycle | Requested → accepted → approved → completed |
| Transactional considerations | Completion revokes access, clears payment config and bot linkage in one transaction |
| Related requirements | FR-STORE-015, FR-STORE-016, FR-ADMIN-014 |
| Release | P1 |

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | uuid | NOT NULL | — | UUIDv7 generated by the application |
| `store_id` | uuid | NOT NULL | — | Tenant key; part of every tenant FK |
| `from_seller_id` | uuid | NOT NULL | — | — |
| `to_seller_id` | uuid | NOT NULL | — | — |
| `status` | varchar(12) | NOT NULL | — | — |
| `decided_by` | uuid | NULL | — | — |
| `decision_reason` | text | NULL | — | — |
| `completed_at` | timestamptz | NULL | — | — |
| `created_at` | timestamptz | NOT NULL | now() | UTC |
| `version` | bigint | NOT NULL | 0 | Optimistic lock |

## Module `catalog` (8 tables)

### category

| Attribute | Value |
|---|---|
| Owning module | `catalog` |
| Purpose | Store categories and subcategories. |
| Tenant scope | TENANT |
| Primary key | (id) |
| Foreign keys | (store_id) → store(id) ON DELETE RESTRICT; (store_id, parent_id) → category(store_id, id) ON DELETE RESTRICT |
| Unique constraints | (store_id, id) |
| Check constraints | `parent_id IS NULL OR parent_id <> id` |
| Indexes (beyond keys) | (store_id, parent_id, position) |
| Sensitivity | Public |
| Retention | Life of store |
| Lifecycle | Editable; delete only when empty |
| Transactional considerations | — |
| Related requirements | FR-CAT-001, DR-007 |
| Release | P0 |

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | uuid | NOT NULL | — | UUIDv7 generated by the application |
| `store_id` | uuid | NOT NULL | — | Tenant key; part of every tenant FK |
| `parent_id` | uuid | NULL | — | — |
| `name` | jsonb | NOT NULL | — | Localized |
| `position` | integer | NOT NULL | 0 | — |
| `version` | bigint | NOT NULL | 0 | Optimistic lock |

### attribute_template

| Attribute | Value |
|---|---|
| Owning module | `catalog` |
| Purpose | Platform attribute templates (RD-C01). |
| Tenant scope | GLOBAL |
| Primary key | (id) |
| Foreign keys | — |
| Unique constraints | (code) |
| Check constraints | — |
| Indexes (beyond keys) | — |
| Sensitivity | Public |
| Retention | Permanent |
| Lifecycle | Administrator-maintained |
| Transactional considerations | — |
| Related requirements | FR-CAT-005, DR-009 |
| Release | P0 |

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | uuid | NOT NULL | — | — |
| `code` | varchar(32) | NOT NULL | — | — |
| `name` | jsonb | NOT NULL | — | — |
| `values` | jsonb | NOT NULL | — | — |

### product

| Attribute | Value |
|---|---|
| Owning module | `catalog` |
| Purpose | Product (simple products have one default variant). |
| Tenant scope | TENANT |
| Primary key | (id) |
| Foreign keys | (store_id) → store(id) ON DELETE RESTRICT; (store_id, category_id) → category(store_id, id) ON DELETE RESTRICT |
| Unique constraints | (store_id, id) |
| Check constraints | `status IN ('DRAFT','ACTIVE','HIDDEN','ARCHIVED')`; `base_price >= 0`; `currency <> 'KHR' OR base_price = trunc(base_price)`; `discount_type IS NULL OR discount_type IN ('PERCENTAGE','FIXED_AMOUNT')`; `NOT moderation_hidden OR status IN ('HIDDEN','ARCHIVED')` |
| Indexes (beyond keys) | (store_id, status); (store_id) WHERE counts_toward_quota; GIN full-text on name (simple config; Khmer tokenization limits noted); trigram GIN on name text (pg_trgm) for search |
| Sensitivity | Public (Active); private business (Draft, cost) |
| Retention | Never deleted once ordered |
| Lifecycle | SM-03 |
| Transactional considerations | Quota check under store row lock |
| Related requirements | FR-CAT-002 to FR-CAT-019, FR-PRICE-001 to FR-PRICE-009, DR-008 |
| Release | P0 |

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | uuid | NOT NULL | — | UUIDv7 generated by the application |
| `store_id` | uuid | NOT NULL | — | Tenant key; part of every tenant FK |
| `category_id` | uuid | NULL | — | — |
| `status` | varchar(10) | NOT NULL | 'DRAFT' | SM-03 |
| `moderation_hidden` | boolean | NOT NULL | false | Only administrators clear it |
| `name` | jsonb | NOT NULL | — | Localized |
| `description` | jsonb | NULL | — | — |
| `currency` | char(3) | NOT NULL | — | Store primary currency at creation |
| `base_price` | numeric(14,2) | NOT NULL | — | — |
| `cost_price` | numeric(14,2) | NULL | — | Private (P1) |
| `discount_type` | varchar(12) | NULL | — | P1 |
| `discount_value` | numeric(14,2) | NULL | — | — |
| `discount_active` | boolean | NOT NULL | false | — |
| `attributes` | jsonb | NULL | — | — |
| `ever_ordered` | boolean | NOT NULL | false | Set at first checkout; blocks deletion |
| `counts_toward_quota` | boolean | NOT NULL | — | GENERATED ALWAYS AS (status <> 'ARCHIVED') STORED |
| `archived_at` | timestamptz | NULL | — | — |
| `created_at` | timestamptz | NOT NULL | now() | UTC |
| `version` | bigint | NOT NULL | 0 | Optimistic lock |

### product_variant

| Attribute | Value |
|---|---|
| Owning module | `catalog` |
| Purpose | Variant = SKU (unit of inventory and sale). |
| Tenant scope | TENANT |
| Primary key | (id) |
| Foreign keys | (store_id, product_id) → product(store_id, id) ON DELETE RESTRICT |
| Unique constraints | (store_id, id); (store_id, sku_code) |
| Check constraints | `price IS NULL OR price >= 0` |
| Indexes (beyond keys) | (store_id, product_id) |
| Sensitivity | Public; cost private |
| Retention | Never deleted once ordered |
| Lifecycle | Follows product |
| Transactional considerations | Variant limit checked under product row lock |
| Related requirements | FR-CAT-003, FR-CAT-006, FR-CAT-008, FR-CAT-009, FR-PRICE-002, DR-010 |
| Release | P0 |

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | uuid | NOT NULL | — | UUIDv7 generated by the application |
| `store_id` | uuid | NOT NULL | — | Tenant key; part of every tenant FK |
| `product_id` | uuid | NOT NULL | — | — |
| `sku_code` | varchar(64) | NOT NULL | — | Generated or custom (FR-CAT-008, FR-CAT-009) |
| `attribute_values` | jsonb | NULL | — | — |
| `price` | numeric(14,2) | NULL | — | Overrides base price |
| `cost_price` | numeric(14,2) | NULL | — | — |
| `active` | boolean | NOT NULL | true | — |
| `position` | integer | NOT NULL | 0 | — |
| `created_at` | timestamptz | NOT NULL | now() | UTC |
| `version` | bigint | NOT NULL | 0 | Optimistic lock |

### product_media

| Attribute | Value |
|---|---|
| Owning module | `catalog` |
| Purpose | Product images (original private, display and thumbnail public). |
| Tenant scope | TENANT |
| Primary key | (id) |
| Foreign keys | (store_id, product_id) → product(store_id, id) ON DELETE CASCADE |
| Unique constraints | (store_id, id) |
| Check constraints | `status IN ('PROCESSING','READY','FAILED')` |
| Indexes (beyond keys) | (store_id, product_id, position) |
| Sensitivity | Public (display) |
| Retention | Life of product; objects of deleted media purged after 30 days (proposed) |
| Lifecycle | Processing → ready/failed |
| Transactional considerations | Image limit checked under product row lock |
| Related requirements | FR-CAT-010 to FR-CAT-012, DR-011, RD-C09 |
| Release | P0 |

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | uuid | NOT NULL | — | UUIDv7 generated by the application |
| `store_id` | uuid | NOT NULL | — | Tenant key; part of every tenant FK |
| `product_id` | uuid | NOT NULL | — | — |
| `original_object_id` | uuid | NOT NULL | — | Private bucket |
| `display_object_id` | uuid | NULL | — | Public, re-encoded ≤ 1600 px |
| `thumbnail_object_id` | uuid | NULL | — | — |
| `width` | integer | NULL | — | — |
| `height` | integer | NULL | — | — |
| `position` | integer | NOT NULL | 0 | — |
| `status` | varchar(12) | NOT NULL | 'PROCESSING' | PROCESSING, READY, FAILED |
| `created_at` | timestamptz | NOT NULL | now() | UTC |

### product_media_variant

| Attribute | Value |
|---|---|
| Owning module | `catalog` |
| Purpose | Variant-specific image links. |
| Tenant scope | TENANT |
| Primary key | (store_id, media_id, variant_id) |
| Foreign keys | (store_id, media_id) → product_media(store_id, id) ON DELETE CASCADE; (store_id, variant_id) → product_variant(store_id, id) ON DELETE CASCADE |
| Unique constraints | — |
| Check constraints | — |
| Indexes (beyond keys) | — |
| Sensitivity | Public |
| Retention | With media |
| Lifecycle | — |
| Transactional considerations | — |
| Related requirements | FR-CAT-011 |
| Release | P0 |

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `store_id` | uuid | NOT NULL | — | — |
| `media_id` | uuid | NOT NULL | — | — |
| `variant_id` | uuid | NOT NULL | — | — |

### catalog_import

| Attribute | Value |
|---|---|
| Owning module | `catalog` |
| Purpose | CSV/Excel import jobs: validate, preview, apply atomically (P1). |
| Tenant scope | TENANT |
| Primary key | (id) |
| Foreign keys | (store_id) → store(id) ON DELETE RESTRICT |
| Unique constraints | (store_id, id) |
| Check constraints | `format IN ('CSV','XLSX')`; `status IN ('VALIDATING','VALID','INVALID','APPLYING','APPLIED','FAILED')` |
| Indexes (beyond keys) | (store_id, created_at) |
| Sensitivity | Private business |
| Retention | Files purged after 30 days (proposed) |
| Lifecycle | Validating → valid/invalid → applied/failed |
| Transactional considerations | Apply in one transaction (all-or-nothing) |
| Related requirements | FR-DATA-001 to FR-DATA-006, FR-DATA-014, FR-DATA-015 |
| Release | P1 |

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | uuid | NOT NULL | — | UUIDv7 generated by the application |
| `store_id` | uuid | NOT NULL | — | Tenant key; part of every tenant FK |
| `format` | varchar(4) | NOT NULL | — | — |
| `file_object_id` | uuid | NOT NULL | — | Private |
| `status` | varchar(12) | NOT NULL | — | — |
| `row_count` | integer | NULL | — | — |
| `error_count` | integer | NULL | — | — |
| `preview` | jsonb | NULL | — | — |
| `error_report_object_id` | uuid | NULL | — | — |
| `requested_by` | uuid | NOT NULL | — | — |
| `applied_at` | timestamptz | NULL | — | — |
| `created_at` | timestamptz | NOT NULL | now() | UTC |
| `version` | bigint | NOT NULL | 0 | Optimistic lock |

### catalog_import_error

| Attribute | Value |
|---|---|
| Owning module | `catalog` |
| Purpose | Row-level validation errors. |
| Tenant scope | TENANT |
| Primary key | (id) |
| Foreign keys | (store_id, import_id) → catalog_import(store_id, id) ON DELETE CASCADE |
| Unique constraints | — |
| Check constraints | — |
| Indexes (beyond keys) | (import_id, row_number) |
| Sensitivity | Private business |
| Retention | With import |
| Lifecycle | — |
| Transactional considerations | — |
| Related requirements | FR-DATA-004 |
| Release | P1 |

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | uuid | NOT NULL | — | UUIDv7 generated by the application |
| `store_id` | uuid | NOT NULL | — | Tenant key; part of every tenant FK |
| `import_id` | uuid | NOT NULL | — | — |
| `row_number` | integer | NOT NULL | — | — |
| `field` | varchar(64) | NULL | — | — |
| `code` | varchar(48) | NOT NULL | — | — |
| `message` | text | NOT NULL | — | Sanitized |

## Module `inventory` (4 tables)

### inventory_balance

| Attribute | Value |
|---|---|
| Owning module | `inventory` |
| Purpose | On-hand and reserved per SKU; available is derived (INV-004). |
| Tenant scope | TENANT |
| Primary key | (store_id, variant_id) |
| Foreign keys | (store_id, variant_id) → product_variant(store_id, id) ON DELETE RESTRICT |
| Unique constraints | — |
| Check constraints | `on_hand >= 0`; `reserved >= 0`; `reserved <= on_hand` |
| Indexes (beyond keys) | (store_id, (on_hand - reserved)) |
| Sensitivity | Private business |
| Retention | Life of SKU |
| Lifecycle | Changed only with a movement |
| Transactional considerations | Conditional UPDATE; row lock order by variant_id |
| Related requirements | FR-INV-001, FR-INV-002, FR-INV-004, DR-012, INV-001 to INV-004 |
| Release | P0 |

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `store_id` | uuid | NOT NULL | — | — |
| `variant_id` | uuid | NOT NULL | — | — |
| `on_hand` | integer | NOT NULL | 0 | — |
| `reserved` | integer | NOT NULL | 0 | — |
| `low_stock_threshold` | integer | NULL | — | Null = store default (P1) |
| `version` | bigint | NOT NULL | 0 | Optimistic lock |
| `updated_at` | timestamptz | NOT NULL | now() | — |

### inventory_reservation

| Attribute | Value |
|---|---|
| Owning module | `inventory` |
| Purpose | Reservation per order line (SM-07); ends exactly once. |
| Tenant scope | TENANT |
| Primary key | (id) |
| Foreign keys | (store_id, order_id, order_mode) → customer_order(store_id, id, mode) ON DELETE RESTRICT; (store_id, order_line_id) → order_line(store_id, id) ON DELETE RESTRICT; (store_id, variant_id) → product_variant(store_id, id) ON DELETE RESTRICT |
| Unique constraints | (order_line_id) |
| Check constraints | `quantity > 0`; `status IN ('ACTIVE','RECONCILIATION_HOLD','RELEASED','CONSUMED')`; `(status IN ('RELEASED','CONSUMED')) = (ended_at IS NOT NULL)` |
| Indexes (beyond keys) | (store_id, variant_id) WHERE status IN ('ACTIVE','RECONCILIATION_HOLD') AND order_mode='LIVE'; (order_id) |
| Sensitivity | Private business |
| Retention | With order |
| Lifecycle | SM-07 |
| Transactional considerations | End transitions conditional on current status; TEST reservations never touch balances |
| Related requirements | FR-INV-003 to FR-INV-008, DR-013 |
| Release | P0 |

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | uuid | NOT NULL | — | UUIDv7 generated by the application |
| `store_id` | uuid | NOT NULL | — | Tenant key; part of every tenant FK |
| `order_id` | uuid | NOT NULL | — | — |
| `order_mode` | varchar(4) | NOT NULL | — | Must equal the order mode |
| `order_line_id` | uuid | NOT NULL | — | — |
| `variant_id` | uuid | NOT NULL | — | — |
| `quantity` | integer | NOT NULL | — | — |
| `status` | varchar(20) | NOT NULL | 'ACTIVE' | ACTIVE, RECONCILIATION_HOLD, RELEASED, CONSUMED |
| `ended_at` | timestamptz | NULL | — | — |
| `end_reason` | varchar(32) | NULL | — | — |
| `created_at` | timestamptz | NOT NULL | now() | UTC |

### inventory_movement

| Attribute | Value |
|---|---|
| Owning module | `inventory` |
| Purpose | Append-only stock ledger; balances equal the sum of movements (INV-008). |
| Tenant scope | TENANT |
| Primary key | (id) |
| Foreign keys | (store_id, variant_id) → product_variant(store_id, id) ON DELETE RESTRICT; (store_id, order_id, order_mode) → customer_order(store_id, id, mode) ON DELETE RESTRICT |
| Unique constraints | (reservation_id, type) |
| Check constraints | `(order_id IS NULL) = (order_mode IS NULL)`; `order_mode IS NULL OR order_mode = 'LIVE'`; `on_hand_after >= 0 AND reserved_after >= 0 AND reserved_after <= on_hand_after` |
| Indexes (beyond keys) | (store_id, variant_id, occurred_at); (store_id, occurred_at) |
| Sensitivity | Private business; audit |
| Retention | Order/financial retention (OI-008) |
| Lifecycle | Insert-only (no UPDATE/DELETE grant) |
| Transactional considerations | Same transaction as the balance change |
| Related requirements | FR-INV-009, FR-INV-018, FR-INV-022, DR-014 |
| Release | P0 |

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | uuid | NOT NULL | — | UUIDv7 generated by the application |
| `store_id` | uuid | NOT NULL | — | Tenant key; part of every tenant FK |
| `variant_id` | uuid | NOT NULL | — | — |
| `type` | varchar(28) | NOT NULL | — | Movement type (Business Policies §7.1) |
| `on_hand_delta` | integer | NOT NULL | — | — |
| `reserved_delta` | integer | NOT NULL | — | — |
| `on_hand_after` | integer | NOT NULL | — | — |
| `reserved_after` | integer | NOT NULL | — | — |
| `order_id` | uuid | NULL | — | — |
| `order_mode` | varchar(4) | NULL | — | CHECK = 'LIVE' when order_id is set |
| `reservation_id` | uuid | NULL | — | — |
| `return_request_id` | uuid | NULL | — | — |
| `actor_type` | varchar(12) | NOT NULL | — | — |
| `actor_id` | uuid | NULL | — | — |
| `reason` | text | NULL | — | — |
| `occurred_at` | timestamptz | NOT NULL | now() | — |

### inventory_integrity_result

| Attribute | Value |
|---|---|
| Owning module | `inventory` |
| Purpose | Daily balance-versus-ledger check results (FR-INV-022). |
| Tenant scope | TENANT |
| Primary key | (id) |
| Foreign keys | (store_id) → store(id) ON DELETE RESTRICT |
| Unique constraints | — |
| Check constraints | — |
| Indexes (beyond keys) | (run_id) |
| Sensitivity | Operational |
| Retention | 90 days (proposed) |
| Lifecycle | Insert-only; only mismatches stored |
| Transactional considerations | Read-only snapshot check |
| Related requirements | FR-INV-022, NFR-REL-003 |
| Release | P0 |

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | uuid | NOT NULL | — | UUIDv7 generated by the application |
| `store_id` | uuid | NOT NULL | — | Tenant key; part of every tenant FK |
| `run_id` | uuid | NOT NULL | — | — |
| `variant_id` | uuid | NOT NULL | — | — |
| `expected_on_hand` | integer | NOT NULL | — | — |
| `actual_on_hand` | integer | NOT NULL | — | — |
| `expected_reserved` | integer | NOT NULL | — | — |
| `actual_reserved` | integer | NOT NULL | — | — |
| `checked_at` | timestamptz | NOT NULL | now() | — |

## Module `cart` (2 tables)

### cart

| Attribute | Value |
|---|---|
| Owning module | `cart` |
| Purpose | One persistent cart per customer per store (FR-CART-001). |
| Tenant scope | TENANT |
| Primary key | (id) |
| Foreign keys | (store_id) → store(id) ON DELETE CASCADE; (customer_id) → customer_identity(id) ON DELETE CASCADE |
| Unique constraints | (store_id, customer_id); (store_id, id) |
| Check constraints | — |
| Indexes (beyond keys) | (expires_at) |
| Sensitivity | PII (linked) |
| Retention | 90 days inactivity (provisional, RD-E07) |
| Lifecycle | Created on first add; purged when expired |
| Transactional considerations | — |
| Related requirements | FR-CART-001, FR-CART-002, DR-015 |
| Release | P0 |

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | uuid | NOT NULL | — | UUIDv7 generated by the application |
| `store_id` | uuid | NOT NULL | — | Tenant key; part of every tenant FK |
| `customer_id` | uuid | NOT NULL | — | — |
| `updated_at` | timestamptz | NOT NULL | now() | — |
| `expires_at` | timestamptz | NOT NULL | — | updated_at + 90 days (RD-E07 proposal) |

### cart_item

| Attribute | Value |
|---|---|
| Owning module | `cart` |
| Purpose | Cart lines (no reservation, FR-CART-006). |
| Tenant scope | TENANT |
| Primary key | (cart_id, variant_id) |
| Foreign keys | (store_id, cart_id) → cart(store_id, id) ON DELETE CASCADE; (store_id, variant_id) → product_variant(store_id, id) ON DELETE CASCADE |
| Unique constraints | — |
| Check constraints | `quantity BETWEEN 1 AND 999` |
| Indexes (beyond keys) | (store_id, variant_id) — added in PROMPT-015 for the cascade from product variants |
| Sensitivity | PII (linked) |
| Retention | With cart |
| Lifecycle | — |
| Transactional considerations | — |
| Related requirements | FR-CART-003 to FR-CART-005, FR-CART-011 |
| Release | P0 |

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `store_id` | uuid | NOT NULL | — | — |
| `cart_id` | uuid | NOT NULL | — | — |
| `variant_id` | uuid | NOT NULL | — | — |
| `quantity` | integer | NOT NULL | — | — |
| `seen_unit_price` | numeric(14,2) | NOT NULL | — | **Added in PROMPT-015** (`CHECK ≥ 0`): unit price last shown to the customer, so a later price change can be flagged (FR-CART-008). Never used as the order price. |
| `added_at` | timestamptz | NOT NULL | now() | — |

## Module `ordering` (5 tables)

### store_customer

| Attribute | Value |
|---|---|
| Owning module | `ordering` |
| Purpose | Store-isolated customer record (RD-E06); never shared across stores. |
| Tenant scope | TENANT |
| Primary key | (id) |
| Foreign keys | (store_id) → store(id) ON DELETE RESTRICT; (customer_id) → customer_identity(id) ON DELETE RESTRICT |
| Unique constraints | (store_id, customer_id); (store_id, id) |
| Check constraints | — |
| Indexes (beyond keys) | — |
| Sensitivity | PII |
| Retention | OI-008 |
| Lifecycle | Created at first live order |
| Transactional considerations | Upsert in checkout transaction |
| Related requirements | FR-CUST-001 to FR-CUST-004, DR-003 |
| Release | P0 |

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | uuid | NOT NULL | — | UUIDv7 generated by the application |
| `store_id` | uuid | NOT NULL | — | Tenant key; part of every tenant FK |
| `customer_id` | uuid | NOT NULL | — | — |
| `first_order_at` | timestamptz | NOT NULL | — | — |
| `last_order_at` | timestamptz | NOT NULL | — | — |
| `live_order_count` | integer | NOT NULL | 0 | — |

### checkout_quote

| Attribute | Value |
|---|---|
| Owning module | `ordering` |
| Purpose | Short-lived priced quote shown before submission. |
| Tenant scope | TENANT |
| Primary key | (id) |
| Foreign keys | (store_id, policy_version_id) → store_policy_version(store_id, id) ON DELETE RESTRICT |
| Unique constraints | (store_id, id) |
| Check constraints | — |
| Indexes (beyond keys) | (expires_at) |
| Sensitivity | PII (linked) |
| Retention | Purged 1 day after expiry |
| Lifecycle | Insert-only |
| Transactional considerations | — |
| Related requirements | FR-CHK-008, FR-CHK-009 |
| Release | P0 |

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | uuid | NOT NULL | — | UUIDv7 generated by the application |
| `store_id` | uuid | NOT NULL | — | Tenant key; part of every tenant FK |
| `customer_id` | uuid | NOT NULL | — | — |
| `request` | jsonb | NOT NULL | — | Normalized checkout request |
| `lines` | jsonb | NOT NULL | — | Priced lines |
| `order_total` | numeric(14,2) | NOT NULL | — | — |
| `currency` | char(3) | NOT NULL | — | — |
| `policy_version_id` | uuid | NOT NULL | — | — |
| `expires_at` | timestamptz | NOT NULL | — | created_at + 15 min (proposed) |
| `created_at` | timestamptz | NOT NULL | now() | UTC |

### customer_order

| Attribute | Value |
|---|---|
| Owning module | `ordering` |
| Purpose | Order aggregate root holding the three state dimensions, immutable snapshots, deadlines and mode. |
| Tenant scope | TENANT |
| Primary key | (id) |
| Foreign keys | (store_id) → store(id) ON DELETE RESTRICT; (customer_id) → customer_identity(id) ON DELETE RESTRICT; (store_id, store_customer_id) → store_customer(store_id, id) ON DELETE RESTRICT; (store_id, policy_version_id) → store_policy_version(store_id, id) ON DELETE RESTRICT |
| Unique constraints | (store_id, reference); (store_id, id); (store_id, id, mode) |
| Check constraints | `mode IN ('LIVE','TEST')`; `(mode='TEST') = (payment_method='SIMULATED')`; `mode='LIVE' OR store_customer_id IS NULL`; `status IN ('PENDING_CONFIRMATION','CONFIRMED','COMPLETED','REJECTED','EXPIRED','CANCELLED')`; `fulfillment_method IN ('DELIVERY','PICKUP')`; `payment_method IN ('KHQR','BANK_TRANSFER','CASH_ON_DELIVERY','CASH_ON_PICKUP','SIMULATED')`; `order_total = merchandise_total - discount_total + delivery_fee`; `order_total >= 0`; `received_total >= 0 AND refunded_total >= 0 AND refunded_total <= received_total`; `currency <> 'KHR' OR (order_total = trunc(order_total) AND delivery_fee = trunc(delivery_fee))`; `fulfillment_status NOT IN ('DISPATCHED','OUT_FOR_DELIVERY','DELIVERED','COLLECTED') OR payment_status IN ('VERIFIED','CASH_DUE','CASH_COLLECTED','REFUND_PENDING','PARTIALLY_REFUNDED','REFUNDED') OR mode='TEST'`; `status <> 'COMPLETED' OR (fulfillment_status IN ('DELIVERED','COLLECTED') AND payment_status NOT IN ('CASH_DUE','AWAITING_PAYMENT','PENDING_VERIFICATION','VERIFICATION_FAILED','MISMATCH_RECONCILIATION','RECONCILIATION_REQUIRED','RECONCILIATION_ESCALATED','UNPAID'))`; `collection_deadline IS NULL OR ready_for_pickup_at IS NOT NULL`; `discarded_at IS NULL OR mode = 'TEST'` |
| Indexes (beyond keys) | (store_id, status, created_at DESC); (store_id, mode, created_at DESC); (store_id, customer_id, created_at DESC); (confirmation_deadline) WHERE status='PENDING_CONFIRMATION'; (payment_deadline) WHERE payment_status IN ('AWAITING_PAYMENT','PENDING_VERIFICATION','VERIFICATION_FAILED'); (reconciliation_deadline) WHERE payment_status IN ('RECONCILIATION_REQUIRED','MISMATCH_RECONCILIATION'); (store_id, completed_at) WHERE mode='LIVE' AND status='COMPLETED' |
| Sensitivity | PII; private business; sensitive payment-related |
| Retention | Order/financial records: legally required period (OI-008) |
| Lifecycle | SM-04/05/06 with compatibility matrix |
| Transactional considerations | Every state change takes SELECT … FOR UPDATE on this row first |
| Related requirements | FR-ORDER-001 to FR-ORDER-019, FR-CHK-011, DR-016, DR-031, DR-032 |
| Release | P0 |

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | uuid | NOT NULL | — | UUIDv7 generated by the application |
| `store_id` | uuid | NOT NULL | — | Tenant key; part of every tenant FK |
| `reference` | varchar(14) | NOT NULL | — | Public reference, random; not an authorization token |
| `mode` | varchar(4) | NOT NULL | 'LIVE' | LIVE or TEST; immutable (no column UPDATE grant) |
| `customer_id` | uuid | NOT NULL | — | — |
| `store_customer_id` | uuid | NULL | — | Null for TEST |
| `status` | varchar(24) | NOT NULL | 'PENDING_CONFIRMATION' | SM-04 |
| `payment_status` | varchar(28) | NOT NULL | 'UNPAID' | SM-05 |
| `fulfillment_status` | varchar(20) | NOT NULL | 'NOT_STARTED' | SM-06 |
| `open_cancellation_request_id` | uuid | NULL | — | Set while SM-08 Submitted (RD-G02 guard) |
| `fulfillment_method` | varchar(8) | NOT NULL | — | — |
| `payment_method` | varchar(20) | NOT NULL | — | — |
| `currency` | char(3) | NOT NULL | — | — |
| `merchandise_total` | numeric(14,2) | NOT NULL | — | — |
| `discount_total` | numeric(14,2) | NOT NULL | 0 | — |
| `delivery_fee` | numeric(14,2) | NOT NULL | 0 | — |
| `order_total` | numeric(14,2) | NOT NULL | — | — |
| `received_total` | numeric(14,2) | NOT NULL | 0 | Verified or cash-collected amount |
| `refunded_total` | numeric(14,2) | NOT NULL | 0 | — |
| `contact_phone` | varchar(16) | NOT NULL | — | PII |
| `delivery_address` | text | NULL | — | PII |
| `map_pin` | point | NULL | — | PII; optional (OI-040) |
| `delivery_instructions` | text | NULL | — | — |
| `delivery_zone_snapshot` | jsonb | NULL | — | Zone name and fee at submission |
| `policy_version_id` | uuid | NOT NULL | — | Policy snapshot reference (RD-G03) |
| `confirmation_deadline` | timestamptz | NOT NULL | — | — |
| `payment_deadline` | timestamptz | NULL | — | Set at confirmation (online) |
| `reconciliation_deadline` | timestamptz | NULL | — | payment_deadline + 24 h |
| `ready_for_pickup_at` | timestamptz | NULL | — | — |
| `collection_deadline` | timestamptz | NULL | — | Written once at ready (RD-G01) |
| `discarded_at` | timestamptz | NULL | — | TEST orders hidden by the seller (TD-024) |
| `confirmed_at` | timestamptz | NULL | — | — |
| `completed_at` | timestamptz | NULL | — | — |
| `ended_at` | timestamptz | NULL | — | — |
| `end_reason` | varchar(32) | NULL | — | — |
| `legal_hold` | boolean | NOT NULL | false | — |
| `created_at` | timestamptz | NOT NULL | now() | UTC |
| `version` | bigint | NOT NULL | 0 | Optimistic lock |

### order_line

| Attribute | Value |
|---|---|
| Owning module | `ordering` |
| Purpose | Immutable order item snapshot (DR-017). |
| Tenant scope | TENANT |
| Primary key | (id) |
| Foreign keys | (store_id, order_id) → customer_order(store_id, id) ON DELETE RESTRICT; (store_id, variant_id) → product_variant(store_id, id) ON DELETE RESTRICT |
| Unique constraints | (store_id, id); (order_id, variant_id) |
| Check constraints | `quantity > 0`; `unit_price >= 0`; `line_total = unit_price * quantity - discount_amount`; `line_total >= 0` |
| Indexes (beyond keys) | (store_id, variant_id) |
| Sensitivity | Private business |
| Retention | With order |
| Lifecycle | Insert-only |
| Transactional considerations | Inserted in the checkout transaction |
| Related requirements | FR-ORDER-003, FR-PRICE-010, DR-017 |
| Release | P0 |

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | uuid | NOT NULL | — | UUIDv7 generated by the application |
| `store_id` | uuid | NOT NULL | — | Tenant key; part of every tenant FK |
| `order_id` | uuid | NOT NULL | — | — |
| `variant_id` | uuid | NOT NULL | — | — |
| `product_id` | uuid | NOT NULL | — | — |
| `product_name` | jsonb | NOT NULL | — | Snapshot |
| `variant_label` | jsonb | NULL | — | Snapshot |
| `sku_code` | varchar(64) | NOT NULL | — | Snapshot |
| `quantity` | integer | NOT NULL | — | — |
| `unit_price` | numeric(14,2) | NOT NULL | — | — |
| `discount_amount` | numeric(14,2) | NOT NULL | 0 | — |
| `line_total` | numeric(14,2) | NOT NULL | — | — |
| `unit_cost_snapshot` | numeric(14,2) | NULL | — | For estimated gross profit (P1) |

### order_status_history

| Attribute | Value |
|---|---|
| Owning module | `ordering` |
| Purpose | Append-only transitions of all order-related state dimensions (order, payment, fulfillment, cancellation, return, refund). |
| Tenant scope | TENANT |
| Primary key | (id) |
| Foreign keys | (store_id, order_id) → customer_order(store_id, id) ON DELETE RESTRICT |
| Unique constraints | — |
| Check constraints | `dimension IN ('ORDER','PAYMENT','FULFILLMENT','CANCELLATION','RETURN','REFUND','RESERVATION')` |
| Indexes (beyond keys) | (store_id, order_id, occurred_at) |
| Sensitivity | Audit; private business |
| Retention | With order |
| Lifecycle | Insert-only |
| Transactional considerations | Same transaction as the transition |
| Related requirements | FR-ORDER-011, DR-032 |
| Release | P0 |

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | uuid | NOT NULL | — | UUIDv7 generated by the application |
| `store_id` | uuid | NOT NULL | — | Tenant key; part of every tenant FK |
| `order_id` | uuid | NOT NULL | — | — |
| `dimension` | varchar(16) | NOT NULL | — | — |
| `subject_id` | uuid | NULL | — | Request, return or refund id |
| `from_state` | varchar(28) | NULL | — | — |
| `to_state` | varchar(28) | NOT NULL | — | — |
| `actor_type` | varchar(12) | NOT NULL | — | SELLER, CUSTOMER, ADMIN, SYSTEM, BOT |
| `actor_id` | uuid | NULL | — | — |
| `reason_code` | varchar(48) | NULL | — | — |
| `note` | text | NULL | — | — |
| `correlation_id` | varchar(64) | NULL | — | — |
| `occurred_at` | timestamptz | NOT NULL | now() | — |

## Module `payment` (4 tables)

### payment_instruction_snapshot

| Attribute | Value |
|---|---|
| Owning module | `payment` |
| Purpose | Immutable payment instructions captured at confirmation (FR-PAY-029). |
| Tenant scope | TENANT |
| Primary key | (id) |
| Foreign keys | (store_id, order_id, order_mode) → customer_order(store_id, id, mode) ON DELETE RESTRICT |
| Unique constraints | (order_id) |
| Check constraints | `order_mode = 'LIVE'`; `method IN ('KHQR','BANK_TRANSFER')` |
| Indexes (beyond keys) | — |
| Sensitivity | Sensitive payment-related |
| Retention | With order |
| Lifecycle | Insert-only |
| Transactional considerations | Inserted in the acceptance transaction |
| Related requirements | FR-PAY-006, FR-PAY-029, INV-023 |
| Release | P0 |

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | uuid | NOT NULL | — | UUIDv7 generated by the application |
| `store_id` | uuid | NOT NULL | — | Tenant key; part of every tenant FK |
| `order_id` | uuid | NOT NULL | — | — |
| `order_mode` | varchar(4) | NOT NULL | 'LIVE' | — |
| `method` | varchar(20) | NOT NULL | — | — |
| `account_name` | varchar(128) | NOT NULL | — | — |
| `bank_name` | varchar(128) | NULL | — | — |
| `account_number_ciphertext` | bytea | NULL | — | — |
| `account_number_last4` | varchar(4) | NULL | — | — |
| `khqr_object_id` | uuid | NULL | — | Copied private object (immutable) |
| `amount` | numeric(14,2) | NOT NULL | — | — |
| `currency` | char(3) | NOT NULL | — | — |
| `captured_at` | timestamptz | NOT NULL | now() | — |

### payment_submission

| Attribute | Value |
|---|---|
| Owning module | `payment` |
| Purpose | Customer payment evidence (private) and transaction reference. |
| Tenant scope | TENANT |
| Primary key | (id) |
| Foreign keys | (store_id, order_id) → customer_order(store_id, id) ON DELETE RESTRICT; (submitted_by) → customer_identity(id) ON DELETE RESTRICT |
| Unique constraints | (store_id, id) |
| Check constraints | `evidence_object_id IS NOT NULL OR transaction_reference IS NOT NULL` |
| Indexes (beyond keys) | (store_id, order_id); (store_id, reference_normalized) |
| Sensitivity | Sensitive payment-related; PII |
| Retention | Minimum legally reviewed period (OI-008) |
| Lifecycle | Insert-only |
| Transactional considerations | Insert + payment status change under the order lock |
| Related requirements | FR-PAY-009, FR-PAY-010, FR-PAY-024, DR-019 |
| Release | P0 |

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | uuid | NOT NULL | — | UUIDv7 generated by the application |
| `store_id` | uuid | NOT NULL | — | Tenant key; part of every tenant FK |
| `order_id` | uuid | NOT NULL | — | — |
| `evidence_object_id` | uuid | NULL | — | Private bucket |
| `evidence_sha256` | bytea | NULL | — | Integrity |
| `transaction_reference` | varchar(64) | NULL | — | — |
| `reference_normalized` | varchar(64) | NULL | — | — |
| `note` | text | NULL | — | — |
| `submitted_by` | uuid | NOT NULL | — | Customer identity |
| `submitted_at` | timestamptz | NOT NULL | now() | — |

### payment_decision

| Attribute | Value |
|---|---|
| Owning module | `payment` |
| Purpose | Seller payment decisions incl. verification, mismatch, reconciliation outcomes and cash collection. |
| Tenant scope | TENANT |
| Primary key | (id) |
| Foreign keys | (store_id, order_id) → customer_order(store_id, id) ON DELETE RESTRICT; (store_id, submission_id) → payment_submission(store_id, id) ON DELETE RESTRICT; (decided_by) → seller_account(id) ON DELETE RESTRICT |
| Unique constraints | — |
| Check constraints | `decision_type IN ('VERIFIED','BALANCE_VERIFIED','EVIDENCE_REJECTED','MISMATCH_RECORDED','NOT_RECEIVED','CANCEL_WITH_REFUND','LATE_PAYMENT_RECORDED','CASH_COLLECTED')`; `amount_received IS NULL OR amount_received > 0` |
| Indexes (beyond keys) | UNIQUE (store_id, reference_normalized) WHERE decision_type IN ('VERIFIED','BALANCE_VERIFIED') AND reference_normalized IS NOT NULL (INV-019); UNIQUE (order_id) WHERE decision_type = 'CASH_COLLECTED' (duplicate cash prevention); UNIQUE (order_id) WHERE decision_type = 'VERIFIED'; (store_id, order_id, decided_at) |
| Sensitivity | Sensitive payment-related |
| Retention | Order/financial retention (OI-008) |
| Lifecycle | Insert-only |
| Transactional considerations | Decision + order payment status + reservation/fulfillment effects under the order lock |
| Related requirements | FR-PAY-011 to FR-PAY-018, FR-PAY-028, FR-PAY-030, DR-020 |
| Release | P0 |

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | uuid | NOT NULL | — | UUIDv7 generated by the application |
| `store_id` | uuid | NOT NULL | — | Tenant key; part of every tenant FK |
| `order_id` | uuid | NOT NULL | — | — |
| `submission_id` | uuid | NULL | — | — |
| `decision_type` | varchar(28) | NOT NULL | — | — |
| `amount_received` | numeric(14,2) | NULL | — | — |
| `currency_received` | char(3) | NULL | — | — |
| `recipient_confirmed` | boolean | NULL | — | — |
| `reference_normalized` | varchar(64) | NULL | — | — |
| `note` | text | NULL | — | — |
| `decided_by` | uuid | NOT NULL | — | Seller account |
| `decided_at` | timestamptz | NOT NULL | now() | — |

### reconciliation_case

| Attribute | Value |
|---|---|
| Owning module | `payment` |
| Purpose | Controlled reconciliation (deadline or mismatch) with window and escalation (RD-A02, RD-F01, RD-G09). |
| Tenant scope | TENANT |
| Primary key | (id) |
| Foreign keys | (store_id, order_id) → customer_order(store_id, id) ON DELETE RESTRICT |
| Unique constraints | — |
| Check constraints | `kind IN ('DEADLINE','MISMATCH')`; `status IN ('OPEN','RESOLVED')`; `(status='RESOLVED') = (resolved_at IS NOT NULL)` |
| Indexes (beyond keys) | UNIQUE (order_id) WHERE status='OPEN'; (window_ends_at) WHERE status='OPEN' AND escalated_at IS NULL; (escalated_at) WHERE status='OPEN' |
| Sensitivity | Sensitive payment-related |
| Retention | With order |
| Lifecycle | OPEN → (escalated) → RESOLVED |
| Transactional considerations | Opened/escalated/resolved under the order lock |
| Related requirements | FR-PAY-015, FR-PAY-016, FR-PAY-027, FR-PAY-030, NFR-REL-005 |
| Release | P0 |

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | uuid | NOT NULL | — | UUIDv7 generated by the application |
| `store_id` | uuid | NOT NULL | — | Tenant key; part of every tenant FK |
| `order_id` | uuid | NOT NULL | — | — |
| `kind` | varchar(10) | NOT NULL | — | DEADLINE or MISMATCH |
| `status` | varchar(10) | NOT NULL | 'OPEN' | — |
| `opened_at` | timestamptz | NOT NULL | now() | — |
| `window_ends_at` | timestamptz | NOT NULL | — | Payment deadline + 24 h |
| `escalated_at` | timestamptz | NULL | — | — |
| `resolved_at` | timestamptz | NULL | — | — |
| `resolution` | varchar(28) | NULL | — | — |

## Module `fulfillment` (1 tables)

### delivery_attempt

| Attribute | Value |
|---|---|
| Owning module | `fulfillment` |
| Purpose | Delivery and redelivery attempts with customer agreement (RD-F03). |
| Tenant scope | TENANT |
| Primary key | (id) |
| Foreign keys | (store_id, order_id) → customer_order(store_id, id) ON DELETE RESTRICT |
| Unique constraints | (order_id, attempt_number) |
| Check constraints | `attempt_number >= 1`; `attempt_number = 1 OR agreed_at IS NOT NULL` |
| Indexes (beyond keys) | — |
| Sensitivity | Private business; PII (notes) |
| Retention | With order |
| Lifecycle | Per attempt |
| Transactional considerations | Under the order lock; dispatch deducts stock only at attempt 1 |
| Related requirements | FR-FUL-007, FR-FUL-010, FR-FUL-012, FR-FUL-016, FR-FUL-017, DR-022 |
| Release | P0 |

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | uuid | NOT NULL | — | UUIDv7 generated by the application |
| `store_id` | uuid | NOT NULL | — | Tenant key; part of every tenant FK |
| `order_id` | uuid | NOT NULL | — | — |
| `attempt_number` | integer | NOT NULL | — | — |
| `outcome` | varchar(16) | NOT NULL | 'IN_PROGRESS' | IN_PROGRESS, DELIVERED, FAILED, REFUSED |
| `failure_reason` | text | NULL | — | — |
| `customer_agreement_note` | text | NULL | — | Required for attempt > 1 |
| `agreed_at` | timestamptz | NULL | — | — |
| `started_at` | timestamptz | NOT NULL | now() | — |
| `ended_at` | timestamptz | NULL | — | — |
| `recorded_by` | uuid | NOT NULL | — | — |

## Module `aftersales` (5 tables)

### cancellation_request

| Attribute | Value |
|---|---|
| Owning module | `aftersales` |
| Purpose | Customer cancellation requests after confirmation (SM-08). |
| Tenant scope | TENANT |
| Primary key | (id) |
| Foreign keys | (store_id, order_id) → customer_order(store_id, id) ON DELETE RESTRICT |
| Unique constraints | — |
| Check constraints | `status IN ('SUBMITTED','APPROVED','DECLINED','EXECUTED','WITHDRAWN_BY_SYSTEM')`; `status <> 'WITHDRAWN_BY_SYSTEM' OR withdrawal_condition IS NOT NULL`; `status <> 'DECLINED' OR decision_reason IS NOT NULL` |
| Indexes (beyond keys) | UNIQUE (order_id) WHERE status = 'SUBMITTED' |
| Sensitivity | PII |
| Retention | With order |
| Lifecycle | SM-08 |
| Transactional considerations | Submission and decisions under the order lock; order.open_cancellation_request_id maintained |
| Related requirements | FR-RET-002 to FR-RET-006, FR-RET-021, DR-023 |
| Release | P0 |

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | uuid | NOT NULL | — | UUIDv7 generated by the application |
| `store_id` | uuid | NOT NULL | — | Tenant key; part of every tenant FK |
| `order_id` | uuid | NOT NULL | — | — |
| `status` | varchar(20) | NOT NULL | 'SUBMITTED' | — |
| `reason_code` | varchar(48) | NOT NULL | — | — |
| `note` | text | NULL | — | — |
| `decided_by` | uuid | NULL | — | — |
| `decision_reason` | text | NULL | — | — |
| `withdrawal_condition` | varchar(48) | NULL | — | Only an owner-approved condition (RD-G04) |
| `decided_at` | timestamptz | NULL | — | — |
| `created_at` | timestamptz | NOT NULL | now() | UTC |

### return_request

| Attribute | Value |
|---|---|
| Owning module | `aftersales` |
| Purpose | Return requests (SM-09). |
| Tenant scope | TENANT |
| Primary key | (id) |
| Foreign keys | (store_id, order_id) → customer_order(store_id, id) ON DELETE RESTRICT |
| Unique constraints | (store_id, id) |
| Check constraints | `status IN ('REQUESTED','APPROVED','DECLINED','GOODS_RECEIVED','INSPECTED','RESOLVED')` |
| Indexes (beyond keys) | (store_id, status) |
| Sensitivity | PII |
| Retention | With order |
| Lifecycle | SM-09 |
| Transactional considerations | Under the order lock |
| Related requirements | FR-RET-007 to FR-RET-011, DR-024 |
| Release | P0 |

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | uuid | NOT NULL | — | UUIDv7 generated by the application |
| `store_id` | uuid | NOT NULL | — | Tenant key; part of every tenant FK |
| `order_id` | uuid | NOT NULL | — | — |
| `status` | varchar(16) | NOT NULL | 'REQUESTED' | — |
| `reason_code` | varchar(48) | NOT NULL | — | — |
| `note` | text | NULL | — | — |
| `decision_reason` | text | NULL | — | — |
| `decided_at` | timestamptz | NULL | — | — |
| `created_at` | timestamptz | NOT NULL | now() | UTC |
| `version` | bigint | NOT NULL | 0 | Optimistic lock |

### return_item

| Attribute | Value |
|---|---|
| Owning module | `aftersales` |
| Purpose | Returned quantities and inspection outcome per line. |
| Tenant scope | TENANT |
| Primary key | (id) |
| Foreign keys | (store_id, return_id) → return_request(store_id, id) ON DELETE CASCADE; (store_id, order_line_id) → order_line(store_id, id) ON DELETE RESTRICT |
| Unique constraints | (return_id, order_line_id) |
| Check constraints | `quantity > 0` |
| Indexes (beyond keys) | — |
| Sensitivity | Private business |
| Retention | With order |
| Lifecycle | Inspection recorded once |
| Transactional considerations | Inspection + restock movement in one transaction; total returned ≤ delivered checked under the order lock |
| Related requirements | FR-RET-007, FR-RET-011, FR-INV-021, FR-INV-024 |
| Release | P0 |

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | uuid | NOT NULL | — | UUIDv7 generated by the application |
| `store_id` | uuid | NOT NULL | — | Tenant key; part of every tenant FK |
| `return_id` | uuid | NOT NULL | — | — |
| `order_line_id` | uuid | NOT NULL | — | — |
| `quantity` | integer | NOT NULL | — | — |
| `inspection_outcome` | varchar(12) | NULL | — | SELLABLE or NOT_SELLABLE |
| `inspected_at` | timestamptz | NULL | — | — |

### refund

| Attribute | Value |
|---|---|
| Owning module | `aftersales` |
| Purpose | Refund obligation and its progress (SM-10); TeleCart never moves funds. |
| Tenant scope | TENANT |
| Primary key | (id) |
| Foreign keys | (store_id, order_id) → customer_order(store_id, id) ON DELETE RESTRICT |
| Unique constraints | (store_id, id); (order_id, source_type, source_id) |
| Check constraints | `obligation_amount > 0`; `refunded_amount >= 0 AND refunded_amount <= obligation_amount`; `status IN ('REQUIRED','ACKNOWLEDGED','INITIATED','COMPLETED','FAILED','DISPUTED','ESCALATED','CLOSED')`; `status <> 'CLOSED' OR dispute_status <> 'OPEN'` |
| Indexes (beyond keys) | (store_id, status); (created_at) WHERE status IN ('REQUIRED','ACKNOWLEDGED','INITIATED','FAILED') |
| Sensitivity | Sensitive payment-related |
| Retention | Order/financial retention (OI-008) |
| Lifecycle | SM-10 |
| Transactional considerations | Recording locks the order row; Σ allocations ≤ received checked there |
| Related requirements | FR-RET-005, FR-RET-012 to FR-RET-014, FR-RET-019, FR-RET-020, FR-RET-022, DR-025 |
| Release | P0 |

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | uuid | NOT NULL | — | UUIDv7 generated by the application |
| `store_id` | uuid | NOT NULL | — | Tenant key; part of every tenant FK |
| `order_id` | uuid | NOT NULL | — | — |
| `source_type` | varchar(24) | NOT NULL | — | CANCELLATION, MISSING_STOCK, UNDELIVERED, RETURN, MISMATCH, LATE_PAYMENT, UNCOLLECTED_PICKUP |
| `source_id` | uuid | NULL | — | — |
| `status` | varchar(14) | NOT NULL | 'REQUIRED' | — |
| `obligation_amount` | numeric(14,2) | NOT NULL | — | — |
| `currency` | char(3) | NOT NULL | — | — |
| `refunded_amount` | numeric(14,2) | NOT NULL | 0 | — |
| `method` | varchar(32) | NULL | — | — |
| `reference` | varchar(64) | NULL | — | — |
| `acknowledged_at` | timestamptz | NULL | — | — |
| `initiated_at` | timestamptz | NULL | — | — |
| `completed_at` | timestamptz | NULL | — | — |
| `dispute_status` | varchar(12) | NOT NULL | 'NONE' | NONE, OPEN, RESOLVED (RD-F08) |
| `closed_at` | timestamptz | NULL | — | — |
| `created_at` | timestamptz | NOT NULL | now() | UTC |
| `version` | bigint | NOT NULL | 0 | Optimistic lock |

### refund_allocation

| Attribute | Value |
|---|---|
| Owning module | `aftersales` |
| Purpose | Refund breakdown by component (RD-G03). |
| Tenant scope | TENANT |
| Primary key | (id) |
| Foreign keys | (store_id, refund_id) → refund(store_id, id) ON DELETE RESTRICT |
| Unique constraints | — |
| Check constraints | `amount > 0`; `component IN ('MERCHANDISE','DELIVERY_FEE')` |
| Indexes (beyond keys) | (refund_id) |
| Sensitivity | Sensitive payment-related |
| Retention | With refund |
| Lifecycle | Insert-only |
| Transactional considerations | Same transaction as completion |
| Related requirements | FR-RET-012, FR-RET-013, RD-G03 |
| Release | P0 |

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | uuid | NOT NULL | — | UUIDv7 generated by the application |
| `store_id` | uuid | NOT NULL | — | Tenant key; part of every tenant FK |
| `refund_id` | uuid | NOT NULL | — | — |
| `component` | varchar(14) | NOT NULL | — | MERCHANDISE or DELIVERY_FEE |
| `amount` | numeric(14,2) | NOT NULL | — | — |
| `recorded_by` | uuid | NOT NULL | — | — |
| `recorded_at` | timestamptz | NOT NULL | now() | — |

## Module `notification` (2 tables)

### notification

| Attribute | Value |
|---|---|
| Owning module | `notification` |
| Purpose | One notification per event, recipient and channel (SM-11) and the dashboard feed. |
| Tenant scope | PLATFORM |
| Primary key | (id) |
| Foreign keys | (event_id) → outbox_event(id) ON DELETE RESTRICT |
| Unique constraints | (event_id, recipient_type, recipient_id, channel) |
| Check constraints | `NOT (is_test AND recipient_type = 'CUSTOMER')`; `status IN ('PENDING','PROCESSING','PROVIDER_ACCEPTED','RETRY_SCHEDULED','FAILED','SUPPRESSED')`; `channel IN ('TELEGRAM','EMAIL','DASHBOARD')` |
| Indexes (beyond keys) | (status, next_attempt_at) WHERE status IN ('PENDING','RETRY_SCHEDULED'); (recipient_type, recipient_id, created_at DESC) |
| Sensitivity | Operational; PII (linked) |
| Retention | Delivery logs 90 days (provisional, RD-E07) |
| Lifecycle | SM-11 |
| Transactional considerations | Created by the outbox consumer; sends outside DB transactions |
| Related requirements | FR-NOTIF-004 to FR-NOTIF-020, DR-026 |
| Release | P0 |

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | uuid | NOT NULL | — | — |
| `event_id` | uuid | NOT NULL | — | — |
| `store_id` | uuid | NULL | — | — |
| `recipient_type` | varchar(10) | NOT NULL | — | SELLER, CUSTOMER, ADMIN |
| `recipient_id` | uuid | NOT NULL | — | — |
| `channel` | varchar(10) | NOT NULL | — | TELEGRAM, EMAIL, DASHBOARD |
| `template_code` | varchar(48) | NOT NULL | — | — |
| `language` | varchar(2) | NOT NULL | — | — |
| `is_test` | boolean | NOT NULL | false | — |
| `status` | varchar(16) | NOT NULL | 'PENDING' | SM-11 |
| `attempts` | integer | NOT NULL | 0 | — |
| `next_attempt_at` | timestamptz | NULL | — | — |
| `provider_message_id` | varchar(64) | NULL | — | — |
| `last_error_code` | varchar(48) | NULL | — | — |
| `accepted_at` | timestamptz | NULL | — | — |
| `read_at` | timestamptz | NULL | — | — |
| `created_at` | timestamptz | NOT NULL | now() | UTC |

### notification_attempt

| Attribute | Value |
|---|---|
| Owning module | `notification` |
| Purpose | Provider call attempts (delivery log). |
| Tenant scope | PLATFORM |
| Primary key | (id) |
| Foreign keys | (notification_id) → notification(id) ON DELETE CASCADE |
| Unique constraints | — |
| Check constraints | — |
| Indexes (beyond keys) | (notification_id) |
| Sensitivity | Operational |
| Retention | 90 days (provisional) |
| Lifecycle | Insert-only |
| Transactional considerations | — |
| Related requirements | FR-NOTIF-017, NFR-OBS-006 |
| Release | P0 |

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | uuid | NOT NULL | — | — |
| `notification_id` | uuid | NOT NULL | — | — |
| `attempted_at` | timestamptz | NOT NULL | now() | — |
| `outcome` | varchar(16) | NOT NULL | — | — |
| `http_status` | smallint | NULL | — | — |
| `error_code` | varchar(48) | NULL | — | — |
| `retry_after_seconds` | integer | NULL | — | — |

## Module `telegram` (3 tables)

### bot_link

| Attribute | Value |
|---|---|
| Owning module | `telegram` |
| Purpose | Seller's central-bot notification destination (RD-B12). |
| Tenant scope | GLOBAL |
| Primary key | (id) |
| Foreign keys | (seller_id) → seller_account(id) ON DELETE CASCADE |
| Unique constraints | — |
| Check constraints | `status IN ('ACTIVE','UNLINKED','BLOCKED')` |
| Indexes (beyond keys) | UNIQUE (seller_id) WHERE status='ACTIVE'; (telegram_user_id) WHERE status='ACTIVE' |
| Sensitivity | PII (pseudonymous) |
| Retention | History 12 months (proposed) |
| Lifecycle | Linked → unlinked/blocked |
| Transactional considerations | — |
| Related requirements | FR-NOTIF-002, FR-NOTIF-003, DR-026 |
| Release | P0 |

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | uuid | NOT NULL | — | — |
| `seller_id` | uuid | NOT NULL | — | — |
| `telegram_user_id` | bigint | NOT NULL | — | — |
| `telegram_chat_id` | bigint | NOT NULL | — | — |
| `status` | varchar(10) | NOT NULL | 'ACTIVE' | ACTIVE, UNLINKED, BLOCKED |
| `linked_at` | timestamptz | NOT NULL | now() | — |
| `unlinked_at` | timestamptz | NULL | — | — |

### bot_action_token

| Attribute | Value |
|---|---|
| Owning module | `telegram` |
| Purpose | Short opaque callback tokens (callback_data ≤ 64 bytes) binding seller, store, order and action; single use. |
| Tenant scope | TENANT |
| Primary key | (id) |
| Foreign keys | (store_id, order_id) → customer_order(store_id, id) ON DELETE CASCADE; (seller_id) → seller_account(id) ON DELETE CASCADE |
| Unique constraints | — |
| Check constraints | — |
| Indexes (beyond keys) | (expires_at) |
| Sensitivity | Operational |
| Retention | Purged 7 days after expiry |
| Lifecycle | Issued → consumed/expired |
| Transactional considerations | Consumed with conditional UPDATE in the same transaction as the order command |
| Related requirements | FR-NOTIF-010 to FR-NOTIF-014, NFR-SEC-009 |
| Release | P0 |

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | varchar(22) | NOT NULL | — | Random base64url token placed in callback_data |
| `store_id` | uuid | NOT NULL | — | — |
| `seller_id` | uuid | NOT NULL | — | — |
| `order_id` | uuid | NOT NULL | — | — |
| `action` | varchar(24) | NOT NULL | — | — |
| `expires_at` | timestamptz | NOT NULL | — | — |
| `consumed_at` | timestamptz | NULL | — | — |
| `created_at` | timestamptz | NOT NULL | now() | UTC |

### telegram_update_receipt

| Attribute | Value |
|---|---|
| Owning module | `telegram` |
| Purpose | Webhook deduplication by update_id. |
| Tenant scope | PLATFORM |
| Primary key | (update_id) |
| Foreign keys | — |
| Unique constraints | — |
| Check constraints | — |
| Indexes (beyond keys) | (received_at) |
| Sensitivity | Operational |
| Retention | 7 days (proposed; Telegram keeps undelivered updates ≤ 24 h) |
| Lifecycle | Insert-once |
| Transactional considerations | INSERT … ON CONFLICT DO NOTHING before processing |
| Related requirements | IR-TG-006, FR-NOTIF-014 |
| Release | P0 |

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `update_id` | bigint | NOT NULL | — | — |
| `received_at` | timestamptz | NOT NULL | now() | — |
| `update_type` | varchar(24) | NOT NULL | — | — |
| `outcome` | varchar(16) | NULL | — | — |

## Module `reporting` (2 tables)

### export_job

| Attribute | Value |
|---|---|
| Owning module | `reporting` |
| Purpose | Asynchronous CSV/Excel exports (P1). |
| Tenant scope | TENANT |
| Primary key | (id) |
| Foreign keys | (store_id) → store(id) ON DELETE RESTRICT; (requested_by) → seller_account(id) ON DELETE RESTRICT |
| Unique constraints | — |
| Check constraints | `status IN ('QUEUED','RUNNING','READY','FAILED','EXPIRED')` |
| Indexes (beyond keys) | (status, created_at) |
| Sensitivity | Depends on type (PII for orders/customers) |
| Retention | Files 7 days (proposed); job rows 90 days |
| Lifecycle | QUEUED → RUNNING → READY → EXPIRED |
| Transactional considerations | Read in a REPEATABLE READ snapshot for consistency |
| Related requirements | FR-DATA-007 to FR-DATA-013, FR-DATA-016, FR-DATA-017, NFR-PRIV-006 |
| Release | P1 |

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | uuid | NOT NULL | — | UUIDv7 generated by the application |
| `store_id` | uuid | NOT NULL | — | Tenant key; part of every tenant FK |
| `requested_by` | uuid | NOT NULL | — | — |
| `type` | varchar(24) | NOT NULL | — | — |
| `format` | varchar(4) | NOT NULL | — | — |
| `params` | jsonb | NOT NULL | — | — |
| `status` | varchar(10) | NOT NULL | 'QUEUED' | — |
| `object_id` | uuid | NULL | — | Private object |
| `row_count` | integer | NULL | — | — |
| `completed_at` | timestamptz | NULL | — | — |
| `expires_at` | timestamptz | NULL | — | completed_at + 7 days (proposed) |
| `created_at` | timestamptz | NOT NULL | now() | UTC |

### kpi_event

| Attribute | Value |
|---|---|
| Owning module | `reporting` |
| Purpose | Pilot KPI events (FR-GOV-006); live orders only. |
| Tenant scope | TENANT |
| Primary key | (id) |
| Foreign keys | (store_id, order_id, order_mode) → customer_order(store_id, id, mode) ON DELETE RESTRICT |
| Unique constraints | — |
| Check constraints | `order_mode IS NULL OR order_mode = 'LIVE'` |
| Indexes (beyond keys) | (event_type, occurred_at) |
| Sensitivity | Operational |
| Retention | Pilot evaluation + 12 months (proposed) |
| Lifecycle | Insert-only |
| Transactional considerations | Written via outbox consumer |
| Related requirements | FR-GOV-006, BREQ-032 |
| Release | P0 |

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | uuid | NOT NULL | — | UUIDv7 generated by the application |
| `store_id` | uuid | NOT NULL | — | Tenant key; part of every tenant FK |
| `event_type` | varchar(32) | NOT NULL | — | — |
| `order_id` | uuid | NULL | — | — |
| `order_mode` | varchar(4) | NULL | — | — |
| `occurred_at` | timestamptz | NOT NULL | now() | — |
| `attributes` | jsonb | NULL | — | No PII |

## Module `administration` (9 tables)

### support_case

| Attribute | Value |
|---|---|
| Owning module | `administration` |
| Purpose | Complaints, disputes and support cases (RD-E10). |
| Tenant scope | PLATFORM |
| Primary key | (id) |
| Foreign keys | (store_id) → store(id) ON DELETE RESTRICT; (store_id, order_id) → customer_order(store_id, id) ON DELETE RESTRICT; (store_id, refund_id) → refund(store_id, id) ON DELETE RESTRICT |
| Unique constraints | — |
| Check constraints | `priority IN ('CRITICAL','HIGH','NORMAL','LOW')`; `status IN ('OPEN','ACKNOWLEDGED','ESCALATED','RESOLVED','CLOSED')`; `order_id IS NULL OR store_id IS NOT NULL` |
| Indexes (beyond keys) | (status, acknowledge_by) |
| Sensitivity | PII |
| Retention | Audit/legal retention (OI-008) |
| Lifecycle | OPEN → … → CLOSED |
| Transactional considerations | — |
| Related requirements | FR-ADMIN-007, FR-RET-017, FR-RET-018, DR-030 |
| Release | P0 |

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | uuid | NOT NULL | — | — |
| `store_id` | uuid | NULL | — | — |
| `order_id` | uuid | NULL | — | — |
| `refund_id` | uuid | NULL | — | — |
| `opened_by_type` | varchar(10) | NOT NULL | — | — |
| `opened_by_id` | uuid | NOT NULL | — | — |
| `category` | varchar(16) | NOT NULL | — | — |
| `priority` | varchar(8) | NOT NULL | 'NORMAL' | — |
| `status` | varchar(12) | NOT NULL | 'OPEN' | — |
| `description` | text | NOT NULL | — | — |
| `acknowledge_by` | timestamptz | NOT NULL | — | From provisional targets |
| `resolution` | text | NULL | — | — |
| `resolved_at` | timestamptz | NULL | — | — |
| `created_at` | timestamptz | NOT NULL | now() | UTC |
| `version` | bigint | NOT NULL | 0 | Optimistic lock |

### support_case_event

| Attribute | Value |
|---|---|
| Owning module | `administration` |
| Purpose | Case history. |
| Tenant scope | PLATFORM |
| Primary key | (id) |
| Foreign keys | (case_id) → support_case(id) ON DELETE CASCADE |
| Unique constraints | — |
| Check constraints | — |
| Indexes (beyond keys) | (case_id, occurred_at) |
| Sensitivity | PII |
| Retention | With case |
| Lifecycle | Insert-only |
| Transactional considerations | — |
| Related requirements | FR-ADMIN-007 |
| Release | P0 |

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | uuid | NOT NULL | — | — |
| `case_id` | uuid | NOT NULL | — | — |
| `action` | varchar(24) | NOT NULL | — | — |
| `actor_type` | varchar(10) | NOT NULL | — | — |
| `actor_id` | uuid | NULL | — | — |
| `note` | text | NULL | — | — |
| `occurred_at` | timestamptz | NOT NULL | now() | — |

### support_access_grant

| Attribute | Value |
|---|---|
| Owning module | `administration` |
| Purpose | Purpose-bound, time-limited administrator access to a store's customer data (FR-ADMIN-016). |
| Tenant scope | PLATFORM |
| Primary key | (id) |
| Foreign keys | (administrator_id) → administrator(id) ON DELETE RESTRICT; (case_id) → support_case(id) ON DELETE RESTRICT; (store_id) → store(id) ON DELETE RESTRICT |
| Unique constraints | — |
| Check constraints | `expires_at <= granted_at + interval '8 hours'` |
| Indexes (beyond keys) | (administrator_id, expires_at) |
| Sensitivity | Audit |
| Retention | Audit retention |
| Lifecycle | Granted → expired/revoked |
| Transactional considerations | — |
| Related requirements | FR-ADMIN-011, FR-ADMIN-016 |
| Release | P0 |

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | uuid | NOT NULL | — | — |
| `administrator_id` | uuid | NOT NULL | — | — |
| `case_id` | uuid | NOT NULL | — | — |
| `store_id` | uuid | NOT NULL | — | — |
| `purpose` | text | NOT NULL | — | — |
| `granted_at` | timestamptz | NOT NULL | now() | — |
| `expires_at` | timestamptz | NOT NULL | — | — |
| `revoked_at` | timestamptz | NULL | — | — |

### platform_setting

| Attribute | Value |
|---|---|
| Owning module | `administration` |
| Purpose | Typed platform configuration (limits, deadline bounds, rate limits, feature flags, retention). |
| Tenant scope | PLATFORM |
| Primary key | (key) |
| Foreign keys | (updated_by) → administrator(id) ON DELETE RESTRICT |
| Unique constraints | — |
| Check constraints | — |
| Indexes (beyond keys) | — |
| Sensitivity | Operational |
| Retention | Current value; history in platform_setting_history |
| Lifecycle | Editable with MFA step-up |
| Transactional considerations | — |
| Related requirements | FR-ADMIN-008, FR-ADMIN-009, NFR-MAINT-005, DR-028 |
| Release | P0 |

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `key` | varchar(64) | NOT NULL | — | — |
| `value` | jsonb | NOT NULL | — | Validated against a per-key schema |
| `updated_by` | uuid | NULL | — | — |
| `updated_at` | timestamptz | NOT NULL | now() | — |
| `version` | bigint | NOT NULL | 0 | Optimistic lock |

### platform_setting_history

| Attribute | Value |
|---|---|
| Owning module | `administration` |
| Purpose | Append-only settings history. |
| Tenant scope | PLATFORM |
| Primary key | (id) |
| Foreign keys | (key) → platform_setting(key) ON DELETE RESTRICT |
| Unique constraints | — |
| Check constraints | — |
| Indexes (beyond keys) | (key, changed_at) |
| Sensitivity | Operational; audit |
| Retention | Audit retention |
| Lifecycle | Insert-only |
| Transactional considerations | Same transaction as the change |
| Related requirements | FR-ADMIN-008, FR-ADMIN-017 |
| Release | P0 |

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | uuid | NOT NULL | — | — |
| `key` | varchar(64) | NOT NULL | — | — |
| `old_value` | jsonb | NULL | — | — |
| `new_value` | jsonb | NOT NULL | — | — |
| `changed_by` | uuid | NOT NULL | — | — |
| `reason` | text | NOT NULL | — | — |
| `changed_at` | timestamptz | NOT NULL | now() | — |

### moderation_action

| Attribute | Value |
|---|---|
| Owning module | `administration` |
| Purpose | Product moderation history (RD-E09). |
| Tenant scope | TENANT |
| Primary key | (id) |
| Foreign keys | (store_id, product_id) → product(store_id, id) ON DELETE RESTRICT; (administrator_id) → administrator(id) ON DELETE RESTRICT |
| Unique constraints | — |
| Check constraints | `action IN ('HIDE','UNHIDE')` |
| Indexes (beyond keys) | (store_id, product_id) |
| Sensitivity | Audit |
| Retention | Audit retention |
| Lifecycle | Insert-only |
| Transactional considerations | Same transaction as the product change |
| Related requirements | FR-ADMIN-006, FR-ADMIN-018 |
| Release | P0 |

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | uuid | NOT NULL | — | UUIDv7 generated by the application |
| `store_id` | uuid | NOT NULL | — | Tenant key; part of every tenant FK |
| `product_id` | uuid | NOT NULL | — | — |
| `action` | varchar(8) | NOT NULL | — | — |
| `reason` | text | NOT NULL | — | — |
| `administrator_id` | uuid | NOT NULL | — | — |
| `occurred_at` | timestamptz | NOT NULL | now() | — |

### legal_hold

| Attribute | Value |
|---|---|
| Owning module | `administration` |
| Purpose | Legal holds preventing deletion or anonymization (DR-036). |
| Tenant scope | PLATFORM |
| Primary key | (id) |
| Foreign keys | (created_by) → administrator(id) ON DELETE RESTRICT |
| Unique constraints | — |
| Check constraints | `scope_type IN ('STORE','SELLER','CUSTOMER','ORDER')`; `status IN ('ACTIVE','RELEASED')` |
| Indexes (beyond keys) | (scope_type, scope_id) WHERE status='ACTIVE' |
| Sensitivity | Confidential |
| Retention | Permanent record |
| Lifecycle | ACTIVE → RELEASED |
| Transactional considerations | Retention jobs check holds in the same transaction as deletion |
| Related requirements | FR-GOV-008, DR-036 |
| Release | P0 |

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | uuid | NOT NULL | — | — |
| `scope_type` | varchar(10) | NOT NULL | — | — |
| `scope_id` | uuid | NOT NULL | — | — |
| `reason` | text | NOT NULL | — | — |
| `status` | varchar(10) | NOT NULL | 'ACTIVE' | — |
| `created_by` | uuid | NOT NULL | — | — |
| `released_by` | uuid | NULL | — | — |
| `released_at` | timestamptz | NULL | — | — |
| `created_at` | timestamptz | NOT NULL | now() | UTC |

### data_request

| Attribute | Value |
|---|---|
| Owning module | `administration` |
| Purpose | Access and deletion requests (FR-GOV-004, FR-CUST-005). |
| Tenant scope | PLATFORM |
| Primary key | (id) |
| Foreign keys | (decided_by) → administrator(id) ON DELETE RESTRICT |
| Unique constraints | — |
| Check constraints | `subject_type IN ('SELLER','CUSTOMER')`; `type IN ('ACCESS','DELETION')` |
| Indexes (beyond keys) | (status, created_at) |
| Sensitivity | PII |
| Retention | Legal retention (OI-008) |
| Lifecycle | RECEIVED → … → COMPLETED/REFUSED |
| Transactional considerations | Deletion checks obligations and holds in one transaction |
| Related requirements | FR-GOV-004, FR-CUST-005, NFR-PRIV-005 |
| Release | P0 |

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | uuid | NOT NULL | — | — |
| `subject_type` | varchar(10) | NOT NULL | — | — |
| `subject_id` | uuid | NOT NULL | — | — |
| `type` | varchar(10) | NOT NULL | — | — |
| `status` | varchar(12) | NOT NULL | 'RECEIVED' | — |
| `reason` | text | NULL | — | — |
| `decided_by` | uuid | NULL | — | — |
| `completed_at` | timestamptz | NULL | — | — |
| `created_at` | timestamptz | NOT NULL | now() | UTC |

### release_gate_evidence

| Attribute | Value |
|---|---|
| Owning module | `administration` |
| Purpose | Release gate checklist evidence (FR-GOV-007, FR-GOV-009). |
| Tenant scope | PLATFORM |
| Primary key | (id) |
| Foreign keys | (recorded_by) → administrator(id) ON DELETE RESTRICT |
| Unique constraints | — |
| Check constraints | — |
| Indexes (beyond keys) | (gate_id, item_code) |
| Sensitivity | Operational |
| Retention | Permanent |
| Lifecycle | Insert-only; owner approval recorded outside the system |
| Transactional considerations | — |
| Related requirements | FR-GOV-007, FR-GOV-009 |
| Release | P0 |

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | uuid | NOT NULL | — | — |
| `gate_id` | varchar(16) | NOT NULL | — | — |
| `item_code` | varchar(32) | NOT NULL | — | — |
| `evidence_reference` | text | NOT NULL | — | Link or document id |
| `note` | text | NULL | — | — |
| `recorded_by` | uuid | NOT NULL | — | — |
| `recorded_at` | timestamptz | NOT NULL | now() | — |

## Module `audit` (1 tables)

### audit_event

| Attribute | Value |
|---|---|
| Owning module | `audit` |
| Purpose | Append-only, hash-chained audit log separate from operational logs. |
| Tenant scope | PLATFORM |
| Primary key | (id) |
| Foreign keys | — |
| Unique constraints | — |
| Check constraints | `outcome IN ('SUCCESS','REFUSED','FAILED')` |
| Indexes (beyond keys) | (store_id, occurred_at); (actor_type, actor_id, occurred_at); (action, occurred_at) |
| Sensitivity | Audit |
| Retention | 12 months (provisional, RD-E07) or longer for financial events (OI-008) |
| Lifecycle | Insert-only (no UPDATE/DELETE grant; retention job runs as a separate role) |
| Transactional considerations | Same transaction as the audited change; hash chain serialized by an advisory lock |
| Related requirements | FR-GOV-001, FR-GOV-002, NFR-SEC-011, NFR-OBS-005, DR-027 |
| Release | P0 |

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | uuid | NOT NULL | — | — |
| `occurred_at` | timestamptz | NOT NULL | clock_timestamp() | — |
| `actor_type` | varchar(10) | NOT NULL | — | — |
| `actor_id` | uuid | NULL | — | — |
| `store_id` | uuid | NULL | — | — |
| `action` | varchar(64) | NOT NULL | — | — |
| `target_type` | varchar(32) | NOT NULL | — | — |
| `target_id` | varchar(64) | NULL | — | — |
| `outcome` | varchar(8) | NOT NULL | — | — |
| `reason` | text | NULL | — | — |
| `correlation_id` | varchar(64) | NULL | — | — |
| `ip_prefix_hash` | bytea | NULL | — | — |
| `details` | jsonb | NULL | — | Redacted |
| `prev_hash` | bytea | NULL | — | — |
| `hash` | bytea | NOT NULL | — | SHA-256 over canonical row + prev_hash |

## Module `platform` (5 tables)

### outbox_event

| Attribute | Value |
|---|---|
| Owning module | `platform` |
| Purpose | Transactional outbox: domain events written with the business change. |
| Tenant scope | PLATFORM |
| Primary key | (id) |
| Foreign keys | — |
| Unique constraints | — |
| Check constraints | `status IN ('PENDING','PROCESSING','DONE','FAILED')` |
| Indexes (beyond keys) | (next_attempt_at) WHERE status IN ('PENDING','PROCESSING'); (aggregate_id, occurred_at) |
| Sensitivity | Operational |
| Retention | DONE purged after 14 days; FAILED kept 90 days (proposed) |
| Lifecycle | PENDING → PROCESSING → DONE/FAILED |
| Transactional considerations | Inserted in the business transaction; claimed with FOR UPDATE SKIP LOCKED |
| Related requirements | FR-NOTIF-023, NFR-REL-004, NFR-REL-006, RD-D07 |
| Release | P0 |

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | uuid | NOT NULL | — | Event id |
| `event_type` | varchar(64) | NOT NULL | — | — |
| `event_version` | smallint | NOT NULL | 1 | — |
| `aggregate_type` | varchar(32) | NOT NULL | — | — |
| `aggregate_id` | uuid | NOT NULL | — | — |
| `store_id` | uuid | NULL | — | Tenant scope |
| `order_mode` | varchar(4) | NULL | — | — |
| `payload` | jsonb | NOT NULL | — | No secrets; minimal PII |
| `correlation_id` | varchar(64) | NULL | — | — |
| `causation_id` | uuid | NULL | — | — |
| `occurred_at` | timestamptz | NOT NULL | now() | — |
| `status` | varchar(12) | NOT NULL | 'PENDING' | — |
| `attempts` | integer | NOT NULL | 0 | — |
| `next_attempt_at` | timestamptz | NOT NULL | now() | — |
| `claimed_by` | varchar(64) | NULL | — | — |
| `claimed_until` | timestamptz | NULL | — | — |
| `last_error` | varchar(500) | NULL | — | Sanitized |
| `processed_at` | timestamptz | NULL | — | — |

### idempotency_record

| Attribute | Value |
|---|---|
| Owning module | `platform` |
| Purpose | Idempotency-Key results for commands (checkout, payment, refunds, bot actions). |
| Tenant scope | PLATFORM |
| Primary key | (scope, actor_id, idempotency_key) |
| Foreign keys | — |
| Unique constraints | — |
| Check constraints | — |
| Indexes (beyond keys) | (expires_at) |
| Sensitivity | Operational (may reference PII) |
| Retention | 24 h (proposed) |
| Lifecycle | Insert → completed → purged |
| Transactional considerations | Inserted first in the command transaction; conflict → return stored result |
| Related requirements | FR-CHK-012, FR-PAY-014, NFR-REL-002, INV-013, INV-034 |
| Release | P0 |

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `scope` | varchar(16) | NOT NULL | — | CUSTOMER, SELLER, ADMIN |
| `actor_id` | uuid | NOT NULL | — | — |
| `idempotency_key` | uuid | NOT NULL | — | — |
| `operation_id` | varchar(64) | NOT NULL | — | — |
| `store_id` | uuid | NULL | — | — |
| `request_hash` | bytea | NOT NULL | — | — |
| `response_status` | smallint | NULL | — | — |
| `response_body` | jsonb | NULL | — | — |
| `resource_id` | uuid | NULL | — | — |
| `created_at` | timestamptz | NOT NULL | now() | — |
| `expires_at` | timestamptz | NOT NULL | — | created_at + 24 h (proposed) |

### stored_object

| Attribute | Value |
|---|---|
| Owning module | `platform` |
| Purpose | Registry of every object in storage (bucket class, owner, hash, lifecycle) for authorization, orphan cleanup and retention. |
| Tenant scope | PLATFORM |
| Primary key | (id) |
| Foreign keys | (store_id) → store(id) ON DELETE RESTRICT |
| Unique constraints | (object_key) |
| Check constraints | `bytes > 0`; `status IN ('PENDING','ATTACHED','DELETED')` |
| Indexes (beyond keys) | (status, created_at) WHERE status='PENDING'; (delete_after) WHERE delete_after IS NOT NULL |
| Sensitivity | Depends on bucket class |
| Retention | Per owner retention |
| Lifecycle | PENDING → ATTACHED → DELETED |
| Transactional considerations | Attached in the owner's transaction; deletion after commit by the cleanup job |
| Related requirements | NFR-SEC-007, NFR-SEC-016, IR-FILE-001, IR-FILE-002 |
| Release | P0 |

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | uuid | NOT NULL | — | — |
| `store_id` | uuid | NULL | — | — |
| `bucket_class` | varchar(16) | NOT NULL | — | PUBLIC_MEDIA, PRIVATE_MEDIA, EVIDENCE, VERIFICATION, IMPORT, EXPORT |
| `object_key` | varchar(200) | NOT NULL | — | Random, non-guessable |
| `content_type` | varchar(64) | NOT NULL | — | Detected from content |
| `bytes` | bigint | NOT NULL | — | — |
| `sha256` | bytea | NOT NULL | — | — |
| `owner_type` | varchar(24) | NULL | — | — |
| `owner_id` | uuid | NULL | — | — |
| `status` | varchar(10) | NOT NULL | 'PENDING' | PENDING, ATTACHED, DELETED |
| `scan_status` | varchar(12) | NOT NULL | 'NOT_SCANNED' | — |
| `delete_after` | timestamptz | NULL | — | — |
| `created_at` | timestamptz | NOT NULL | now() | UTC |

### job_run

| Attribute | Value |
|---|---|
| Owning module | `platform` |
| Purpose | Scheduled job execution log. |
| Tenant scope | PLATFORM |
| Primary key | (id) |
| Foreign keys | — |
| Unique constraints | — |
| Check constraints | — |
| Indexes (beyond keys) | (job_name, started_at DESC) |
| Sensitivity | Operational |
| Retention | 30 days (proposed) |
| Lifecycle | Insert/update |
| Transactional considerations | — |
| Related requirements | NFR-REL-006, NFR-OBS-007 |
| Release | P0 |

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | uuid | NOT NULL | — | — |
| `job_name` | varchar(64) | NOT NULL | — | — |
| `started_at` | timestamptz | NOT NULL | now() | — |
| `finished_at` | timestamptz | NULL | — | — |
| `status` | varchar(10) | NOT NULL | — | — |
| `items_processed` | integer | NOT NULL | 0 | — |
| `error` | varchar(500) | NULL | — | — |

### shedlock

| Attribute | Value |
|---|---|
| Owning module | `platform` |
| Purpose | Scheduler lock table (single active run per job across instances). |
| Tenant scope | PLATFORM |
| Primary key | (name) |
| Foreign keys | — |
| Unique constraints | — |
| Check constraints | — |
| Indexes (beyond keys) | — |
| Sensitivity | Operational |
| Retention | Current rows only |
| Lifecycle | — |
| Transactional considerations | — |
| Related requirements | NFR-REL-006 |
| Release | P0 |

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `name` | varchar(64) | NOT NULL | — | — |
| `lock_until` | timestamptz | NOT NULL | — | — |
| `locked_at` | timestamptz | NOT NULL | — | — |
| `locked_by` | varchar(255) | NOT NULL | — | — |


## IM3 implementation notes (TASK-009)

Migration `V202612200001` implements the catalog and inventory tables of this specification with these differences, recorded in [IMP-009](../05-implementation-planning/IM3_IMPLEMENTATION_RECORD.md) §4–5:

- Added: `seller_business_profile` (+ `_history`), `store_disclosure` (+ `_version`), `inventory_settings` (default threshold, `quantity_display`, `sold_out_display`).
- `product`: `product_type` (SIMPLE/VARIABLE), `search_text`, `moderation_reason`; KHR whole-riel check.
- `product_variant`: `combination_key` unique per product; SKU code check `^[A-Z0-9][A-Z0-9._-]{0,63}$`.
- `inventory_balance`: `low_stock_alerted` (one alert per crossing).
- `attribute_template`: `position`; six templates seeded.
- `inventory_movement`: insert-only for `telecart_app`; `inventory_integrity_result` created, no job yet.
- Platform settings: `limits.products_per_store` 500, `limits.variants_per_product` 100, `limits.images_per_product` 10, `legal.disclosures_approved` false, `business.registration_required` / `business.address_required` false.
- `resolve_public_media` hides images of products that are not Active or are moderation-hidden.

## PROMPT-014B.1 implementation notes (TASK-014B.1)

Migration `V202612220001__simplified_fulfillment_and_policies.sql` (forward-only; upgrade tested from `V202612210001` by SimplifiedFulfillmentUpgradeIntegrationTest). Decisions RD-O01, RD-O02, RD-O07, RD-O08.

| Table | Change | Data preservation |
|---|---|---|
| `fulfillment_config` | Adds `delivery_by_app_enabled`, `delivery_by_store_enabled` (boolean, default false). Check `ck_fulfillment_config__delivery`: `delivery_enabled = (delivery_by_app_enabled OR delivery_by_store_enabled)`, so `delivery_enabled` stays a derived compatibility column. | Backfill in platform scope: `delivery_by_store_enabled = delivery_enabled`. No store gets delivery by app. Pickup columns unchanged. |
| `delivery_zone` | Unchanged; commented as legacy (no longer configured or required). | All rows kept; the API keeps them when a request omits `zones`. |
| `store_policy_version` | Adds `policy_model` (`CUSTOM` default, `STANDARD`) and `return_preference` (`RETURNS_7_DAYS`, `EXCHANGES_7_DAYS`, `STANDARD_ONLY`); `return_conditions` and `delivery_fee_refund_treatment` become nullable. Check `ck_store_policy_version__shape`: CUSTOM rows need both texts and no preference; STANDARD rows need a preference, no texts, `delivery_fee_refundable = 'CONDITIONAL'` (RD-O08) and a window of 7 days (0 for STANDARD_ONLY). | Existing rows become CUSTOM unchanged; still insert-only; order snapshots unaffected. |
| `platform_policy_version` (new, PLATFORM scope) | id, `policy_code` (PLATFORM_TERMS, PRIVACY_NOTICE, COMMERCE_STANDARDS), `version_number`, `title` and `body` (jsonb with `km` and `en`), `seller_ack_required`, `synthetic`, `effective_from`, `created_at`; unique (code, version). `telecart_app` has SELECT only: sellers can never change platform text. Inserted by an operator (no administration screen yet). | New, empty in every existing database. |
| `store_policy_acknowledgment` (new, TENANT) | id, `store_id`, `platform_policy_version_id`, `seller_id`, `acknowledged_at`; unique (store, version); RLS forced with the tenant policy; `telecart_app` has SELECT and INSERT. | New. |

Seller-written `privacy_notice` and `terms` on `store_disclosure` are no longer collected; existing values are kept (a request that omits them keeps them).

## PROMPT-014B.3 note (Checkpoint P, design only)

Ordering milestone: an order quote table with (order, version 1–3) unique, immutable rows, a superseded marker and the acceptance deadline; acceptance and expiry recorded once. Administration milestone: platform policy versions gain author, reviewer, approval time and reason, with a check that reviewer ≠ author. No migration in this task.

## PROMPT-015 implementation note (cart)

Migration `V202612230001__customer_cart.sql` creates `cart` and `cart_item` as specified above, with two documented additions: `cart_item.seen_unit_price` (price-change notice, FR-CART-008) and an index on `cart_item (store_id, variant_id)`. Both tables use the standard tenant RLS policy (FORCE) and grants to `telecart_app` only. The application limits a line to 99 and a cart to 100 lines (the 999 check constraint stays the database bound). Expired carts are deleted by `CartHousekeeping` in platform scope. Forward-only; no existing table changes; the migration runs on an empty or existing database without data movement (verified by the backend suite's Flyway run on a fresh PostgreSQL).

## PROMPT-016A implementation note (orders and reservations)

Migration `V202612240001__order_requests.sql` (forward only; no existing data changed) implements `store_customer`, `customer_order`, `order_line`, `order_status_history` and `inventory_reservation` as specified, with these choices ([IMP-025](../05-implementation-planning/PROMPT_016A_IMPLEMENTATION_RECORD.md)): `customer_order.status` is limited to PENDING_CONFIRMATION, EXPIRED and CANCELLED for now (a later migration widens it); `delivery_fee` and `order_total` are NULL while the delivery fee is pending (pickup: 0 and the subtotal); `submission_key` is unique per customer and store as a second guard behind the idempotency record; one ledger movement per reservation and type (unique index), so a release can never be applied twice; platform setting `orders.confirmation_deadline_hours` = 24. All tables carry `store_id`, tenant foreign keys and row-level security like the rest of the schema.

## PROMPT-016B implementation note (confirmation and delivery quotes)

Migration `V202612250001__order_confirmation_quotes.sql` (forward only; existing rows stay valid) ([IMP-026](../05-implementation-planning/PROMPT_016B_IMPLEMENTATION_RECORD.md)):

- `customer_order.status` now allows PENDING_CONFIRMATION, AWAITING_ACCEPTANCE, CONFIRMED, REJECTED, EXPIRED and CANCELLED; `ended_at` is set exactly for the terminal states (REJECTED, EXPIRED, CANCELLED), and `end_reason` exactly when `ended_at` is set.
- New columns: `confirmed_at` (set exactly when CONFIRMED, which also requires `order_total`), `quote_expires_at` (set exactly while AWAITING_ACCEPTANCE; indexed for the expiry job), `rejection_reason` (OUT_OF_STOCK, CANNOT_DELIVER_TO_AREA or OTHER, only and always on REJECTED; the seller's note is in `order_status_history.note`).
- Index `ix_customer_order__open_per_customer` (store, customer) on open requests for the RD-S01 count; the count runs after locking the customer's `store_customer` row.
- New table `order_quote` (one row per version 1–3, unique per order and version; at most one OPEN version per order by a partial unique index): amounts with `order_total = merchandise_total − discount_total + delivery_fee` and whole riel for KHR checked by the database; `expires_at` at most 2 hours after `issued_at`; `remind_at` either NULL or exactly `expires_at − 30 min` and after `issued_at`; status OPEN, SUPERSEDED, ACCEPTED, DECLINED, EXPIRED or WITHDRAWN with `ended_at` set exactly when not OPEN. `store_id`, tenant foreign key and row-level security like the rest of the schema; the application role may select, insert and update, not delete.
- Platform setting `orders.max_pending_per_customer` = 5.
- Reminders are outbox rows scheduled with `next_attempt_at`; an obsolete reminder is completed with `last_error = CANCELLED_OBSOLETE`.

## PROMPT-016C implementation note (payments, fulfillment and messages)

Migration `V202612250002__payments_fulfillment_messaging.sql` (forward only; ended orders get payment status VOID, others UNPAID / NOT_STARTED) ([IMP-027](../05-implementation-planning/PROMPT_016C_IMPLEMENTATION_RECORD.md)):

- `customer_order`: `payment_status` (SM-05 names), `fulfillment_status` (SM-06 names), state COMPLETED with `completed_at`; `payable_at`, `payment_deadline`, `reconciliation_deadline`; fulfillment timestamps (`preparing_at`, `ready_at`, `collection_deadline`, `dispatched_at`, `out_for_delivery_at`, `delivered_at`, `collected_at`, `returned_at`), `delivery_failure_reason`, `delivery_attempts`, `inspection_pending`; pickup code (`pickup_code_ciphertext`, `pickup_code_failures`, `pickup_code_locked_until`, `pickup_code_used_at`, `collection_override_reason`, `collected_by`); `cash_received`, `cash_collected_at`. Checks include a completion guard (Delivered/Collected and Verified/Cash collected, no cash difference) and deadline consistency. Partial indexes for the payment-due and reconciliation-due job queries.
- `order_payment_instruction`: one snapshot per order (method, recipient, sealed account number with its own associated data, currency, amount, verified configuration history).
- `order_payment_event`: customer reports, verifications, rejections, mismatches, reconciliation, expiry, late payments, cash collections (actor recorded).
- `refund_obligation`: unique per order and reason (LATE_PAYMENT, MISMATCH, RETURNED_UNDELIVERED, UNCOLLECTED); OPEN only in this milestone.
- `customer_messaging_permission`: per customer, NOT_ASKED / DECLINED / ALLOWED / TURNED_OFF / BLOCKED.
- `ck_order_quote__remind` now `remind_at >= issued_at` (RD-T04). Platform settings `payments.online_window_minutes` 30, `payments.reconciliation_window_hours` 24.

## PROMPT-017 implementation note (after-sales and payment exceptions)

Migration `V202612250003__aftersales_exceptions.sql` (forward only) ([IMP-028](../05-implementation-planning/PROMPT_017_IMPLEMENTATION_RECORD.md)):

- `customer_order`: end reasons CANCELLATION_APPROVED, MISSING_STOCK, PAYMENT_AFTER_STOCK_RELEASE; completion also with payment REFUND_PENDING / PARTIALLY_REFUNDED / REFUNDED; `stock_hold_deadline` (payable time + `payments.max_unverified_hold_hours`, backfilled; present exactly when a payment deadline is) and `stock_released_at`.
- `order_payment_event`: cash adjustment kinds (additional collected, excess returned, excess owed, corrected with `previous_amount`, customer refused) and STOCK_HOLD_RELEASED.
- New tables: `cancellation_request` (one open per order), `return_request` (policy snapshot, one open per order) and `return_request_line` (sellable + not sellable = received), `undelivered_goods_inspection` (one per order line), `order_escalation` (one open per order, kind and refund) and append-only `order_escalation_note`. RLS on every new table.
- `inventory_movement.source_line_id` with a unique index for SELLABLE_RETURN (restock once per return line).
- `refund_obligation`: SM-10 status names (OPEN → REQUIRED, SETTLED → COMPLETED), new reasons (CANCELLATION, MISSING_STOCK, RETURN, CASH_EXCESS, PAYMENT_AFTER_STOCK_RELEASE), `source_id` (return request or cash event), merchandise / delivery-fee breakdown, `fault`, `delivery_fee_deduction` fixed at 0 by a check (RD-U03), due dates, lifecycle timestamps and actors, exact-amount completion check, version.
- Platform settings `payments.max_unverified_hold_hours` 48 and `refunds.delivery_fee_deductions_enabled` false.

## PROMPT-017.1 implementation note (exchanges, claims, holidays, corrections)

Migration `V202612250004__exchanges_claims_corrections.sql` ([IMP-029](../05-implementation-planning/PROMPT_0171_IMPLEMENTATION_RECORD.md)), forward only: `customer_order.order_kind`, `origin_order_id`, `exchange_proposal_id` (unique) and `exchange_credit` with total and NOT_REQUIRED checks; `return_request` kind FAULT_CLAIM (nullable `eligible_until` only for claims) and resolution EXCHANGED; new tables `exchange_proposal` (2-hour window and money checks, one open or accepted per request), `exchange_proposal_line`, `public_holiday`, `public_holiday_year`, `financial_correction` (one pending per order) and `missing_stock_correction`; `refund_obligation.initiate_calendar_version` and `corrected_by_correction_id`, new reasons EXCHANGE_DIFFERENCE, EXCHANGE_CANCELLED and CORRECTED, and a completion check that lets an approved correction close an unpaid obligation; escalation kinds FINANCIAL_CORRECTION and FAULT_CLAIM_DECLINED; setting `calendar.holidays_version`. RLS on every new store table; the holiday tables are platform data.

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-17 | TASK-005 | Initial draft (72 tables). |
| 1.1.0 | 2026-12-18 | TASK-007 | IM1 implementation note for the identity module (refinements and three added tables). |
| 1.2.0 | 2026-12-18 | TASK-009 | IM3 implementation notes (catalog, inventory, business profile, disclosures). |
| 1.3.0 | 2026-12-22 | TASK-014B.1 | PROMPT-014B.1 implementation notes (fulfillment methods, return preferences, platform policies and acknowledgments). |
| 1.4.0 | 2026-12-23 | TASK-014B.3 | Checkpoint P design notes. |
| 1.5.0 | 2026-12-23 | PROMPT-015 | `cart` and `cart_item` implemented; `seen_unit_price` and the variant index added. |
| 1.6.0 | 2026-12-24 | PROMPT-016A | Order and reservation tables implemented by V202612240001. |
| 1.7.0 | 2026-12-24 | PROMPT-016B | Order confirmation, rejection and delivery quotes implemented by V202612250001 (`order_quote`, new order columns, open-request index, setting). |
| 1.8.0 | 2026-12-25 | PROMPT-016C | Payment, fulfillment, refund-obligation and messaging-permission tables and columns. |
| 1.9.0 | 2026-12-25 | PROMPT-017 | Cancellation, return, inspection, refund-lifecycle, escalation tables and columns; 48-hour hold columns. |
| 1.10.0 | 2026-12-25 | PROMPT-017.1 | Exchange, claim, holiday calendar, correction and missing-stock tables and columns (V202612250004). |
