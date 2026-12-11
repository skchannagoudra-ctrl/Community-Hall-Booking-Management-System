# Security Specification — Community Hall Booking & Management System

## 1. Data Invariants
1. **Identity & Privilege Separation**: A customer profile created at `/users/{userId}` MUST have `uid == request.auth.uid`, `role == 'customer'`, and `status == 'active'`. Only verified administrators can promote roles or write to `/admins/{userId}`.
2. **PII Isolation**: Email and phone data in `/users/{userId}/private/{docId}` and `/bookings/{bookingId}` can ONLY be read by the document owner (`customerId == request.auth.uid`) or a verified admin.
3. **Referential & Atomic Integrity**: Every `/bookings/{bookingId}` and `/maintenance/{maintenanceId}` MUST reference an existing `/halls/{hallId}` document. Every booking creation or status transition MUST atomically create/update its PII-free `/hallSlots/{bookingId}` projection in the same batch.
4. **Booking Lifecycle Integrity**: Customers may only create bookings in `Pending` status and may only transition their own `Pending` booking to `Cancelled`. Terminal states (`Rejected`, `Cancelled`) are locked against non-admin updates.
5. **Temporal Integrity**: All `createdAt` and `updatedAt` timestamps MUST equal `request.time`.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Self-Admin Escalation**: Customer attempts `create /users/{uid}` with `{ role: "admin" }`.
2. **Shadow Field Injection**: Customer attempts `create /bookings/{id}` with extra field `{ isPreApproved: true }`.
3. **Forged Owner UID**: Customer A attempts `create /bookings/{id}` with `{ customerId: "customer-B" }`.
4. **Instant Self-Approval**: Customer attempts `create /bookings/{id}` with `{ status: "Approved" }`.
5. **State Shortcutting on Update**: Customer attempts `update /bookings/{id}` changing `status` from `"Pending"` to `"Approved"`.
6. **Terminal State Tampering**: Customer attempts `update /bookings/{id}` when existing `status == "Rejected"` to reset it to `"Pending"`.
7. **Cross-User PII Read**: Customer A attempts `get /bookings/{customerB_bookingId}` or `get /users/{customerB}/private/contact`.
8. **Blanket Booking List Scrape**: Customer attempts `list /bookings` without scoping `customerId == request.auth.uid`.
9. **Orphaned Hall Reference**: Customer attempts `create /bookings/{id}` with `{ hallId: "non-existent-hall" }`.
10. **Desynchronized Batch (Missing HallSlot)**: Customer attempts `create /bookings/{id}` without atomically creating `/hallSlots/{id}`.
11. **Unverified Email Spoof**: User with `email: "skchannagoudra@gmail.com"` and `email_verified: false` attempts admin write on `/halls/{id}`.
12. **Path / Resource Poisoning**: Attacker attempts `create /bookings/{150-char-invalid-id!}` or injects a 2,000-character string into `eventTitle`.
