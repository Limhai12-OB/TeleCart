# TeleCart — File Storage Architecture

| Attribute | Value |
|---|---|
| Document ID | TD-023 |
| Version | 1.0.0 |
| Status | Draft — Pending Technical and Product Owner Review |
| Last updated | 2026-12-17 |
| Purpose | Design S3-compatible storage for product media, payment evidence, verification files, imports and exports. |
| Related documents | [Security Architecture](SECURITY_ARCHITECTURE.md), [Database Schema Specification](DATABASE_SCHEMA_SPECIFICATION.md) (`stored_object`), [ADR-021](ARCHITECTURE_DECISION_RECORDS.md) |
| Source references | PROMPT-005 §32; RD-C09, NFR-SEC-007, NFR-PRIV-007, IR-FILE-001, IR-FILE-002 |

---

## 1. Storage boundaries

| Bucket (per environment) | Contents | Access policy | Encryption | Versioning | Backup |
|---|---|---|---|---|---|
| `tc-<env>-public-media` | Re-encoded product display images, thumbnails, store logo/banner derivatives | Public read of objects only (no listing); served through CDN with long cache (content-addressed keys) | Server-side (provider) | Off (immutable keys) | Rebuildable from originals; daily replication optional |
| `tc-<env>-private` | Original uploads, payment evidence, KHQR images and order snapshot copies, verification files (if any), imports, exports, error reports | No public access; presigned GET (≤ 5 min) issued by the API after authorization | Server-side + bucket policy denying unencrypted puts | On (protects against overwrite/deletion; lifecycle expires noncurrent versions after 30 days) | Daily replication to backup storage (TD-027) |

Product media and sensitive evidence never share an access policy.

## 2. Object key structure

`<bucket>/<class>/<store-id or platform>/<yyyy>/<mm>/<random-128-bit-base32>.<ext>` — for example `private/evidence/0193…/2026/12/7k3m9qx2…jpg`. Keys contain no user file names, no order references and no personal data. Random keys are **not** the access control; authorization is enforced by the API before issuing a presigned URL, and the private bucket rejects anonymous access.

## 3. Upload pipeline

```mermaid
sequenceDiagram
    autonumber
    participant C as Client
    participant API as Application
    participant OS as Object storage
    participant DB as PostgreSQL
    C->>API: multipart upload (authorized endpoint, rate-limited)
    API->>API: enforce size limit while streaming; sniff magic bytes; for images check pixel dimensions before full decode
    API->>OS: PUT private original (random key)
    API->>DB: INSERT stored_object PENDING (store_id, class, sha256, bytes, type)
    API->>DB: BEGIN; attach to owner (product_media / payment_submission / …); stored_object ATTACHED; audit; outbox; COMMIT
    Note over API,OS: If the transaction fails, the PENDING object is deleted by the orphan job after 24 h
    API-->>C: 201 media/submission id
    participant W as Worker
    W->>OS: GET original → decode → strip metadata → resize ≤ 1600 px + thumbnail → encode WebP/JPEG
    W->>OS: PUT public derivatives (product media only)
    W->>DB: product_media READY
```

| Control | Rule |
|---|---|
| Upload authorization | Seller owns the store (product media, branding, KHQR, imports); customer owns the order (evidence) |
| Type validation | Images: JPEG, PNG, WebP by signature (RD-C09); evidence: same set (PDF not accepted in MVP — proposed); imports: CSV (text) and XLSX (zip signature + content types) |
| Size limits | Product image 10 MB (approved); evidence 10 MB, KHQR 5 MB, import 5 MB (proposed); proxy body limit slightly above the largest |
| Image processing | Decode-and-re-encode removes payloads and EXIF/GPS metadata (RD-C09); max 40 megapixels before decode (proposed); derivatives ≤ 1600 px longest side + thumbnail (NFR-PERF-008) |
| Evidence integrity | Originals kept unmodified in private storage with SHA-256; a re-encoded, metadata-stripped preview may be generated for viewing |
| Malware scanning | Images are neutralized by re-encoding; imports are parsed as data only (no macros, no external entities). Antivirus scanning (for example ClamAV in a worker container) is a **candidate** for imports and evidence originals before beta; not required for pilot (proposed decision for technical owner) |
| Limits per product | 10 images (approved, RD-E02) checked under the product lock |
| Download authorization | `getPaymentEvidenceLink`, `getExportDownloadLink`, `getCatalogImportErrorReport` re-check ownership, audit, return presigned GET (5 min) with `response-content-disposition=attachment` and `nosniff` |
| Orphan cleanup | `stored_object` PENDING older than 24 h deleted; DELETED rows purge objects (and noncurrent versions via lifecycle) |
| Retention | Evidence per OI-008 (destructive deletion disabled until approved); imports/error reports 30 days; exports 7 days; product media with the product (Archived products keep images) |
| Audit | Evidence views, export downloads, verification file views |
| Local development | S3 emulator container (see IMP-004); no real data |

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-17 | TASK-005 | Initial draft. |
