import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Minus,
  Plus,
  ReceiptText,
  Search,
  ShoppingBasket,
  Trash2,
} from 'lucide-react';
import { formatCurrency, formatQuantity, roundMoney, roundQty } from '../lib/format';
import {
  getStockHealth,
  PAYMENT_METHODS,
  PRODUCT_CATEGORIES,
  type CartItem,
  type PaymentMethod,
  type Product,
} from '../types';
import { LIMITS } from '../lib/validation';

interface BillingViewProps {
  products: Product[];
  loading: boolean;
  onCompleteBill: (payload: {
    items: CartItem[];
    customerName: string;
    customerPhone: string;
    paymentMethod: PaymentMethod;
    discount: number;
  }) => Promise<void>;
  onAddProduct: () => void;
}

export function BillingView({
  products,
  loading,
  onCompleteBill,
  onAddProduct,
}: BillingViewProps) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<string>('All');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Cash');
  const [discountInput, setDiscountInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (category !== 'All' && p.category !== category) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    });
  }, [products, search, category]);

  // Keep cart synced with live stock and prices
  const hydratedCart = useMemo(() => {
    return cart.map((item) => {
      const live = products.find((p) => p.id === item.productId);
      if (!live) return item;
      return {
        ...item,
        productName: live.name,
        unit: live.unit,
        unitPrice: live.price,
        availableStock: live.stock,
      };
    });
  }, [cart, products]);

  const subtotal = useMemo(
    () =>
      roundMoney(
        hydratedCart.reduce((sum, item) => sum + roundMoney(item.unitPrice * item.quantity), 0),
      ),
    [hydratedCart],
  );

  const rawDiscount = discountInput.trim() === '' ? 0 : Number(discountInput);
  const discountValid = Number.isFinite(rawDiscount) && rawDiscount >= 0 && rawDiscount <= subtotal;
  const discount = discountValid ? roundMoney(rawDiscount) : 0;
  const total = roundMoney(Math.max(0, subtotal - discount));

  function addToCart(product: Product) {
    setError(null);
    if (product.stock <= 0) {
      setError(`"${product.name}" is out of stock.`);
      return;
    }
    setCart((prev) => {
      const existing = prev.find((i) => i.productId === product.id);
      if (existing) {
        const nextQty = roundQty(existing.quantity + 1);
        if (nextQty > product.stock) {
          setError(
            `Only ${formatQuantity(product.stock)} ${product.unit} of "${product.name}" available in stock.`,
          );
          return prev;
        }
        return prev.map((i) => (i.productId === product.id ? { ...i, quantity: nextQty } : i));
      }
      const initialQty = Math.min(1, product.stock);
      return [
        ...prev,
        {
          productId: product.id,
          productName: product.name,
          unit: product.unit,
          unitPrice: product.price,
          quantity: roundQty(initialQty),
          availableStock: product.stock,
        },
      ];
    });
  }

  function updateItemQuantity(productId: string, nextVal: number) {
    setError(null);
    const live = products.find((p) => p.id === productId);
    const maxStock = live ? live.stock : 0;
    if (!Number.isFinite(nextVal) || nextVal <= 0) {
      setCart((prev) => prev.filter((i) => i.productId !== productId));
      return;
    }
    const clamped = roundQty(nextVal);
    if (clamped > maxStock) {
      setError(
        `Maximum available stock for "${live?.name ?? 'item'}" is ${formatQuantity(maxStock)} ${live?.unit ?? ''}.`,
      );
      setCart((prev) =>
        prev.map((i) => (i.productId === productId ? { ...i, quantity: roundQty(maxStock) } : i)),
      );
      return;
    }
    setCart((prev) =>
      prev.map((i) => (i.productId === productId ? { ...i, quantity: clamped } : i)),
    );
  }

  function removeFromCart(productId: string) {
    setError(null);
    setCart((prev) => prev.filter((i) => i.productId !== productId));
  }

  async function handleCheckout(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (hydratedCart.length === 0) {
      setError('Select at least one product to create a bill.');
      return;
    }
    if (!discountValid) {
      setError('Discount must be a positive number no larger than the subtotal.');
      return;
    }
    for (const item of hydratedCart) {
      const live = products.find((p) => p.id === item.productId);
      if (!live) {
        setError(`"${item.productName}" is no longer available in inventory.`);
        return;
      }
      if (item.quantity > live.stock) {
        setError(
          `Insufficient stock for "${live.name}". Available: ${formatQuantity(live.stock)} ${live.unit}.`,
        );
        return;
      }
    }

    setSubmitting(true);
    try {
      await onCompleteBill({
        items: hydratedCart,
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        paymentMethod,
        discount,
      });
      setCart([]);
      setCustomerName('');
      setCustomerPhone('');
      setDiscountInput('');
      setPaymentMethod('Cash');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to complete bill.');
    } finally {
      setSubmitting(false);
    }
  }

  const categories = ['All', ...PRODUCT_CATEGORIES];

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* Left: Product picker */}
      <section className="xl:col-span-7 bg-white border border-[#e2e6e3] rounded-xl overflow-hidden">
        <div className="p-4 border-b border-[#e8ece9] space-y-3">
          <div className="relative">
            <Search className="w-4 h-4 text-[#697770] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search products by name, code, or category..."
              className="w-full h-10 pl-9 pr-3 text-sm bg-[#fafbfa] border border-[#d6ddd8] rounded-lg text-[#16201b] placeholder:text-[#86948c] focus:outline-none focus:bg-white focus:border-[#156343] focus:ring-2 focus:ring-[#156343]/15"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  category === cat
                    ? 'bg-[#16201b] text-white'
                    : 'bg-[#f1f4f2] text-[#53615a] hover:text-[#16201b]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="p-6 space-y-3">
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="h-12 bg-[#f3f6f4] rounded-lg animate-pulse" />
            ))}
          </div>
        ) : products.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="text-sm font-medium text-[#16201b]">No products available to bill</p>
            <p className="text-xs text-[#697770] mt-1 mb-4">
              Add products to inventory first before creating customer bills.
            </p>
            <button
              type="button"
              onClick={onAddProduct}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#156343] rounded-lg hover:bg-[#104f35] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Product
            </button>
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="text-sm text-[#53615a]">No products match your search.</p>
          </div>
        ) : (
          <div className="divide-y divide-[#eff2f0] max-h-[62vh] overflow-y-auto">
            {filteredProducts.map((product) => {
              const health = getStockHealth(product.stock, product.lowStockLimit);
              const inCart = hydratedCart.find((i) => i.productId === product.id);
              const isOut = health === 'out';

              return (
                <div
                  key={product.id}
                  className="px-4 py-3 flex items-center justify-between gap-4 hover:bg-[#fafbfa] transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#16201b] truncate">{product.name}</p>
                    <p className="text-xs text-[#697770] mt-0.5 flex items-center gap-1.5 flex-wrap">
                      <span>{product.category}</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={`font-mono tabular-nums ${
                          isOut
                            ? 'text-[#b91c1c] font-medium'
                            : health === 'low'
                            ? 'text-[#b45309] font-medium'
                            : 'text-[#53615a]'
                        }`}
                      >
                        {formatQuantity(product.stock)} {product.unit} left
                      </span>
                      {health === 'low' && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 text-[#b45309] font-medium">
                            <AlertTriangle className="w-3 h-3" />
                            Low stock
                          </span>
                        </>
                      )}
                      {isOut && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#b91c1c] font-medium">Out of stock</span>
                        </>
                      )}
                    </p>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <div className="text-right">
                      <p className="font-mono text-sm font-semibold text-[#16201b] tabular-nums">
                        {formatCurrency(product.price)}
                      </p>
                      <p className="text-[11px] text-[#697770]">per {product.unit}</p>
                    </div>
                    <button
                      type="button"
                      disabled={isOut}
                      onClick={() => addToCart(product)}
                      className={`min-h-[36px] px-3 py-1.5 text-xs font-medium rounded-lg inline-flex items-center gap-1 transition-colors whitespace-nowrap cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                        inCart
                          ? 'bg-[#edf6f1] text-[#156343] border border-[#b9dbc8] hover:bg-[#dfefe6]'
                          : 'bg-[#156343] text-white hover:bg-[#104f35]'
                      }`}
                    >
                      <Plus className="w-3.5 h-3.5" />
                      {inCart ? `In bill (${formatQuantity(inCart.quantity)})` : 'Add'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Right: Current bill panel */}
      <section className="xl:col-span-5 bg-white border border-[#e2e6e3] rounded-xl overflow-hidden xl:sticky xl:top-20">
        <div className="px-5 py-4 border-b border-[#e8ece9] flex items-center justify-between">
          <div>
            <h2 className="font-display text-base font-semibold text-[#16201b]">Current Bill</h2>
            <p className="text-xs text-[#697770] mt-0.5 tabular-nums">
              {hydratedCart.length} {hydratedCart.length === 1 ? 'item' : 'items'} selected · stock deducts on submit
            </p>
          </div>
          {hydratedCart.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setCart([]);
                setError(null);
              }}
              className="text-xs font-medium text-[#697770] hover:text-[#b91c1c] cursor-pointer whitespace-nowrap"
            >
              Clear
            </button>
          )}
        </div>

        <form onSubmit={handleCheckout} className="p-5 space-y-4">
          {error && (
            <div className="rounded-lg border border-[#fecaca] bg-[#fef2f2] px-3.5 py-2.5 text-xs text-[#b91c1c]">
              {error}
            </div>
          )}

          {hydratedCart.length === 0 ? (
            <div className="py-8 text-center border border-dashed border-[#d6ddd8] rounded-lg">
              <ShoppingBasket className="w-6 h-6 text-[#86948c] mx-auto mb-2" />
              <p className="text-sm font-medium text-[#37443d]">Bill is empty</p>
              <p className="text-xs text-[#697770] mt-0.5">
                Click &ldquo;Add&rdquo; next to any product on the left.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#eff2f0] max-h-[260px] overflow-y-auto pr-1">
              {hydratedCart.map((item) => {
                const lineTotal = roundMoney(item.unitPrice * item.quantity);
                const willBeLow = (() => {
                  const live = products.find((p) => p.id === item.productId);
                  if (!live) return false;
                  return roundQty(live.stock - item.quantity) <= live.lowStockLimit;
                })();

                return (
                  <div key={item.productId} className="py-3 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#16201b] leading-snug truncate">
                          {item.productName}
                        </p>
                        <p className="text-[11px] text-[#697770] font-mono tabular-nums mt-0.5">
                          {formatCurrency(item.unitPrice)} / {item.unit} · {formatQuantity(item.availableStock)} in stock
                        </p>
                      </div>
                      <span className="font-mono text-sm font-semibold text-[#16201b] tabular-nums shrink-0">
                        {formatCurrency(lineTotal)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <div className="inline-flex items-center border border-[#d6ddd8] rounded-md overflow-hidden">
                        <button
                          type="button"
                          aria-label={`Decrease quantity for ${item.productName}`}
                          onClick={() => updateItemQuantity(item.productId, item.quantity - 1)}
                          className="w-8 h-8 inline-flex items-center justify-center text-[#37443d] hover:bg-[#f1f4f2] cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <input
                          type="number"
                          step="0.1"
                          min="0.01"
                          max={item.availableStock}
                          value={item.quantity}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            if (e.target.value === '') return;
                            updateItemQuantity(item.productId, val);
                          }}
                          aria-label={`Quantity for ${item.productName}`}
                          className="w-16 h-8 text-center text-xs font-mono tabular-nums bg-white border-x border-[#e2e6e3] text-[#16201b] focus:outline-none"
                        />
                        <button
                          type="button"
                          aria-label={`Increase quantity for ${item.productName}`}
                          onClick={() => updateItemQuantity(item.productId, item.quantity + 1)}
                          className="w-8 h-8 inline-flex items-center justify-center text-[#37443d] hover:bg-[#f1f4f2] cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="flex items-center gap-2">
                        {willBeLow && (
                          <span className="text-[11px] font-medium text-[#b45309] inline-flex items-center gap-1">
                            <AlertTriangle className="w-3 h-3" />
                            Hits low limit
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => removeFromCart(item.productId)}
                          aria-label={`Remove ${item.productName}`}
                          className="w-8 h-8 inline-flex items-center justify-center rounded-md text-[#86948c] hover:text-[#b91c1c] hover:bg-[#fef2f2] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Customer & payment */}
          <div className="pt-3 border-t border-[#e8ece9] space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="bill-customer" className="block text-[11px] font-medium text-[#53615a] mb-1">
                  Customer Name (Optional)
                </label>
                <input
                  id="bill-customer"
                  type="text"
                  maxLength={LIMITS.customerNameMax}
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Walk-in customer"
                  className="w-full h-9 px-3 text-xs bg-white border border-[#d6ddd8] rounded-lg text-[#16201b] placeholder:text-[#86948c] focus:outline-none focus:border-[#156343]"
                />
              </div>
              <div>
                <label htmlFor="bill-phone" className="block text-[11px] font-medium text-[#53615a] mb-1">
                  Phone (Optional)
                </label>
                <input
                  id="bill-phone"
                  type="tel"
                  maxLength={LIMITS.customerPhoneMax}
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="98400 XXXXX"
                  className="w-full h-9 px-3 text-xs font-mono bg-white border border-[#d6ddd8] rounded-lg text-[#16201b] placeholder:text-[#86948c] focus:outline-none focus:border-[#156343]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
              <div>
                <span className="block text-[11px] font-medium text-[#53615a] mb-1">Payment Mode</span>
                <div className="grid grid-cols-4 gap-1 p-1 bg-[#f1f4f2] rounded-lg">
                  {PAYMENT_METHODS.map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setPaymentMethod(mode)}
                      className={`py-1.5 text-[11px] font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                        paymentMethod === mode
                          ? 'bg-white text-[#16201b] shadow-xs'
                          : 'text-[#53615a] hover:text-[#16201b]'
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label htmlFor="bill-discount" className="block text-[11px] font-medium text-[#53615a] mb-1">
                  Discount (₹)
                </label>
                <input
                  id="bill-discount"
                  type="number"
                  step="0.01"
                  min="0"
                  max={subtotal}
                  value={discountInput}
                  onChange={(e) => setDiscountInput(e.target.value)}
                  placeholder="0.00"
                  className="w-full h-9 px-3 text-xs font-mono tabular-nums bg-white border border-[#d6ddd8] rounded-lg text-[#16201b] placeholder:text-[#86948c] focus:outline-none focus:border-[#156343]"
                />
              </div>
            </div>
          </div>

          {/* Totals */}
          <div className="pt-3 border-t border-[#e8ece9] space-y-1.5 text-sm">
            <div className="flex items-center justify-between text-xs text-[#53615a]">
              <span>Subtotal</span>
              <span className="font-mono tabular-nums">{formatCurrency(subtotal)}</span>
            </div>
            {discount > 0 && (
              <div className="flex items-center justify-between text-xs text-[#156343]">
                <span>Discount</span>
                <span className="font-mono tabular-nums">-{formatCurrency(discount)}</span>
              </div>
            )}
            <div className="flex items-center justify-between text-base font-semibold text-[#16201b] pt-2 border-t border-[#eff2f0]">
              <span>Total Payable</span>
              <span className="font-mono tabular-nums">{formatCurrency(total)}</span>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting || hydratedCart.length === 0}
            className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#156343] rounded-lg hover:bg-[#104f35] disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
          >
            <ReceiptText className="w-4 h-4" />
            {submitting ? 'Completing bill...' : 'Complete Bill & Deduct Stock'}
          </button>
        </form>
      </section>
    </div>
  );
}
