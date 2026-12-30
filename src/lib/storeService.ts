import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { formatBillNumber, roundMoney, roundQty } from './format';
import {
  createDefaultStoreData,
  LIMITS,
  sanitizeText,
  validateProductInput,
  validateStoreSettingsInput,
} from './validation';
import type {
  BillItemRecord,
  BillRecord,
  CartItem,
  PaymentMethod,
  Product,
  ProductFormInput,
  StoreSettings,
} from '../types';

export const STARTER_GROCERY_ITEMS: ProductFormInput[] = [
  {
    name: 'Ponni Boiled Rice',
    sku: 'GR-101',
    category: 'Grains & Rice',
    unit: 'kg',
    price: 68,
    stock: 45,
    lowStockLimit: 15,
  },
  {
    name: 'Sona Masoori Raw Rice',
    sku: 'GR-102',
    category: 'Grains & Rice',
    unit: 'kg',
    price: 62,
    stock: 8,
    lowStockLimit: 12,
  },
  {
    name: 'Toor Dal (Thuvaram Paruppu)',
    sku: 'PD-201',
    category: 'Pulses & Dals',
    unit: 'kg',
    price: 168,
    stock: 22,
    lowStockLimit: 8,
  },
  {
    name: 'Whole Urad Dal (Ulundhu)',
    sku: 'PD-202',
    category: 'Pulses & Dals',
    unit: 'kg',
    price: 145,
    stock: 4,
    lowStockLimit: 6,
  },
  {
    name: 'Gingelly Oil (Nallennai)',
    sku: 'OG-301',
    category: 'Oils & Ghee',
    unit: 'L',
    price: 420,
    stock: 14,
    lowStockLimit: 5,
  },
  {
    name: 'Cold-Pressed Coconut Oil',
    sku: 'OG-302',
    category: 'Oils & Ghee',
    unit: 'bottle',
    price: 295,
    stock: 3,
    lowStockLimit: 5,
  },
  {
    name: 'Turmeric Powder (Manjal Thool)',
    sku: 'SM-401',
    category: 'Spices & Masala',
    unit: 'pkt',
    price: 48,
    stock: 18,
    lowStockLimit: 6,
  },
  {
    name: 'Idli Rava (Fine)',
    sku: 'FS-501',
    category: 'Flours & Sooji',
    unit: 'kg',
    price: 54,
    stock: 0,
    lowStockLimit: 5,
  },
  {
    name: 'Filter Coffee Powder (80:20)',
    sku: 'BV-601',
    category: 'Beverages',
    unit: 'pkt',
    price: 195,
    stock: 11,
    lowStockLimit: 4,
  },
  {
    name: 'Cane Jaggery (Nattu Sakkarai)',
    sku: 'DE-701',
    category: 'Dairy & Essentials',
    unit: 'kg',
    price: 92,
    stock: 16,
    lowStockLimit: 5,
  },
];

export async function ensureStore(uid: string): Promise<StoreSettings> {
  const path = `stores/${uid}`;
  try {
    const storeRef = doc(db, 'stores', uid);
    const snap = await getDoc(storeRef);
    if (snap.exists()) {
      return snap.data() as StoreSettings;
    }
    const initial = createDefaultStoreData(uid);
    await setDoc(storeRef, {
      ...initial,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const createdSnap = await getDoc(storeRef);
    return (createdSnap.data() as StoreSettings) ?? initial;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateStoreSettings(
  uid: string,
  input: {
    storeName: string;
    address: string;
    phone: string;
    defaultLowStockThreshold: number;
  },
): Promise<void> {
  const validationError = validateStoreSettingsInput(input);
  if (validationError) {
    throw new Error(validationError);
  }
  const path = `stores/${uid}`;
  try {
    const storeRef = doc(db, 'stores', uid);
    await updateDoc(storeRef, {
      storeName: sanitizeText(input.storeName, LIMITS.storeNameMax),
      address: sanitizeText(input.address, LIMITS.addressMax),
      phone: sanitizeText(input.phone, LIMITS.phoneMax),
      defaultLowStockThreshold: roundQty(input.defaultLowStockThreshold),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function addProduct(uid: string, input: ProductFormInput): Promise<string> {
  const validationError = validateProductInput(input);
  if (validationError) {
    throw new Error(validationError);
  }
  const newRef = doc(collection(db, 'products'));
  const path = `products/${newRef.id}`;
  try {
    await setDoc(newRef, {
      ownerId: uid,
      name: sanitizeText(input.name, LIMITS.productNameMax),
      sku: sanitizeText(input.sku, LIMITS.skuMax),
      category: input.category,
      unit: input.unit,
      price: roundMoney(input.price),
      stock: roundQty(input.stock),
      lowStockLimit: roundQty(input.lowStockLimit),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return newRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateProduct(
  productId: string,
  input: ProductFormInput,
): Promise<void> {
  const validationError = validateProductInput(input);
  if (validationError) {
    throw new Error(validationError);
  }
  const path = `products/${productId}`;
  try {
    await updateDoc(doc(db, 'products', productId), {
      name: sanitizeText(input.name, LIMITS.productNameMax),
      sku: sanitizeText(input.sku, LIMITS.skuMax),
      category: input.category,
      unit: input.unit,
      price: roundMoney(input.price),
      stock: roundQty(input.stock),
      lowStockLimit: roundQty(input.lowStockLimit),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adjustProductStock(
  productId: string,
  newStock: number,
): Promise<void> {
  if (!Number.isFinite(newStock) || newStock < 0 || newStock > LIMITS.stockMax) {
    throw new Error(`Stock level must be between 0 and ${LIMITS.stockMax.toLocaleString('en-IN')}.`);
  }
  const path = `products/${productId}`;
  try {
    await updateDoc(doc(db, 'products', productId), {
      stock: roundQty(newStock),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteProduct(productId: string): Promise<void> {
  const path = `products/${productId}`;
  try {
    await deleteDoc(doc(db, 'products', productId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function seedStarterInventory(uid: string): Promise<number> {
  const path = 'products';
  try {
    const batch = writeBatch(db);
    for (const item of STARTER_GROCERY_ITEMS) {
      const ref = doc(collection(db, 'products'));
      batch.set(ref, {
        ownerId: uid,
        name: sanitizeText(item.name, LIMITS.productNameMax),
        sku: sanitizeText(item.sku, LIMITS.skuMax),
        category: item.category,
        unit: item.unit,
        price: roundMoney(item.price),
        stock: roundQty(item.stock),
        lowStockLimit: roundQty(item.lowStockLimit),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    return STARTER_GROCERY_ITEMS.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export interface CreateBillPayload {
  uid: string;
  items: CartItem[];
  customerName: string;
  customerPhone: string;
  paymentMethod: PaymentMethod;
  discount: number;
}

export interface CreatedBillResult {
  bill: BillRecord;
  items: BillItemRecord[];
  newlyLowStockProducts: Array<{
    name: string;
    remainingStock: number;
    unit: string;
    lowStockLimit: number;
  }>;
}

export async function createBillTransaction(
  payload: CreateBillPayload,
): Promise<CreatedBillResult> {
  const { uid, items, customerName, customerPhone, paymentMethod, discount } = payload;

  if (items.length === 0) {
    throw new Error('Add at least one product to the bill before completing checkout.');
  }
  if (items.length > 200) {
    throw new Error('A single bill cannot exceed 200 distinct line items.');
  }

  // Ensure the store settings document exists before starting the transaction
  await ensureStore(uid);

  const safeDiscountInput = Math.max(0, roundMoney(Number.isFinite(discount) ? discount : 0));
  const safeCustomerName = sanitizeText(customerName, LIMITS.customerNameMax);
  const safeCustomerPhone = sanitizeText(customerPhone, LIMITS.customerPhoneMax);

  try {
    return await runTransaction(db, async (tx) => {
      // 1. ALL READS FIRST
      const storeRef = doc(db, 'stores', uid);
      const storeSnap = await tx.get(storeRef);
      if (!storeSnap.exists()) {
        throw new Error('Store profile could not be loaded. Please try again.');
      }
      const storeData = storeSnap.data() as StoreSettings;
      const nextNum = Math.max(1, Math.floor(storeData.nextBillNumber || 1));
      const billNumber = formatBillNumber(nextNum);

      const productSnaps = await Promise.all(
        items.map((item) => tx.get(doc(db, 'products', item.productId))),
      );

      // 2. VALIDATE STOCK & COMPUTE TOTALS FROM LIVE SERVER PRICES/STOCK
      const productUpdates: Array<{
        id: string;
        name: string;
        unit: string;
        unitPrice: number;
        quantity: number;
        lineTotal: number;
        newStock: number;
        lowStockLimit: number;
      }> = [];

      let subtotal = 0;

      for (let i = 0; i < items.length; i += 1) {
        const cartItem = items[i];
        const snap = productSnaps[i];
        if (!snap.exists()) {
          throw new Error(`"${cartItem.productName}" is no longer in inventory.`);
        }
        const live = snap.data() as Omit<Product, 'id'>;
        if (live.ownerId !== uid) {
          throw new Error('Unauthorized product reference.');
        }
        const qty = roundQty(cartItem.quantity);
        if (!Number.isFinite(qty) || qty <= 0) {
          throw new Error(`Invalid quantity for "${live.name}".`);
        }
        if (live.stock < qty) {
          throw new Error(
            `Insufficient stock for "${live.name}". Available: ${roundQty(live.stock)} ${live.unit}, requested: ${qty} ${live.unit}.`,
          );
        }

        const unitPrice = roundMoney(live.price);
        const lineTotal = roundMoney(unitPrice * qty);
        subtotal = roundMoney(subtotal + lineTotal);

        productUpdates.push({
          id: snap.id,
          name: live.name,
          unit: live.unit,
          unitPrice,
          quantity: qty,
          lineTotal,
          newStock: roundQty(Math.max(0, live.stock - qty)),
          lowStockLimit: live.lowStockLimit,
        });
      }

      if (safeDiscountInput > subtotal) {
        throw new Error('Discount cannot exceed the bill subtotal.');
      }

      const finalDiscount = safeDiscountInput;
      const finalTotal = roundMoney(Math.max(0, subtotal - finalDiscount));

      // 3. ALL WRITES
      const billRef = doc(collection(db, 'bills'));
      const billDocData = {
        ownerId: uid,
        billNumber,
        customerName: safeCustomerName,
        customerPhone: safeCustomerPhone,
        paymentMethod,
        subtotal,
        discount: finalDiscount,
        total: finalTotal,
        itemCount: productUpdates.length,
        status: 'completed' as const,
        createdAt: serverTimestamp(),
      };
      tx.set(billRef, billDocData);

      const createdItems: BillItemRecord[] = [];
      const newlyLowStockProducts: CreatedBillResult['newlyLowStockProducts'] = [];

      for (const entry of productUpdates) {
        // Deduct stock atomically
        tx.update(doc(db, 'products', entry.id), {
          stock: entry.newStock,
          updatedAt: serverTimestamp(),
        });

        // Write immutable bill line item
        const itemRef = doc(collection(db, 'bills', billRef.id, 'items'));
        tx.set(itemRef, {
          ownerId: uid,
          productId: entry.id,
          productName: sanitizeText(entry.name, LIMITS.productNameMax),
          unit: entry.unit,
          unitPrice: entry.unitPrice,
          quantity: entry.quantity,
          lineTotal: entry.lineTotal,
          createdAt: serverTimestamp(),
        });

        createdItems.push({
          id: itemRef.id,
          ownerId: uid,
          productId: entry.id,
          productName: entry.name,
          unit: entry.unit,
          unitPrice: entry.unitPrice,
          quantity: entry.quantity,
          lineTotal: entry.lineTotal,
        });

        if (entry.newStock <= entry.lowStockLimit) {
          newlyLowStockProducts.push({
            name: entry.name,
            remainingStock: entry.newStock,
            unit: entry.unit,
            lowStockLimit: entry.lowStockLimit,
          });
        }
      }

      tx.update(storeRef, {
        nextBillNumber: nextNum + 1,
        updatedAt: serverTimestamp(),
      });

      return {
        bill: {
          id: billRef.id,
          ownerId: uid,
          billNumber,
          customerName: safeCustomerName,
          customerPhone: safeCustomerPhone,
          paymentMethod,
          subtotal,
          discount: finalDiscount,
          total: finalTotal,
          itemCount: productUpdates.length,
          status: 'completed',
        },
        items: createdItems,
        newlyLowStockProducts,
      };
    });
  } catch (error) {
    // Re-throw user-facing validation errors without mangling into JSON
    if (
      error instanceof Error &&
      !error.message.toLowerCase().includes('permission') &&
      !error.message.toLowerCase().includes('missing or insufficient')
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, 'bills');
  }
}

export async function fetchBillItems(uid: string, billId: string): Promise<BillItemRecord[]> {
  const path = `bills/${billId}/items`;
  try {
    const q = query(
      collection(db, 'bills', billId, 'items'),
      where('ownerId', '==', uid),
      limit(200),
    );
    const snap = await getDocs(q);
    const rows = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<BillItemRecord, 'id'>),
    }));
    rows.sort((a, b) => a.productName.localeCompare(b.productName));
    return rows;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function applyLowStockLimitToAll(
  productIds: string[],
  threshold: number,
): Promise<void> {
  if (!Number.isFinite(threshold) || threshold < 0 || threshold > LIMITS.lowStockLimitMax) {
    throw new Error(
      `Low-stock limit must be between 0 and ${LIMITS.lowStockLimitMax.toLocaleString('en-IN')}.`,
    );
  }
  if (productIds.length === 0) return;
  const path = 'products';
  try {
    const chunkSize = 400;
    for (let i = 0; i < productIds.length; i += chunkSize) {
      const batch = writeBatch(db);
      const slice = productIds.slice(i, i + chunkSize);
      for (const id of slice) {
        batch.update(doc(db, 'products', id), {
          lowStockLimit: roundQty(threshold),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function voidBillAndRestoreStock(
  uid: string,
  billId: string,
): Promise<{ restoredCount: number }> {
  const billItems = await fetchBillItems(uid, billId);
  const path = `bills/${billId}`;
  try {
    return await runTransaction(db, async (tx) => {
      const billRef = doc(db, 'bills', billId);
      const billSnap = await tx.get(billRef);
      if (!billSnap.exists()) {
        throw new Error('Bill not found.');
      }
      const billData = billSnap.data() as Omit<BillRecord, 'id'>;
      if (billData.ownerId !== uid) {
        throw new Error('Unauthorized bill access.');
      }
      if (billData.status === 'voided') {
        throw new Error('This bill has already been voided.');
      }

      // Read all referenced products before writing
      const productSnaps = await Promise.all(
        billItems.map((item) => tx.get(doc(db, 'products', item.productId))),
      );

      // Update bill status to voided (terminal state)
      tx.update(billRef, { status: 'voided' });

      // Restore stock for products that still exist
      let restoredCount = 0;
      for (let i = 0; i < billItems.length; i += 1) {
        const snap = productSnaps[i];
        const line = billItems[i];
        if (!snap.exists()) continue;
        const prod = snap.data() as Omit<Product, 'id'>;
        if (prod.ownerId !== uid) continue;
        const nextStock = roundQty(Math.min(LIMITS.stockMax, prod.stock + line.quantity));
        tx.update(doc(db, 'products', snap.id), {
          stock: nextStock,
          updatedAt: serverTimestamp(),
        });
        restoredCount += 1;
      }

      return { restoredCount };
    });
  } catch (error) {
    if (
      error instanceof Error &&
      !error.message.toLowerCase().includes('permission') &&
      !error.message.toLowerCase().includes('missing or insufficient')
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
