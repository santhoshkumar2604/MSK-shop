import type { Timestamp } from 'firebase/firestore';

export const PRODUCT_CATEGORIES = [
  'Grains & Rice',
  'Pulses & Dals',
  'Spices & Masala',
  'Oils & Ghee',
  'Flours & Sooji',
  'Beverages',
  'Dairy & Essentials',
  'Household',
] as const;

export type ProductCategory = (typeof PRODUCT_CATEGORIES)[number];

export const PRODUCT_UNITS = [
  'kg',
  'g',
  'L',
  'mL',
  'pkt',
  'pcs',
  'bottle',
  'bag',
] as const;

export type ProductUnit = (typeof PRODUCT_UNITS)[number];

export const PAYMENT_METHODS = ['Cash', 'UPI', 'Card', 'Credit'] as const;

export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export type BillStatus = 'completed' | 'voided';

export type NavTab = 'overview' | 'billing' | 'inventory' | 'alerts' | 'bills' | 'settings';

export interface StoreSettings {
  ownerId: string;
  storeName: string;
  address?: string;
  phone?: string;
  defaultLowStockThreshold: number;
  nextBillNumber: number;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface Product {
  id: string;
  ownerId: string;
  name: string;
  sku: string;
  category: ProductCategory;
  unit: ProductUnit;
  price: number;
  stock: number;
  lowStockLimit: number;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface ProductFormInput {
  name: string;
  sku: string;
  category: ProductCategory;
  unit: ProductUnit;
  price: number;
  stock: number;
  lowStockLimit: number;
}

export interface BillRecord {
  id: string;
  ownerId: string;
  billNumber: string;
  customerName: string;
  customerPhone: string;
  paymentMethod: PaymentMethod;
  subtotal: number;
  discount: number;
  total: number;
  itemCount: number;
  status: BillStatus;
  createdAt?: Timestamp | null;
}

export interface BillItemRecord {
  id: string;
  ownerId: string;
  productId: string;
  productName: string;
  unit: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
  createdAt?: Timestamp | null;
}

export interface CartItem {
  productId: string;
  productName: string;
  unit: ProductUnit;
  unitPrice: number;
  quantity: number;
  availableStock: number;
}

export type StockHealth = 'out' | 'low' | 'healthy';

export function getStockHealth(stock: number, lowStockLimit: number): StockHealth {
  if (stock <= 0) return 'out';
  if (stock <= lowStockLimit) return 'low';
  return 'healthy';
}
