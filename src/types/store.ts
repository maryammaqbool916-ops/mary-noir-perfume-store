export type FragranceCategory = 'Men' | 'Women' | 'Unisex';

export type DeliveryMethod =
  | 'Standard Courier (2-4 Business Days)'
  | 'Express White-Glove (Karachi / Lahore / Islamabad)';

export type PaymentMethod =
  | 'Cash on Delivery'
  | 'Bank Transfer'
  | 'JazzCash / Easypaisa'
  | 'Debit / Credit Card';

export type PaymentStatus =
  | 'Pending'
  | 'Paid'
  | 'Failed'
  | 'Refunded'
  | 'Partially Refunded';

export type OrderStatus =
  | 'New / Pending'
  | 'Confirmed'
  | 'Processing'
  | 'Shipped'
  | 'Delivered'
  | 'Cancelled'
  | 'Returned / Refunded';

export interface Brand {
  id: string;
  name: string;
  slug: string;
  originCountry: string;
  foundedYear?: string;
  summary: string;
  description: string;
  featured: boolean;
  sortOrder: number;
  active: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Product {
  id: string;
  sku: string;
  name: string;
  slug: string;
  brandId: string;
  brandName: string;
  category: FragranceCategory;
  fragranceFamily: string;
  concentration: string;
  sizeMl: number;
  pricePkr: number;
  salePricePkr: number;
  stockQuantity: number;
  shortDescription: string;
  fullDescription: string;
  notesTop?: string;
  notesHeart?: string;
  notesBase?: string;
  images: string[];
  tags?: string[];
  featured: boolean;
  bestSeller: boolean;
  newArrival: boolean;
  giftWorthy: boolean;
  archived: boolean;
  authenticityNote: string;
  condition: string;
  returnEligibility: string;
  popularityScore: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CartItem {
  productId: string;
  sku: string;
  name: string;
  slug: string;
  brandName: string;
  sizeMl: number;
  concentration: string;
  unitPricePkr: number;
  quantity: number;
  image: string;
  maxStock: number;
}

export interface OrderLineItem {
  productId: string;
  sku: string;
  name: string;
  brandName: string;
  sizeMl: number;
  quantity: number;
  unitPricePkr: number;
  lineTotalPkr: number;
  image: string;
}

export interface OrderStatusEvent {
  status: OrderStatus;
  note: string;
  timestampIso: string;
  actor: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  idempotencyKey: string;
  customerUid: string;
  customerName: string;
  mobileNumber: string;
  email?: string;
  deliveryAddress: string;
  area: string;
  city: string;
  postalCode?: string;
  deliveryNotes?: string;
  deliveryMethod: DeliveryMethod;
  items: OrderLineItem[];
  itemCount: number;
  subtotalPkr: number;
  deliveryFeePkr: number;
  discountCode?: string;
  discountPkr: number;
  totalPkr: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  transactionReference?: string;
  paymentProofNote?: string;
  status: OrderStatus;
  courierName?: string;
  courierTrackingRef?: string;
  cancellationReason?: string;
  statusHistory: OrderStatusEvent[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface OrderStatusPublic {
  orderNumber: string;
  orderId: string;
  customerUid: string;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  courierName?: string;
  courierTrackingRef?: string;
  itemCount: number;
  totalPkr: number;
  statusHistory: OrderStatusEvent[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PaymentRecord {
  id: string;
  orderId: string;
  orderNumber: string;
  customerUid: string;
  paymentMethod: PaymentMethod;
  amountPkr: number;
  currency: 'PKR';
  transactionReference?: string;
  verificationNote?: string;
  status: PaymentStatus;
  verifiedByUid?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Promotion {
  id: string;
  code: string;
  description?: string;
  discountType: 'percentage' | 'fixed_pkr';
  discountValue: number;
  minOrderPkr: number;
  maxUses: number;
  usedCount: number;
  validFrom: string;
  validUntil: string;
  active: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface FaqItem {
  question: string;
  answer: string;
}

export interface SiteContent {
  id: string;
  announcementText: string;
  heroTitle: string;
  heroSubtitle: string;
  heroCtaLabel: string;
  freeDeliveryThresholdPkr: number;
  standardDeliveryFeePkr: number;
  expressDeliveryFeePkr: number;
  codSupportedCities: string[];
  bankAccountTitle: string;
  bankName: string;
  bankIban: string;
  walletAccountLabel: string;
  supportPhone: string;
  supportWhatsapp: string;
  supportEmail: string;
  aboutStory: string;
  shippingPolicy: string;
  returnsPolicy: string;
  privacyPolicy: string;
  termsPolicy: string;
  faqs: FaqItem[];
  updatedAt?: unknown;
}

export interface CustomerProfile {
  uid: string;
  fullName: string;
  email: string;
  mobileNumber?: string;
  defaultCity?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SavedAddress {
  id: string;
  uid: string;
  label: string;
  fullName: string;
  mobileNumber: string;
  streetAddress: string;
  area: string;
  city: string;
  postalCode?: string;
  deliveryNotes?: string;
  isDefault: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AdminLog {
  id: string;
  adminUid: string;
  adminEmail: string;
  action: string;
  targetCollection: string;
  targetId: string;
  summary: string;
  createdAt?: unknown;
}

export interface ContactInquiry {
  id: string;
  customerUid: string;
  fullName: string;
  email: string;
  mobileNumber?: string;
  subject: string;
  message: string;
  orderNumber?: string;
  status: 'Open' | 'Resolved';
  createdAt?: unknown;
}

export const ORDER_STATUSES: OrderStatus[] = [
  'New / Pending',
  'Confirmed',
  'Processing',
  'Shipped',
  'Delivered',
  'Cancelled',
  'Returned / Refunded',
];

export const PAYMENT_STATUSES: PaymentStatus[] = [
  'Pending',
  'Paid',
  'Failed',
  'Refunded',
  'Partially Refunded',
];

export const PAYMENT_METHODS: PaymentMethod[] = [
  'Cash on Delivery',
  'Bank Transfer',
  'JazzCash / Easypaisa',
  'Debit / Credit Card',
];
