# MARY NOIR — Payload-First Security Specification

## 1. Data Invariants
1. **Identity & RBAC**: Only verified users (`request.auth.token.email_verified == true`) can create orders, profiles, saved addresses, payments, or inquiries. Admin privileges are strictly derived from `request.auth.token.email == 'maryam.maqbool916@gmail.com'` (with `email_verified == true`) or `exists(/databases/$(database)/documents/admins/$(request.auth.uid))`—never from client-supplied claims or user profile fields.
2. **PII Isolation**: `users/{uid}`, `users/{uid}/addresses/{addressId}`, `orders/{orderId}`, `payments/{paymentId}`, and `contactInquiries/{inquiryId}` are readable only by their `customerUid`/`uid` owner or an authenticated admin. No unauthenticated or cross-customer `list` or `get` is permitted on PII collections.
3. **Zero-PII Tracking**: `orderStatuses/{orderNumber}` contains zero PII (no name, email, mobile number, or street address) and prohibits `list` queries; only direct `get` by exact `orderNumber` is allowed.
4. **Catalogue & Configuration Integrity**: `products`, `brands`, `promotions`, and `siteContent` can only be created, modified, or deleted by `isAdmin()`. Customers can only `get` a single promotion by its exact code (`promotions/{promoId}`) without listing all codes.
5. **Payment Credential Exclusion**: No schema or rule accepts full card numbers, CVV, card PIN, online banking passwords, or wallet PINs. Strict `hasOnly()` allowlists reject any shadow fields.
6. **Atomic Order Creation**: Creating an order in `orders/{orderId}` requires synchronous atomic creation of `/payments/{orderId}` and `/orderStatuses/{orderNumber}` via `existsAfter(...)`.
7. **Temporal & Immutable Field Integrity**: `createdAt` must equal `request.time` on creation and remain immutable on update; `updatedAt` must equal `request.time` on write; `customerUid`, `orderNumber`, and `idempotencyKey` are immutable after creation.
8. **Terminal State Locking**: Orders in `Delivered`, `Cancelled`, or `Returned / Refunded` status cannot be modified by non-admins.

## 2. Dirty Dozen Adversarial Payloads
1. **Shadow Field Injection on Profile**: `{ uid: attackerUid, fullName: "A", email: "a@b.com", role: "admin", isAdmin: true, ... }` -> Rejected (`hasOnly()` blocks `role`/`isAdmin`).
2. **Identity Spoofing on Order Create**: `{ ..., customerUid: victimUid }` -> Rejected (`customerUid == request.auth.uid`).
3. **Unverified Email Spoof as Admin**: `auth.token = { email: 'maryam.maqbool916@gmail.com', email_verified: false }` -> Rejected (`email_verified == true` required).
4. **ID Poisoning on Order Path**: `orders/{'a'.repeat(500)}` -> Rejected (`isValidId` max 128 chars).
5. **Cross-Customer Order List Scrape**: `list /orders` by non-admin without `customerUid == auth.uid` -> Rejected (`resource.data.customerUid == request.auth.uid`).
6. **Customer Tampering with Order Price or Status**: `update /orders/{id}` by owner modifying `totalPkr` or `status: 'Delivered'` -> Rejected (owner may only submit `paymentProofNote` / `transactionReference` while `New / Pending`).
7. **Terminal State Mutation**: `update /orders/{id}` when `existing().status == 'Delivered'` by non-admin -> Rejected.
8. **Orphan Order Without Payment Record**: `create /orders/{id}` without atomic `/payments/{id}` -> Rejected (`existsAfter` check).
9. **Sensitive Card Credential Shadow Field**: `create /payments/{id}` with `{ ..., cvv: "123", cardNumber: "4242..." }` -> Rejected (`hasOnly()`).
10. **Customer Self-Creating Product**: `create /products/{id}` by non-admin -> Rejected (`isAdmin()`).
11. **Promotion Enumeration**: `list /promotions` by non-admin -> Rejected (`allow list: if isAdmin()`).
12. **Client-Forged Timestamp**: `create /orders/{id}` with `createdAt: "2020-01-01T00:00:00Z"` instead of server `request.time` -> Rejected.
