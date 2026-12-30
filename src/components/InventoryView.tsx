import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Pencil,
  Plus,
  Search,
  Trash2,
  XCircle,
} from 'lucide-react';
import { formatCurrency, formatQuantity } from '../lib/format';
import { getStockHealth, PRODUCT_CATEGORIES, type Product } from '../types';

interface InventoryViewProps {
  products: Product[];
  loading: boolean;
  onAddProduct: () => void;
  onEditProduct: (product: Product) => void;
  onDeleteProduct: (productId: string) => Promise<void>;
  onQuickRestock: (product: Product, addQty: number) => Promise<void>;
}

type StatusFilter = 'all' | 'healthy' | 'low' | 'out';

export function InventoryView({
  products,
  loading,
  onAddProduct,
  onEditProduct,
  onDeleteProduct,
  onQuickRestock,
}: InventoryViewProps) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (categoryFilter !== 'All' && p.category !== categoryFilter) return false;
      const health = getStockHealth(p.stock, p.lowStockLimit);
      if (statusFilter !== 'all' && health !== statusFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    });
  }, [products, search, categoryFilter, statusFilter]);

  const counts = useMemo(() => {
    let low = 0;
    let out = 0;
    let healthy = 0;
    for (const p of products) {
      const h = getStockHealth(p.stock, p.lowStockLimit);
      if (h === 'out') out += 1;
      else if (h === 'low') low += 1;
      else healthy += 1;
    }
    return { all: products.length, healthy, low, out };
  }, [products]);

  async function handleConfirmDelete(productId: string) {
    setDeletingId(productId);
    try {
      await onDeleteProduct(productId);
      setConfirmDeleteId(null);
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="bg-white border border-[#e2e6e3] rounded-xl overflow-hidden">
      {/* Toolbar */}
      <div className="p-4 border-b border-[#e8ece9] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 flex-1">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-[#697770] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name or code..."
              className="w-full h-9 pl-9 pr-3 text-sm bg-[#fafbfa] border border-[#d6ddd8] rounded-lg text-[#16201b] placeholder:text-[#86948c] focus:outline-none focus:bg-white focus:border-[#156343]"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter by category"
            className="h-9 px-3 text-xs font-medium bg-white border border-[#d6ddd8] rounded-lg text-[#37443d] focus:outline-none focus:border-[#156343]"
          >
            <option value="All">All Categories</option>
            {PRODUCT_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto">
          <div className="inline-flex items-center gap-1 p-1 bg-[#f1f4f2] rounded-lg">
            {(
              [
                { id: 'all', label: `All (${counts.all})` },
                { id: 'healthy', label: `In Stock (${counts.healthy})` },
                { id: 'low', label: `Low (${counts.low})` },
                { id: 'out', label: `Out (${counts.out})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                  statusFilter === tab.id
                    ? 'bg-white text-[#16201b] shadow-xs'
                    : 'text-[#53615a] hover:text-[#16201b]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onAddProduct}
            className="h-9 inline-flex items-center gap-1.5 px-3.5 text-xs font-medium text-white bg-[#156343] rounded-lg hover:bg-[#104f35] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Product
          </button>
        </div>
      </div>

      {/* Table */}
      {loading ? (
        <div className="p-6 space-y-3">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="h-11 bg-[#f3f6f4] rounded animate-pulse" />
          ))}
        </div>
      ) : products.length === 0 ? (
        <div className="px-6 py-16 text-center">
          <p className="text-sm font-medium text-[#16201b]">No products in inventory</p>
          <p className="text-xs text-[#697770] mt-1 mb-4">
            Add groceries with selling prices, current stock, and low-stock alert limits.
          </p>
          <button
            type="button"
            onClick={onAddProduct}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-[#156343] rounded-lg hover:bg-[#104f35] cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add First Product
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="px-6 py-14 text-center">
          <p className="text-sm text-[#53615a]">No products match your current filters.</p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#e8ece9] bg-[#fafbfa] text-[11px] font-medium text-[#53615a]">
                <th className="py-2.5 px-5">Product</th>
                <th className="py-2.5 px-3">Category</th>
                <th className="py-2.5 px-3 text-right">Price</th>
                <th className="py-2.5 px-3 text-right">Stock</th>
                <th className="py-2.5 px-3 text-right">Alert Limit</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eff2f0] text-sm">
              {filtered.map((product) => {
                const health = getStockHealth(product.stock, product.lowStockLimit);
                const isConfirming = confirmDeleteId === product.id;

                return (
                  <tr key={product.id} className="hover:bg-[#fafbfa] transition-colors">
                    <td className="py-3 px-5">
                      <p className="font-medium text-[#16201b] leading-snug">{product.name}</p>
                      {product.sku && (
                        <p className="text-[11px] font-mono text-[#697770] mt-0.5">{product.sku}</p>
                      )}
                    </td>
                    <td className="py-3 px-3 text-xs text-[#53615a] whitespace-nowrap">
                      {product.category}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-[#16201b] whitespace-nowrap">
                      {formatCurrency(product.price)}
                      <span className="text-[11px] text-[#697770]"> /{product.unit}</span>
                    </td>
                    <td
                      className={`py-3 px-3 text-right font-mono tabular-nums font-semibold whitespace-nowrap ${
                        health === 'out'
                          ? 'text-[#b91c1c]'
                          : health === 'low'
                          ? 'text-[#b45309]'
                          : 'text-[#16201b]'
                      }`}
                    >
                      {formatQuantity(product.stock)} {product.unit}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-[#697770] whitespace-nowrap">
                      {formatQuantity(product.lowStockLimit)} {product.unit}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      {health === 'out' && (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-[#b91c1c]">
                          <XCircle className="w-3.5 h-3.5" />
                          Out of stock
                        </span>
                      )}
                      {health === 'low' && (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-[#b45309]">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          Low stock
                        </span>
                      )}
                      {health === 'healthy' && (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-[#156343]">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          In stock
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-5 text-right whitespace-nowrap">
                      {isConfirming ? (
                        <div className="inline-flex items-center gap-1.5">
                          <span className="text-xs text-[#b91c1c] font-medium mr-1">Delete?</span>
                          <button
                            type="button"
                            disabled={deletingId === product.id}
                            onClick={() => handleConfirmDelete(product.id)}
                            className="px-2.5 py-1 text-xs font-medium text-white bg-[#b91c1c] rounded-md hover:bg-[#991b1b] cursor-pointer"
                          >
                            {deletingId === product.id ? '...' : 'Yes'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2.5 py-1 text-xs font-medium text-[#37443d] border border-[#d6ddd8] rounded-md hover:bg-[#f1f4f2] cursor-pointer"
                          >
                            No
                          </button>
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onQuickRestock(product, 10)}
                            title={`Quick restock +10 ${product.unit}`}
                            className="h-8 px-2 text-xs font-medium text-[#156343] rounded-md hover:bg-[#edf6f1] transition-colors cursor-pointer"
                          >
                            +10
                          </button>
                          <button
                            type="button"
                            onClick={() => onEditProduct(product)}
                            aria-label={`Edit ${product.name}`}
                            className="w-8 h-8 inline-flex items-center justify-center rounded-md text-[#53615a] hover:text-[#16201b] hover:bg-[#f1f4f2] transition-colors cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(product.id)}
                            aria-label={`Delete ${product.name}`}
                            className="w-8 h-8 inline-flex items-center justify-center rounded-md text-[#697770] hover:text-[#b91c1c] hover:bg-[#fef2f2] transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
