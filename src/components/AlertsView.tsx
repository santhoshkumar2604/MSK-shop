import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, Pencil, Plus, XCircle } from 'lucide-react';
import { formatQuantity } from '../lib/format';
import { getStockHealth, type Product } from '../types';

interface AlertsViewProps {
  products: Product[];
  defaultLowStockThreshold: number;
  onQuickRestock: (product: Product, addQty: number) => Promise<void>;
  onEditProduct: (product: Product) => void;
  onOpenSettings: () => void;
}

export function AlertsView({
  products,
  defaultLowStockThreshold,
  onQuickRestock,
  onEditProduct,
  onOpenSettings,
}: AlertsViewProps) {
  const [customRestock, setCustomRestock] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  const outOfStock = products.filter((p) => getStockHealth(p.stock, p.lowStockLimit) === 'out');
  const lowStock = products
    .filter((p) => getStockHealth(p.stock, p.lowStockLimit) === 'low')
    .sort((a, b) => a.stock / Math.max(1, a.lowStockLimit) - b.stock / Math.max(1, b.lowStockLimit));

  async function handleRestockSubmit(product: Product) {
    const raw = customRestock[product.id];
    const suggested = Math.max(10, Math.ceil(product.lowStockLimit * 2 - product.stock));
    const addQty = raw && raw.trim() !== '' ? Number(raw) : suggested;
    if (!Number.isFinite(addQty) || addQty <= 0) return;
    setBusyId(product.id);
    try {
      await onQuickRestock(product, addQty);
      setCustomRestock((prev) => ({ ...prev, [product.id]: '' }));
    } finally {
      setBusyId(null);
    }
  }

  const totalAlerts = outOfStock.length + lowStock.length;

  function renderSection(title: string, subtitle: string, items: Product[], isCritical: boolean) {
    if (items.length === 0) return null;
    return (
      <section className="bg-white border border-[#e2e6e3] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#e8ece9] flex items-center justify-between">
          <div>
            <h3 className="font-display text-base font-semibold text-[#16201b] flex items-center gap-2">
              {isCritical ? (
                <XCircle className="w-4 h-4 text-[#b91c1c]" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-[#b45309]" />
              )}
              <span>{title}</span>
              <span className="font-mono text-xs text-[#697770] font-normal tabular-nums">
                ({items.length})
              </span>
            </h3>
            <p className="text-xs text-[#697770] mt-0.5">{subtitle}</p>
          </div>
        </div>

        <div className="divide-y divide-[#eff2f0]">
          {items.map((product) => {
            const ratio =
              product.lowStockLimit > 0
                ? Math.min(100, Math.round((product.stock / product.lowStockLimit) * 100))
                : 0;
            const suggested = Math.max(10, Math.ceil(product.lowStockLimit * 2 - product.stock));

            return (
              <div
                key={product.id}
                className="px-5 py-4 flex flex-col md:flex-row md:items-center md:justify-between gap-4"
              >
                <div className="min-w-0 flex-1 max-w-md">
                  <p className="text-sm font-medium text-[#16201b]">{product.name}</p>
                  <p className="text-xs text-[#697770] mt-0.5">
                    {product.category}
                    {product.sku ? ` · ${product.sku}` : ''}
                    {' · '}Alert limit:{' '}
                    <span className="font-mono tabular-nums text-[#37443d]">
                      {formatQuantity(product.lowStockLimit)} {product.unit}
                    </span>
                  </p>
                  <div className="mt-2.5 flex items-center gap-3">
                    <div className="flex-1 h-1.5 bg-[#eef1ef] rounded-full overflow-hidden max-w-[200px]">
                      <div
                        className={`h-full rounded-full ${isCritical ? 'bg-[#b91c1c]' : 'bg-[#d97706]'}`}
                        style={{ width: `${Math.max(isCritical ? 0 : 8, ratio)}%` }}
                      />
                    </div>
                    <span
                      className={`text-xs font-mono font-semibold tabular-nums ${
                        isCritical ? 'text-[#b91c1c]' : 'text-[#b45309]'
                      }`}
                    >
                      {formatQuantity(product.stock)} {product.unit} left
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 flex-wrap">
                  <input
                    type="number"
                    min="0.1"
                    step="1"
                    placeholder={`+${suggested}`}
                    value={customRestock[product.id] ?? ''}
                    onChange={(e) =>
                      setCustomRestock((prev) => ({ ...prev, [product.id]: e.target.value }))
                    }
                    aria-label={`Restock quantity for ${product.name}`}
                    className="w-20 h-9 px-2.5 text-xs font-mono tabular-nums bg-[#fafbfa] border border-[#d6ddd8] rounded-lg text-[#16201b] placeholder:text-[#86948c] focus:outline-none focus:bg-white focus:border-[#156343]"
                  />
                  <button
                    type="button"
                    disabled={busyId === product.id}
                    onClick={() => handleRestockSubmit(product)}
                    className="h-9 inline-flex items-center gap-1 px-3 text-xs font-medium text-white bg-[#156343] rounded-lg hover:bg-[#104f35] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    {busyId === product.id ? 'Updating...' : 'Add Stock'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onEditProduct(product)}
                    title="Edit alert limit or details"
                    className="h-9 inline-flex items-center gap-1 px-2.5 text-xs font-medium text-[#37443d] border border-[#d6ddd8] rounded-lg hover:bg-[#f1f4f2] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    Limit
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    );
  }

  return (
    <div className="space-y-5">
      <div className="bg-white border border-[#e2e6e3] rounded-xl px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-[#16201b]">
            {totalAlerts === 0
              ? 'No active low-stock alerts'
              : `${totalAlerts} ${totalAlerts === 1 ? 'product needs' : 'products need'} restocking`}
          </p>
          <p className="text-xs text-[#697770] mt-0.5 tabular-nums">
            Store default alert limit: {formatQuantity(defaultLowStockThreshold)} units · individual product limits override the default.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenSettings}
          className="text-xs font-medium text-[#156343] hover:text-[#104f35] cursor-pointer whitespace-nowrap shrink-0"
        >
          Configure default limit
        </button>
      </div>

      {totalAlerts === 0 ? (
        <div className="bg-white border border-[#e2e6e3] rounded-xl px-6 py-16 text-center">
          <div className="mx-auto w-11 h-11 rounded-full bg-[#edf6f1] text-[#156343] flex items-center justify-center mb-3">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <p className="font-display text-lg font-semibold text-[#16201b]">All shelves are healthy</p>
          <p className="text-xs text-[#697770] mt-1 max-w-sm mx-auto">
            Whenever billing deducts a product to or below its alert limit, it will appear right here for quick restocking.
          </p>
        </div>
      ) : (
        <>
          {renderSection(
            'Out of Stock',
            'These items cannot be billed until stock is added.',
            outOfStock,
            true,
          )}
          {renderSection(
            'Running Low',
            'Current stock has dropped to or below the set alert limit.',
            lowStock,
            false,
          )}
        </>
      )}
    </div>
  );
}
