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

export interface ProductImage { url: string; path: string; order: number }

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
  images: ProductImage[];
  variants: ProductVariant[];
  condition: "NEW" | "USED";
  status: "DRAFT" | "PENDING_APPROVAL" | "PUBLISHED" | "REJECTED" | "ARCHIVED";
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
  fulfilmentMethods: ("DELIVERY" | "PICKUP" | "SELLER_DELIVERY")[];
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
  status: "PENDING" | "ACTIVE" | "EXPIRED" | "CANCELLED" | "PAYMENT_FAILED";
  startedAt: Timestamp | null;
  expiresAt: Timestamp | null;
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
  fulfilment: "DELIVERY" | "PICKUP";
  paymentMethod: "MPESA" | "COD";
  subtotalKes: number;
  deliveryKes: number;
  totalKes: number;
  paymentStatus: "UNPAID" | "PAID" | "REFUNDED";
  status: "PENDING_PAYMENT" | "CONFIRMED" | "PROCESSING" | "SHIPPED" | "DELIVERED" | "CANCELLED";
  sellerIds: string[];
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface SellerOrder {
  sellerOrderId: string;
  orderId: string;
  sellerId: string;
  customerId: string;
  items: OrderItem[];
  subtotalKes: number;
  deliveryKes: number;
  totalKes: number;
  status: "PENDING_PAYMENT" | "CONFIRMED" | "PROCESSING" | "READY_FOR_PICKUP" | "SHIPPED" | "OUT_FOR_DELIVERY" | "DELIVERED" | "CANCELLED";
  paymentStatus: "UNPAID" | "PAID" | "REFUNDED";
  createdAt: Timestamp;
  updatedAt: Timestamp;
}
