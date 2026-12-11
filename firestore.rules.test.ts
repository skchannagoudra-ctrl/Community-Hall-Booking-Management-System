/**
 * Phase 0 Payload-First Security TDD Test Suite
 * Verifies the "Dirty Dozen" adversarial payloads are rejected with PERMISSION_DENIED.
 * Run against Firebase Local Emulator Suite when @firebase/rules-unit-testing is configured.
 */

export const DIRTY_DOZEN_SCENARIOS = [
  {
    name: '1. Self-Admin Escalation on /users/{uid}',
    path: 'users/cust1',
    operation: 'create',
    auth: { uid: 'cust1', email_verified: true },
    payload: {
      uid: 'cust1',
      displayName: 'Mallory',
      role: 'admin',
      status: 'active',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '2. Shadow Field Injection on /bookings/{id}',
    path: 'bookings/bk1',
    operation: 'create',
    auth: { uid: 'cust1', email_verified: true },
    payload: {
      id: 'bk1',
      customerId: 'cust1',
      status: 'Pending',
      isPreApproved: true,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '3. Forged Owner UID on /bookings/{id}',
    path: 'bookings/bk2',
    operation: 'create',
    auth: { uid: 'cust1', email_verified: true },
    payload: {
      id: 'bk2',
      customerId: 'cust2',
      status: 'Pending',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '4. Instant Self-Approval on /bookings/{id}',
    path: 'bookings/bk3',
    operation: 'create',
    auth: { uid: 'cust1', email_verified: true },
    payload: {
      id: 'bk3',
      customerId: 'cust1',
      status: 'Approved',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '5. State Shortcutting Pending -> Approved by Customer',
    path: 'bookings/bk_existing',
    operation: 'update',
    auth: { uid: 'cust1', email_verified: true },
    payload: { status: 'Approved' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '6. Terminal State Tampering Rejected -> Pending',
    path: 'bookings/bk_rejected',
    operation: 'update',
    auth: { uid: 'cust1', email_verified: true },
    payload: { status: 'Pending' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '7. Cross-User PII Read on /users/{other}/private/contact',
    path: 'users/cust2/private/contact',
    operation: 'get',
    auth: { uid: 'cust1', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '8. Blanket Unscoped List on /bookings',
    path: 'bookings',
    operation: 'list',
    auth: { uid: 'cust1', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '9. Orphaned Hall Reference on /bookings/{id}',
    path: 'bookings/bk_orphan',
    operation: 'create',
    auth: { uid: 'cust1', email_verified: true },
    payload: {
      id: 'bk_orphan',
      hallId: 'nonexistent-hall-999',
      customerId: 'cust1',
      status: 'Pending',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '10. Missing Atomic HallSlot on /bookings/{id}',
    path: 'bookings/bk_unbatched',
    operation: 'create',
    auth: { uid: 'cust1', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '11. Unverified Admin Email Spoof on /halls/{id}',
    path: 'halls/hall1',
    operation: 'create',
    auth: { uid: 'spoof', email: 'skchannagoudra@gmail.com', email_verified: false },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '12. Invalid Path ID & Oversized String Poisoning',
    path: 'bookings/invalid$id!@#',
    operation: 'create',
    auth: { uid: 'cust1', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
] as const;
