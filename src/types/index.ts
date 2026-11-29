import { Timestamp } from "firebase/firestore";

export type Role = "customer" | "seller" | "admin";

export interface UserProfile {
  role: Role;
  fullName: string;
  email: string;
  phone?: string;
  suspended: boolean;
}

export interface ProductVariant {
  variantId: string;
  size: string;
  colour: string;
  sku: string;
  stock: number;
}

/** Full photo gallery, stored separately at productImages/{productId} (JPEG data URLs). */
export interface ProductImages {
  sellerId: string;
  images: string[];
}

export interface Product {
  productId: string;
  sellerId: string;
  storeId: string;
  name: string;
  description: string;
  brand: string;
  categoryId: string;
  priceKes: number;
  discountedPriceKes: number | null;
  /** Compressed JPEG data URLs stored in Firestore (no Firebase Storage). */
  coverImage: string;
  thumbnail: string;
  imageCount: number;
  salesCount?: number;
  isSample?: boolean;
  variants: ProductVariant[];
  condition: "NEW" | "USED";
  status: "DRAFT" | "PENDING_APPROVAL" | "PUBLISHED" | "REJECTED" | "ARCHIVED";
  rejectionReason?: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface CartItem {
  productId: string;
  variantId: string;
  sellerId: string;
  name: string;
  image: string;
  size: string;
  colour: string;
  unitPriceKes: number;
  qty: number;
}

export interface Store {
  storeId: string;
  sellerId: string;
  name: string;
  slug: string;
  description: string;
  location: string;
  logoUrl?: string;
  coverUrl?: string;
  pickupAddress?: string;
  fulfilmentMethods: ("DELIVERY" | "PICKUP" | "SELLER_DELIVERY")[];
  suspended?: boolean;
  subscriptionStatus?: "NONE" | "ACTIVE";
  subscriptionExpiresAt?: Timestamp | null;
  subscriptionPlanName?: string | null;
  productLimit?: number;
}

export interface SellerApplication {
  appId: string;
  userId: string;
  fullName: string;
  email: string;
  phone: string;
  storeName: string;
  storeDescription: string;
  businessLocation: string;
  verificationInfo?: string;
  logoUrl?: string;
  status: "PENDING" | "APPROVED" | "REJECTED" | "SUSPENDED";
  rejectionReason?: string;
  createdAt: Timestamp;
}

export interface SubscriptionPlan {
  planId: string;
  name: string;
  priceKes: number;
  billingPeriodDays: number;
  productLimit: number;
  enabled: boolean;
}

export interface Subscription {
  subId: string;
  sellerId: string;
  planId: string;
  planName: string;
  priceKes: number;
  durationDays: number;
  status: "PENDING" | "ACTIVE" | "EXPIRED" | "CANCELLED" | "PAYMENT_FAILED";
  startsAt: Timestamp | null;
  expiresAt: Timestamp | null;
  createdAt: Timestamp;
}

export interface OrderItem {
  productId: string;
  variantId: string;
  sellerId: string;
  name: string;
  image: string;
  size: string;
  colour: string;
  unitPriceKes: number;
  qty: number;
  lineTotalKes: number;
}

export interface Order {
  orderId: string;
  customerId: string;
  customerName: string;
  phone: string;
  deliveryAddress: string;
  county: string;
  town: string;
  deliveryInstructions: string;
  deliveryLocation?: { lat: number; lng: number } | null;
  fulfilment: "DELIVERY" | "PICKUP";
  paymentMethod: "MPESA" | "COD" | "POCHI";
  subtotalKes: number;
  deliveryKes: number;
  totalKes: number;
  paymentStatus: PaymentStatus;
  status: OrderStatus;
  items: OrderItem[];
  sellerIds: string[];
  cancelReason?: string;
  pochiCode?: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export type PaymentStatus = "UNPAID" | "PENDING" | "PAID" | "FAILED";
export type OrderStatus =
  | "PENDING_PAYMENT" | "CONFIRMED" | "PROCESSING" | "READY_FOR_PICKUP"
  | "SHIPPED" | "OUT_FOR_DELIVERY" | "DELIVERED" | "CANCELLED";

export interface SellerOrder {
  orderId: string;
  sellerId: string;
  customerId: string;
  storeName: string;
  customerName: string;
  phone: string;
  deliveryAddress: string;
  county: string;
  town: string;
  deliveryInstructions: string;
  pickupAddress: string;
  deliveryLocation?: { lat: number; lng: number } | null;
  fulfilment: "DELIVERY" | "PICKUP";
  paymentMethod: "MPESA" | "COD" | "POCHI";
  items: OrderItem[];
  subtotalKes: number;
  deliveryKes: number;
  totalKes: number;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  refundDue?: boolean;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface StoreRating {
  storeId: string;
  userId: string;
  userName?: string;
  stars: number;
  comment?: string;
  sellerOrderId: string;
  createdAt: Timestamp;
  updatedAt?: Timestamp;
}

export interface Chat {
  participants: [string, string];
  buyerId: string;
  sellerId: string;
  buyerName: string;
  storeName: string;
  productId?: string;
  productName?: string;
  productThumb?: string;
  lastMessage?: string;
  lastSenderId?: string;
  lastAt?: Timestamp;
  unreadFor?: string | null;
  createdAt: Timestamp;
}

export interface ChatMessage {
  senderId: string;
  text: string;
  createdAt: Timestamp;
}

export interface PlatformSettings {
  deliveryFeeKes?: number;
  codEnabled?: boolean;
  /** Automatic M-PESA prompt (needs a Paybill/Till on Daraja). */
  stkEnabled?: boolean;
  /** Pochi la Biashara number customers and sellers send money to; empty = off. */
  pochiNumber?: string;
  pochiName?: string;
}
