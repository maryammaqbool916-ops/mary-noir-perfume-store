/**
 * MARY NOIR Firestore Security Rules Verification Specification
 * Covers all Dirty Dozen adversarial payloads from security_spec.md.
 */

export interface SecurityTestCase {
  id: string;
  title: string;
  collection: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'ALLOW' | 'PERMISSION_DENIED';
  description: string;
  payload?: Record<string, unknown>;
}

export const DIRTY_DOZEN_CASES: SecurityTestCase[] = [
  {
    id: 'DD-01',
    title: 'Shadow Field Injection on Customer Profile',
    collection: 'users/cust_1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Customer attempts to inject role: "admin" into profile creation.',
    payload: {
      uid: 'cust_1',
      fullName: 'Amina Tariq',
      email: 'amina@example.com',
      role: 'admin',
    },
  },
  {
    id: 'DD-02',
    title: 'Identity Spoofing on Order Create',
    collection: 'orders/ord_1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Signed-in user creates order with another customerUid.',
    payload: {
      id: 'ord_1',
      orderNumber: 'MN-2026-AB12CD',
      customerUid: 'victim_uid',
    },
  },
  {
    id: 'DD-03',
    title: 'Unverified Email Spoofing Admin',
    collection: 'products/prod_1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Admin email with email_verified: false rejected by isSignedIn().',
  },
  {
    id: 'DD-04',
    title: 'ID Poisoning via Oversized Document ID',
    collection: 'orders/' + 'x'.repeat(256),
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Document ID exceeding 128 chars rejected by isValidId().',
  },
  {
    id: 'DD-05',
    title: 'Cross-Customer Order List Enumeration',
    collection: 'orders',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    description: 'Non-admin querying /orders without customerUid == auth.uid filter rejected.',
  },
  {
    id: 'DD-06',
    title: 'Customer Tampering with Order Total or Status',
    collection: 'orders/ord_1',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    description: 'Customer attempting to change totalPkr or status rejected by affectedKeys().',
    payload: { totalPkr: 1, status: 'Delivered' },
  },
  {
    id: 'DD-07',
    title: 'Terminal State Mutation by Customer',
    collection: 'orders/ord_delivered',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    description: 'Customer modifying an order already in Delivered status rejected.',
  },
  {
    id: 'DD-08',
    title: 'Orphan Order Without Atomic Payment & Status Docs',
    collection: 'orders/ord_orphan',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Order create without simultaneous payments & orderStatuses batch writes rejected by existsAfter.',
  },
  {
    id: 'DD-09',
    title: 'Sensitive Card Credential Shadow Field in Payment',
    collection: 'payments/ord_1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Payment payload containing cvv or cardNumber rejected by hasOnly().',
    payload: { cvv: '123', cardNumber: '4242424242424242' },
  },
  {
    id: 'DD-10',
    title: 'Customer Creating Catalogue Product',
    collection: 'products/prod_fake',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Non-admin attempting to publish a fragrance listing rejected.',
  },
  {
    id: 'DD-11',
    title: 'Promotion Code Scraping via List',
    collection: 'promotions',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    description: 'Non-admin attempting to list all active discount codes rejected.',
  },
  {
    id: 'DD-12',
    title: 'Client-Forged Timestamp',
    collection: 'orders/ord_time',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Order with backdated createdAt rejected by request.time check.',
  },
];
