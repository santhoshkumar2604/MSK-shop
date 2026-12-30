import {
  PRODUCT_CATEGORIES,
  PRODUCT_UNITS,
  type ProductFormInput,
  type StoreSettings,
} from '../types';

export const ID_PATTERN = /^[a-zA-Z0-9_-]+$/;
export const BILL_NUMBER_PATTERN = /^[A-Z0-9-]+$/;

export const LIMITS = {
  storeNameMin: 1,
  storeNameMax: 80,
  addressMax: 200,
  phoneMax: 30,
  productNameMin: 1,
  productNameMax: 100,
  skuMax: 40,
  customerNameMax: 80,
  customerPhoneMax: 24,
  priceMax: 1000000,
  stockMax: 1000000,
  lowStockLimitMax: 100000,
  defaultThresholdMax: 10000,
  quantityMax: 100000,
} as const;

export function sanitizeText(value: string, maxLength: number): string {
  return value.trim().slice(0, maxLength);
}

export function validateProductInput(input: ProductFormInput): string | null {
  const name = input.name.trim();
  if (name.length < LIMITS.productNameMin || name.length > LIMITS.productNameMax) {
    return `Product name must be between 1 and ${LIMITS.productNameMax} characters.`;
  }
  if (input.sku.trim().length > LIMITS.skuMax) {
    return `SKU must be ${LIMITS.skuMax} characters or fewer.`;
  }
  if (!PRODUCT_CATEGORIES.includes(input.category)) {
    return 'Please select a valid category.';
  }
  if (!PRODUCT_UNITS.includes(input.unit)) {
    return 'Please select a valid unit.';
  }
  if (!Number.isFinite(input.price) || input.price < 0 || input.price > LIMITS.priceMax) {
    return `Price must be between 0 and ₹${LIMITS.priceMax.toLocaleString('en-IN')}.`;
  }
  if (!Number.isFinite(input.stock) || input.stock < 0 || input.stock > LIMITS.stockMax) {
    return `Stock must be between 0 and ${LIMITS.stockMax.toLocaleString('en-IN')}.`;
  }
  if (
    !Number.isFinite(input.lowStockLimit) ||
    input.lowStockLimit < 0 ||
    input.lowStockLimit > LIMITS.lowStockLimitMax
  ) {
    return `Low-stock alert limit must be between 0 and ${LIMITS.lowStockLimitMax.toLocaleString('en-IN')}.`;
  }
  return null;
}

export function validateStoreSettingsInput(input: {
  storeName: string;
  address: string;
  phone: string;
  defaultLowStockThreshold: number;
}): string | null {
  const storeName = input.storeName.trim();
  if (storeName.length < LIMITS.storeNameMin || storeName.length > LIMITS.storeNameMax) {
    return `Store name must be between 1 and ${LIMITS.storeNameMax} characters.`;
  }
  if (input.address.trim().length > LIMITS.addressMax) {
    return `Address must be ${LIMITS.addressMax} characters or fewer.`;
  }
  if (input.phone.trim().length > LIMITS.phoneMax) {
    return `Phone must be ${LIMITS.phoneMax} characters or fewer.`;
  }
  if (
    !Number.isFinite(input.defaultLowStockThreshold) ||
    input.defaultLowStockThreshold < 0 ||
    input.defaultLowStockThreshold > LIMITS.defaultThresholdMax
  ) {
    return `Default low-stock limit must be between 0 and ${LIMITS.defaultThresholdMax.toLocaleString('en-IN')}.`;
  }
  return null;
}

export function createDefaultStoreData(ownerId: string): Omit<StoreSettings, 'createdAt' | 'updatedAt'> {
  return {
    ownerId,
    storeName: 'MSK Malligai Kadai',
    address: '',
    phone: '',
    defaultLowStockThreshold: 10,
    nextBillNumber: 1,
  };
}
