import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  ListPlus,
  PackagePlus,
  Plus,
  ReceiptText,
} from 'lucide-react';
import { formatCurrency, formatQuantity, formatShortDate, isSameLocalDay } from '../lib/format';
import { getStockHealth, type BillRecord, type NavTab, type Product } from '../types';

interface OverviewViewProps {
  products: Product[];
  bills: BillRecord[];
  loading: boolean;
  seeding: boolean;
  onNavigate: (tab: NavTab) => void;
  onAddProduct: () => void;
  onSeedStarter: () => Promise<void>;
  onQuickRestock: (product: Product, addQty: number) => Promise<void>;
  onOpenBill: (bill: BillRecord) => void;
}

export function OverviewView({
  products,
  bills,
  loading,
  seeding,
  onNavigate,
  onAddProduct,
  onSeedStarter,
  onQuickRestock,
  onOpenBill,
}: OverviewViewProps) {
  const todayBills = bills.filter((b) => b.status === 'completed' && isSameLocalDay(b.createdAt));
  const todayRevenue = todayBills.reduce((sum, b) => sum + b.total, 0);
  const inventoryValue = products.reduce((sum, p) => sum + p.price * p.stock, 0);

  const attentionProducts = products
    .filter((p) => getStockHealth(p.stock, p.lowStockLimit) !== 'healthy')
    .sort((a, b) => a.stock - a.lowStockLimit - (b.stock - b.lowStockLimit));

  const outCount = attentionProducts.filter((p) => p.stock <= 0).length;
  const lowCount = attentionProducts.length - outCount;

  const recentBills = bills.slice(0, 6);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-24 bg-white border border-[#e2e6e3] rounded-xl animate-pulse" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 h-72 bg-white border border-[#e2e6e3] rounded-xl animate-pulse" />
          <div className="lg:col-span-5 h-72 bg-white border border-[#e2e6e3] rounded-xl animate-pulse" />
        </div>
      </div>
    );
  }

  if (products.length === 0) {
    return (
      <div className="bg-white border border-[#e2e6e3] rounded-xl p-8 sm:p-12 text-center max-w-2xl mx-auto mt-6">
        <div className="mx-auto w-12 h-12 rounded-xl bg-[#edf6f1] text-[#156343] flex items-center justify-center mb-4">
          <PackagePlus className="w-6 h-6" />
        </div>
        <h2 className="font-display text-2xl font-semibold text-[#16201b] tracking-tight">
          Stock your MSK Malligai Kadai shelf
        </h2>
        <p className="mt-2 text-sm text-[#53615a] max-w-md mx-auto leading-relaxed">
          Start by adding your first grocery product, or load 10 common South Indian pantry items so you can test billing, automatic stock deduction, and low-stock alerts immediately.
        </p>
        <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-3">
          <button
            type="button"
            onClick={onAddProduct}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#156343] rounded-lg hover:bg-[#104f35] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Add First Product
          </button>
          <button
            type="button"
            onClick={onSeedStarter}
            disabled={seeding}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-[#16201b] bg-white border border-[#d6ddd8] rounded-lg hover:bg-[#f4f6f4] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
          >
            <ListPlus className="w-4 h-4 text-[#156343]" />
            {seeding ? 'Loading groceries...' : 'Load 10 Starter Groceries'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* KPI strip: single-elevation hairline cards, tabular figures */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-[#e2e6e3] rounded-xl p-5">
          <p className="text-xs font-medium text-[#53615a]">Today&apos;s Sales</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-[#16201b] tabular-nums">
            {formatCurrency(todayRevenue)}
          </p>
          <p className="mt-1 text-xs text-[#697770] tabular-nums">
            {todayBills.length} {todayBills.length === 1 ? 'bill' : 'bills'} completed today
          </p>
        </div>

        <div className="bg-white border border-[#e2e6e3] rounded-xl p-5">
          <p className="text-xs font-medium text-[#53615a]">Active Products</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-[#16201b] tabular-nums">
            {products.length}
          </p>
          <p className="mt-1 text-xs text-[#697770] tabular-nums">
            Stock value {formatCurrency(inventoryValue)}
          </p>
        </div>

        <div className="bg-white border border-[#e2e6e3] rounded-xl p-5">
          <p className="text-xs font-medium text-[#53615a]">Low-Stock Alerts</p>
          <p
            className={`mt-2 font-mono text-2xl font-semibold tabular-nums ${
              attentionProducts.length > 0 ? 'text-[#b45309]' : 'text-[#156343]'
            }`}
          >
            {attentionProducts.length}
          </p>
          <p className="mt-1 text-xs text-[#697770] tabular-nums">
            {outCount} out · {lowCount} running low
          </p>
        </div>

        <div className="bg-white border border-[#e2e6e3] rounded-xl p-5 flex flex-col justify-between">
          <div>
            <p className="text-xs font-medium text-[#53615a]">Quick Counter Action</p>
            <p className="mt-1.5 text-xs text-[#697770] leading-relaxed">
              Create a customer bill and deduct sold stock automatically.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('billing')}
            className="mt-3 w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#156343] rounded-lg hover:bg-[#104f35] transition-colors cursor-pointer whitespace-nowrap"
          >
            <ReceiptText className="w-4 h-4" />
            New Bill
          </button>
        </div>
      </div>

      {/* Main 2-column content */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Low-stock priority list */}
        <section className="lg:col-span-7 bg-white border border-[#e2e6e3] rounded-xl overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-[#e8ece9]">
            <div>
              <h2 className="font-display text-base font-semibold text-[#16201b]">
                Items Needing Attention
              </h2>
              <p className="text-xs text-[#697770] mt-0.5">
                Products at or below their configured low-stock alert limit.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('alerts')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#156343] hover:text-[#104f35] cursor-pointer whitespace-nowrap shrink-0"
            >
              View all
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {attentionProducts.length === 0 ? (
            <div className="px-5 py-10 text-center">
              <p className="text-sm font-medium text-[#16201b]">All shelves are stocked</p>
              <p className="text-xs text-[#697770] mt-1">
                Every product is currently above its low-stock alert limit.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#e8ece9] text-[11px] font-medium text-[#53615a]">
                    <th className="py-2.5 px-5">Product</th>
                    <th className="py-2.5 px-3 text-right">Stock</th>
                    <th className="py-2.5 px-3 text-right">Limit</th>
                    <th className="py-2.5 px-5 text-right">Restock</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#eff2f0] text-sm">
                  {attentionProducts.slice(0, 6).map((p) => {
                    const isOut = p.stock <= 0;
                    const suggestQty = Math.max(10, Math.ceil(p.lowStockLimit * 2 - p.stock));
                    return (
                      <tr key={p.id} className="hover:bg-[#fafbfa] transition-colors">
                        <td className="py-3 px-5">
                          <p className="font-medium text-[#16201b] leading-snug">{p.name}</p>
                          <p className="text-xs text-[#697770] mt-0.5 flex items-center gap-1.5">
                            <span
                              className={`inline-flex items-center gap-1 font-medium ${
                                isOut ? 'text-[#b91c1c]' : 'text-[#b45309]'
                              }`}
                            >
                              <AlertTriangle className="w-3 h-3" />
                              {isOut ? 'Out of stock' : 'Low stock'}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{p.category}</span>
                          </p>
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums font-medium text-[#16201b] whitespace-nowrap">
                          {formatQuantity(p.stock)} {p.unit}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-[#697770] whitespace-nowrap">
                          {formatQuantity(p.lowStockLimit)} {p.unit}
                        </td>
                        <td className="py-3 px-5 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => onQuickRestock(p, suggestQty)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#156343] border border-[#cde3d7] bg-[#f4faf6] rounded-md hover:bg-[#e7f4ec] transition-colors cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                            +{suggestQty} {p.unit}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Recent bills */}
        <section className="lg:col-span-5 bg-white border border-[#e2e6e3] rounded-xl overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-[#e8ece9]">
            <div>
              <h2 className="font-display text-base font-semibold text-[#16201b]">Recent Bills</h2>
              <p className="text-xs text-[#697770] mt-0.5">Latest counter checkouts.</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('bills')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#156343] hover:text-[#104f35] cursor-pointer whitespace-nowrap shrink-0"
            >
              History
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {recentBills.length === 0 ? (
            <div className="px-5 py-10 text-center">
              <p className="text-sm font-medium text-[#16201b]">No bills yet</p>
              <p className="text-xs text-[#697770] mt-1">
                Complete your first bill to see it logged here.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#eff2f0]">
              {recentBills.map((bill) => (
                <button
                  key={bill.id}
                  type="button"
                  onClick={() => onOpenBill(bill)}
                  className="w-full px-5 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[#fafbfa] transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#16201b] flex items-center gap-2">
                      <span className="font-mono tabular-nums">{bill.billNumber}</span>
                      {bill.status === 'voided' && (
                        <span className="text-[11px] font-medium text-[#b91c1c]">Voided</span>
                      )}
                    </p>
                    <p className="text-xs text-[#697770] truncate mt-0.5">
                      {bill.customerName || 'Walk-in customer'} · {bill.itemCount}{' '}
                      {bill.itemCount === 1 ? 'item' : 'items'} · {bill.paymentMethod} ·{' '}
                      {formatShortDate(bill.createdAt)}
                    </p>
                  </div>
                  <span
                    className={`font-mono text-sm font-semibold tabular-nums shrink-0 ${
                      bill.status === 'voided' ? 'text-[#86948c] line-through' : 'text-[#16201b]'
                    }`}
                  >
                    {formatCurrency(bill.total)}
                  </span>
                </button>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
