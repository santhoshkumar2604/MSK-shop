import { useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { collection, doc, limit, onSnapshot, query, where } from 'firebase/firestore';
import {
  AlertTriangle,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Plus,
  ReceiptText,
  Settings,
  X,
} from 'lucide-react';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  testConnection,
} from './lib/firebase';
import { formatQuantity, roundQty } from './lib/format';
import {
  addProduct,
  adjustProductStock,
  applyLowStockLimitToAll,
  createBillTransaction,
  deleteProduct,
  ensureStore,
  fetchBillItems,
  seedStarterInventory,
  updateProduct,
  updateStoreSettings,
  voidBillAndRestoreStock,
} from './lib/storeService';
import {
  getStockHealth,
  type BillItemRecord,
  type BillRecord,
  type CartItem,
  type NavTab,
  type PaymentMethod,
  type Product,
  type ProductFormInput,
  type StoreSettings,
} from './types';
import { SignInScreen } from './components/SignInScreen';
import { OverviewView } from './components/OverviewView';
import { BillingView } from './components/BillingView';
import { InventoryView } from './components/InventoryView';
import { AlertsView } from './components/AlertsView';
import { BillsHistoryView } from './components/BillsHistoryView';
import { SettingsView } from './components/SettingsView';
import { ProductModal } from './components/ProductModal';
import { ReceiptModal } from './components/ReceiptModal';

interface ToastState {
  id: number;
  kind: 'success' | 'warning' | 'error';
  message: string;
}

const NAV_ITEMS: Array<{ id: NavTab; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'billing', label: 'Billing', icon: ReceiptText },
  { id: 'inventory', label: 'Inventory', icon: Package },
  { id: 'alerts', label: 'Alerts', icon: AlertTriangle },
  { id: 'bills', label: 'Bill History', icon: History },
  { id: 'settings', label: 'Settings', icon: Settings },
];

const VIEW_TITLES: Record<NavTab, { title: string; subtitle: string }> = {
  overview: { title: 'Overview', subtitle: 'Daily sales snapshot and stock health' },
  billing: { title: 'Billing', subtitle: 'Create customer bills with automatic stock deduction' },
  inventory: { title: 'Inventory', subtitle: 'Manage products, prices, stock levels, and limits' },
  alerts: { title: 'Low-Stock Alerts', subtitle: 'Items at or below their reorder limit' },
  bills: { title: 'Bill History', subtitle: 'Review receipts, print bills, or void entries' },
  settings: { title: 'Settings', subtitle: 'Store details and default alert limit' },
};

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [store, setStore] = useState<StoreSettings | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [bills, setBills] = useState<BillRecord[]>([]);
  const [dataLoading, setDataLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);

  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [dismissAlertBanner, setDismissAlertBanner] = useState(false);

  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);

  const [receiptOpen, setReceiptOpen] = useState(false);
  const [activeBill, setActiveBill] = useState<BillRecord | null>(null);
  const [activeBillItems, setActiveBillItems] = useState<BillItemRecord[]>([]);
  const [loadingBillItems, setLoadingBillItems] = useState(false);
  const [newlyLowStock, setNewlyLowStock] = useState<
    Array<{ name: string; remainingStock: number; unit: string; lowStockLimit: number }>
  >([]);
  const [voidingBill, setVoidingBill] = useState(false);

  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  function showToast(kind: ToastState['kind'], message: string) {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    setToast({ id: Date.now(), kind, message });
    toastTimerRef.current = window.setTimeout(() => setToast(null), 4500);
  }

  // Test Firestore connectivity once on boot
  useEffect(() => {
    void testConnection();
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setStore(null);
        setProducts([]);
        setBills([]);
        setDataLoading(false);
      }
    });
    return unsub;
  }, []);

  const uid = user?.uid ?? null;

  // Ensure store doc exists & attach scoped live listeners once authenticated
  useEffect(() => {
    if (!authReady || !uid) return;
    let active = true;
    setDataLoading(true);

    void ensureStore(uid).then((data) => {
      if (active) setStore(data);
    }).catch((err) => {
      console.error('Store init error:', err);
    });

    const storeRef = doc(db, 'stores', uid);
    const unsubStore = onSnapshot(
      storeRef,
      (snap) => {
        if (snap.exists()) {
          setStore(snap.data() as StoreSettings);
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, `stores/${uid}`);
      },
    );

    const productsQuery = query(
      collection(db, 'products'),
      where('ownerId', '==', uid),
      limit(300),
    );
    const unsubProducts = onSnapshot(
      productsQuery,
      (snap) => {
        const list: Product[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Product, 'id'>),
        }));
        list.sort((a, b) => a.name.localeCompare(b.name));
        setProducts(list);
        setDataLoading(false);
      },
      (error) => {
        setDataLoading(false);
        handleFirestoreError(error, OperationType.LIST, 'products');
      },
    );

    const billsQuery = query(
      collection(db, 'bills'),
      where('ownerId', '==', uid),
      limit(150),
    );
    const unsubBills = onSnapshot(
      billsQuery,
      (snap) => {
        const list: BillRecord[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<BillRecord, 'id'>),
        }));
        list.sort((a, b) => {
          const at = a.createdAt?.toMillis() ?? Date.now();
          const bt = b.createdAt?.toMillis() ?? Date.now();
          return bt - at;
        });
        setBills(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'bills');
      },
    );

    return () => {
      active = false;
      unsubStore();
      unsubProducts();
      unsubBills();
    };
  }, [authReady, uid]);

  const lowStockCount = useMemo(
    () => products.filter((p) => getStockHealth(p.stock, p.lowStockLimit) !== 'healthy').length,
    [products],
  );

  const outStockCount = useMemo(
    () => products.filter((p) => p.stock <= 0).length,
    [products],
  );

  async function handleSignIn() {
    setAuthError(null);
    setAuthLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? err.message.replace(/^Firebase:\s*/i, '')
          : 'Sign-in was canceled or failed.',
      );
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleSignOut() {
    await signOut(auth);
    setActiveTab('overview');
    setMobileNavOpen(false);
    setDismissAlertBanner(false);
  }

  function openAddProductModal() {
    setEditingProduct(null);
    setProductModalOpen(true);
  }

  function openEditProductModal(product: Product) {
    setEditingProduct(product);
    setProductModalOpen(true);
  }

  async function handleSaveProduct(input: ProductFormInput, editingId: string | null) {
    if (!uid) return;
    if (editingId) {
      await updateProduct(editingId, input);
      showToast('success', `Updated "${input.name}".`);
    } else {
      await addProduct(uid, input);
      showToast('success', `Added "${input.name}" to inventory.`);
    }
  }

  async function handleDeleteProduct(productId: string) {
    const target = products.find((p) => p.id === productId);
    await deleteProduct(productId);
    showToast('success', `Deleted "${target?.name ?? 'product'}" from inventory.`);
  }

  async function handleQuickRestock(product: Product, addQty: number) {
    const nextStock = roundQty(product.stock + addQty);
    await adjustProductStock(product.id, nextStock);
    showToast(
      'success',
      `Added ${formatQuantity(addQty)} ${product.unit} to "${product.name}". Now ${formatQuantity(nextStock)} ${product.unit}.`,
    );
  }

  async function handleSeedStarter() {
    if (!uid) return;
    setSeeding(true);
    try {
      const count = await seedStarterInventory(uid);
      showToast('success', `Loaded ${count} starter grocery items for MSK Malligai Kadai.`);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Unable to load starter items.');
    } finally {
      setSeeding(false);
    }
  }

  async function handleCompleteBill(payload: {
    items: CartItem[];
    customerName: string;
    customerPhone: string;
    paymentMethod: PaymentMethod;
    discount: number;
  }) {
    if (!uid) return;
    const result = await createBillTransaction({ uid, ...payload });
    setActiveBill({
      ...result.bill,
      createdAt: bills.find((b) => b.id === result.bill.id)?.createdAt ?? null,
    });
    setActiveBillItems(result.items);
    setNewlyLowStock(result.newlyLowStockProducts);
    setLoadingBillItems(false);
    setReceiptOpen(true);

    if (result.newlyLowStockProducts.length > 0) {
      setDismissAlertBanner(false);
      showToast(
        'warning',
        `Bill ${result.bill.billNumber} saved. ${result.newlyLowStockProducts.length} ${
          result.newlyLowStockProducts.length === 1 ? 'item dropped' : 'items dropped'
        } below alert limit.`,
      );
    } else {
      showToast(
        'success',
        `Bill ${result.bill.billNumber} completed and stock deducted.`,
      );
    }
  }

  async function handleOpenBill(bill: BillRecord) {
    if (!uid) return;
    setActiveBill(bill);
    setActiveBillItems([]);
    setNewlyLowStock([]);
    setReceiptOpen(true);
    setLoadingBillItems(true);
    try {
      const items = await fetchBillItems(uid, bill.id);
      setActiveBillItems(items);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Could not load bill items.');
    } finally {
      setLoadingBillItems(false);
    }
  }

  async function handleVoidBill(billId: string) {
    if (!uid) return;
    setVoidingBill(true);
    try {
      const { restoredCount } = await voidBillAndRestoreStock(uid, billId);
      setActiveBill((prev) => (prev && prev.id === billId ? { ...prev, status: 'voided' } : prev));
      showToast(
        'success',
        `Bill voided and stock restored for ${restoredCount} ${
          restoredCount === 1 ? 'product' : 'products'
        }.`,
      );
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Unable to void bill.');
    } finally {
      setVoidingBill(false);
    }
  }

  async function handleSaveSettings(input: {
    storeName: string;
    address: string;
    phone: string;
    defaultLowStockThreshold: number;
  }) {
    if (!uid) return;
    await updateStoreSettings(uid, input);
    showToast('success', 'Store settings updated.');
  }

  async function handleApplyDefaultToAll(threshold: number) {
    const ids = products.map((p) => p.id);
    await applyLowStockLimitToAll(ids, threshold);
    showToast('success', `Applied alert limit ${threshold} to all ${ids.length} products.`);
  }

  // Loading auth gate
  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#f6f7f6] flex items-center justify-center p-6">
        <div className="text-center">
          <p className="font-display text-xl font-semibold text-[#16201b]">MSK Malligai Kadai</p>
          <p className="text-xs text-[#697770] mt-1">Loading workspace...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <SignInScreen onSignIn={handleSignIn} loading={authLoading} error={authError} />;
  }

  const displayStoreName = store?.storeName || 'MSK Malligai Kadai';
  const viewInfo = VIEW_TITLES[activeTab];

  const primaryHeaderAction =
    activeTab === 'inventory' ? (
      <button
        type="button"
        onClick={openAddProductModal}
        className="h-9 inline-flex items-center gap-1.5 px-3.5 text-xs font-medium text-white bg-[#156343] rounded-lg hover:bg-[#104f35] transition-colors cursor-pointer whitespace-nowrap shrink-0"
      >
        <Plus className="w-3.5 h-3.5" />
        Add Product
      </button>
    ) : activeTab === 'billing' ? (
      <button
        type="button"
        onClick={openAddProductModal}
        className="h-9 inline-flex items-center gap-1.5 px-3.5 text-xs font-medium text-[#16201b] bg-white border border-[#d6ddd8] rounded-lg hover:bg-[#f4f6f4] transition-colors cursor-pointer whitespace-nowrap shrink-0"
      >
        <Plus className="w-3.5 h-3.5" />
        Add Product
      </button>
    ) : (
      <button
        type="button"
        onClick={() => setActiveTab('billing')}
        className="h-9 inline-flex items-center gap-1.5 px-3.5 text-xs font-medium text-white bg-[#156343] rounded-lg hover:bg-[#104f35] transition-colors cursor-pointer whitespace-nowrap shrink-0"
      >
        <ReceiptText className="w-3.5 h-3.5" />
        New Bill
      </button>
    );

  return (
    <div className="min-h-screen bg-[#f6f7f6] text-[#16201b] flex">
      {/* Desktop sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-60 lg:fixed lg:inset-y-0 bg-white border-r border-[#e2e6e3] z-30">
        <div className="h-16 px-5 flex items-center border-b border-[#e8ece9]">
          <button
            type="button"
            onClick={() => setActiveTab('overview')}
            className="font-display text-base font-bold tracking-tight text-[#16201b] truncate cursor-pointer text-left"
          >
            {displayStoreName}
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1" aria-label="Primary navigation">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const isActive = activeTab === id;
            const showAlertCount = id === 'alerts' && lowStockCount > 0;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`w-full h-10 px-3 rounded-lg flex items-center justify-between text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  isActive
                    ? 'bg-[#edf6f1] text-[#156343]'
                    : 'text-[#4c5b53] hover:bg-[#f4f6f4] hover:text-[#16201b]'
                }`}
              >
                <span className="inline-flex items-center gap-2.5 truncate">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{label}</span>
                </span>
                {showAlertCount && (
                  <span
                    className={`font-mono text-xs font-semibold tabular-nums ${
                      outStockCount > 0 ? 'text-[#b91c1c]' : 'text-[#b45309]'
                    }`}
                  >
                    {lowStockCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#e8ece9] space-y-3">
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#16201b] truncate">
              {user.displayName || 'Store Operator'}
            </p>
            <p className="text-[11px] text-[#697770] truncate">{user.email}</p>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            className="w-full h-9 px-3 rounded-lg border border-[#e2e6e3] text-xs font-medium text-[#53615a] hover:text-[#16201b] hover:bg-[#f4f6f4] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Mobile navigation drawer */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden bg-[#0e1712]/45 flex"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileNavOpen(false);
          }}
        >
          <aside className="w-64 max-w-[82vw] bg-white h-full border-r border-[#e2e6e3] flex flex-col">
            <div className="h-14 px-4 flex items-center justify-between border-b border-[#e8ece9]">
              <span className="font-display text-base font-bold text-[#16201b] truncate">
                {displayStoreName}
              </span>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                aria-label="Close navigation"
                className="w-9 h-9 inline-flex items-center justify-center rounded-lg text-[#53615a] hover:bg-[#f1f4f2] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 space-y-1">
              {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
                const isActive = activeTab === id;
                const showAlertCount = id === 'alerts' && lowStockCount > 0;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setActiveTab(id);
                      setMobileNavOpen(false);
                    }}
                    className={`w-full h-11 px-3 rounded-lg flex items-center justify-between text-sm font-medium transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[#edf6f1] text-[#156343]'
                        : 'text-[#4c5b53] hover:bg-[#f4f6f4] hover:text-[#16201b]'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2.5">
                      <Icon className="w-4 h-4" />
                      <span>{label}</span>
                    </span>
                    {showAlertCount && (
                      <span
                        className={`font-mono text-xs font-semibold tabular-nums ${
                          outStockCount > 0 ? 'text-[#b91c1c]' : 'text-[#b45309]'
                        }`}
                      >
                        {lowStockCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-[#e8ece9] space-y-2">
              <p className="text-xs text-[#697770] truncate">{user.email}</p>
              <button
                type="button"
                onClick={handleSignOut}
                className="w-full h-10 rounded-lg border border-[#e2e6e3] text-xs font-medium text-[#53615a] hover:bg-[#f4f6f4] inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main workspace */}
      <div className="flex-1 lg:pl-60 min-w-0 flex flex-col">
        {/* Top bar */}
        <header className="sticky top-0 z-20 h-14 lg:h-16 bg-white/95 backdrop-blur-xs border-b border-[#e2e6e3] px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open menu"
              className="lg:hidden w-9 h-9 inline-flex items-center justify-center rounded-lg text-[#37443d] hover:bg-[#f1f4f2] shrink-0 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="font-display text-base lg:text-lg font-semibold text-[#16201b] truncate leading-tight">
                {viewInfo.title}
              </h1>
              <p className="hidden sm:block text-xs text-[#697770] truncate">
                {viewInfo.subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">{primaryHeaderAction}</div>
        </header>

        {/* Content */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1400px] w-full mx-auto space-y-5">
          {/* Persistent low-stock notification banner */}
          {lowStockCount > 0 && activeTab !== 'alerts' && !dismissAlertBanner && (
            <div className="rounded-xl border border-[#fde68a] bg-[#fffbeb] px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
              <div className="flex items-center gap-2.5 text-xs sm:text-sm text-[#92400e]">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>
                  <strong className="font-semibold tabular-nums">{lowStockCount}</strong>{' '}
                  {lowStockCount === 1 ? 'product is' : 'products are'} at or below the low-stock alert limit
                  {outStockCount > 0 ? ` (${outStockCount} out of stock)` : ''}.
                </span>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => setActiveTab('alerts')}
                  className="text-xs font-semibold text-[#92400e] underline underline-offset-2 hover:text-[#78350f] cursor-pointer whitespace-nowrap"
                >
                  Review Alerts
                </button>
                <button
                  type="button"
                  onClick={() => setDismissAlertBanner(true)}
                  aria-label="Dismiss low-stock notification"
                  className="w-7 h-7 inline-flex items-center justify-center rounded-md text-[#b45309] hover:bg-[#fef3c7] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {activeTab === 'overview' && (
            <OverviewView
              products={products}
              bills={bills}
              loading={dataLoading}
              seeding={seeding}
              onNavigate={setActiveTab}
              onAddProduct={openAddProductModal}
              onSeedStarter={handleSeedStarter}
              onQuickRestock={handleQuickRestock}
              onOpenBill={handleOpenBill}
            />
          )}

          {activeTab === 'billing' && (
            <BillingView
              products={products}
              loading={dataLoading}
              onCompleteBill={handleCompleteBill}
              onAddProduct={openAddProductModal}
            />
          )}

          {activeTab === 'inventory' && (
            <InventoryView
              products={products}
              loading={dataLoading}
              onAddProduct={openAddProductModal}
              onEditProduct={openEditProductModal}
              onDeleteProduct={handleDeleteProduct}
              onQuickRestock={handleQuickRestock}
            />
          )}

          {activeTab === 'alerts' && (
            <AlertsView
              products={products}
              defaultLowStockThreshold={store?.defaultLowStockThreshold ?? 10}
              onQuickRestock={handleQuickRestock}
              onEditProduct={openEditProductModal}
              onOpenSettings={() => setActiveTab('settings')}
            />
          )}

          {activeTab === 'bills' && (
            <BillsHistoryView
              bills={bills}
              loading={dataLoading}
              onOpenBill={handleOpenBill}
              onStartBilling={() => setActiveTab('billing')}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsView
              store={store}
              productCount={products.length}
              onSaveSettings={handleSaveSettings}
              onApplyDefaultToAll={handleApplyDefaultToAll}
            />
          )}
        </main>
      </div>

      {/* Modals */}
      <ProductModal
        isOpen={productModalOpen}
        editingProduct={editingProduct}
        defaultLowStockThreshold={store?.defaultLowStockThreshold ?? 10}
        onClose={() => setProductModalOpen(false)}
        onSubmit={handleSaveProduct}
      />

      <ReceiptModal
        isOpen={receiptOpen}
        bill={activeBill}
        items={activeBillItems}
        store={store}
        loadingItems={loadingBillItems}
        newlyLowStock={newlyLowStock}
        onClose={() => setReceiptOpen(false)}
        onVoidBill={handleVoidBill}
        voiding={voidingBill}
      />

      {/* Subtle toast feedback */}
      {toast && (
        <div
          key={toast.id}
          role="status"
          className={`fixed bottom-4 right-4 z-50 max-w-sm rounded-lg border px-4 py-3 text-xs font-medium shadow-md flex items-center justify-between gap-3 ${
            toast.kind === 'error'
              ? 'bg-[#fef2f2] border-[#fecaca] text-[#b91c1c]'
              : toast.kind === 'warning'
              ? 'bg-[#fffbeb] border-[#fde68a] text-[#92400e]'
              : 'bg-[#16201b] border-[#16201b] text-white'
          }`}
        >
          <span>{toast.message}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Close message"
            className="opacity-70 hover:opacity-100 cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
