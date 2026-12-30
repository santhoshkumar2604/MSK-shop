import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  PRODUCT_CATEGORIES,
  PRODUCT_UNITS,
  type Product,
  type ProductCategory,
  type ProductFormInput,
  type ProductUnit,
} from '../types';
import { LIMITS, validateProductInput } from '../lib/validation';

interface ProductModalProps {
  isOpen: boolean;
  editingProduct: Product | null;
  defaultLowStockThreshold: number;
  onClose: () => void;
  onSubmit: (input: ProductFormInput, editingId: string | null) => Promise<void>;
}

export function ProductModal({
  isOpen,
  editingProduct,
  defaultLowStockThreshold,
  onClose,
  onSubmit,
}: ProductModalProps) {
  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [category, setCategory] = useState<ProductCategory>('Grains & Rice');
  const [unit, setUnit] = useState<ProductUnit>('kg');
  const [price, setPrice] = useState('');
  const [stock, setStock] = useState('');
  const [lowStockLimit, setLowStockLimit] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (editingProduct) {
      setName(editingProduct.name);
      setSku(editingProduct.sku);
      setCategory(editingProduct.category);
      setUnit(editingProduct.unit);
      setPrice(String(editingProduct.price));
      setStock(String(editingProduct.stock));
      setLowStockLimit(String(editingProduct.lowStockLimit));
    } else {
      setName('');
      setSku('');
      setCategory('Grains & Rice');
      setUnit('kg');
      setPrice('');
      setStock('');
      setLowStockLimit(String(defaultLowStockThreshold));
    }
    setError(null);
  }, [isOpen, editingProduct, defaultLowStockThreshold]);

  if (!isOpen) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const parsedPrice = price.trim() === '' ? NaN : Number(price);
    const parsedStock = stock.trim() === '' ? NaN : Number(stock);
    const parsedLimit = lowStockLimit.trim() === '' ? NaN : Number(lowStockLimit);

    const payload: ProductFormInput = {
      name: name.trim(),
      sku: sku.trim(),
      category,
      unit,
      price: parsedPrice,
      stock: parsedStock,
      lowStockLimit: parsedLimit,
    };

    const validationError = validateProductInput(payload);
    if (validationError) {
      setError(validationError);
      return;
    }

    setError(null);
    setSaving(true);
    try {
      await onSubmit(payload, editingProduct ? editingProduct.id : null);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save product.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0e1712]/45 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <div className="w-full max-w-lg bg-white border border-[#e2e6e3] rounded-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#e8ece9]">
          <h2 id="product-modal-title" className="font-display text-lg font-semibold text-[#16201b]">
            {editingProduct ? 'Edit Product' : 'Add Product'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Close modal"
            className="w-9 h-9 inline-flex items-center justify-center rounded-lg text-[#53615a] hover:bg-[#f1f4f2] hover:text-[#16201b] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="rounded-lg border border-[#fecaca] bg-[#fef2f2] px-3.5 py-2.5 text-xs text-[#b91c1c]">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="prod-name" className="block text-xs font-medium text-[#37443d] mb-1.5">
              Product Name
            </label>
            <input
              id="prod-name"
              type="text"
              required
              maxLength={LIMITS.productNameMax}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Ponni Boiled Rice"
              className="w-full h-10 px-3 text-sm bg-white border border-[#d6ddd8] rounded-lg text-[#16201b] placeholder:text-[#86948c] focus:outline-none focus:border-[#156343] focus:ring-2 focus:ring-[#156343]/15"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="prod-category" className="block text-xs font-medium text-[#37443d] mb-1.5">
                Category
              </label>
              <select
                id="prod-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as ProductCategory)}
                className="w-full h-10 px-3 text-sm bg-white border border-[#d6ddd8] rounded-lg text-[#16201b] focus:outline-none focus:border-[#156343] focus:ring-2 focus:ring-[#156343]/15"
              >
                {PRODUCT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="prod-sku" className="block text-xs font-medium text-[#37443d] mb-1.5">
                Item Code (Optional)
              </label>
              <input
                id="prod-sku"
                type="text"
                maxLength={LIMITS.skuMax}
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                placeholder="e.g., GR-101"
                className="w-full h-10 px-3 text-sm font-mono bg-white border border-[#d6ddd8] rounded-lg text-[#16201b] placeholder:text-[#86948c] focus:outline-none focus:border-[#156343] focus:ring-2 focus:ring-[#156343]/15"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="prod-price" className="block text-xs font-medium text-[#37443d] mb-1.5">
                Selling Price (₹)
              </label>
              <input
                id="prod-price"
                type="number"
                step="0.01"
                min="0"
                max={LIMITS.priceMax}
                required
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="0.00"
                className="w-full h-10 px-3 text-sm font-mono tabular-nums bg-white border border-[#d6ddd8] rounded-lg text-[#16201b] placeholder:text-[#86948c] focus:outline-none focus:border-[#156343] focus:ring-2 focus:ring-[#156343]/15"
              />
            </div>

            <div>
              <label htmlFor="prod-unit" className="block text-xs font-medium text-[#37443d] mb-1.5">
                Unit
              </label>
              <select
                id="prod-unit"
                value={unit}
                onChange={(e) => setUnit(e.target.value as ProductUnit)}
                className="w-full h-10 px-3 text-sm bg-white border border-[#d6ddd8] rounded-lg text-[#16201b] focus:outline-none focus:border-[#156343] focus:ring-2 focus:ring-[#156343]/15"
              >
                {PRODUCT_UNITS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="prod-stock" className="block text-xs font-medium text-[#37443d] mb-1.5">
                Current Stock ({unit})
              </label>
              <input
                id="prod-stock"
                type="number"
                step="0.01"
                min="0"
                max={LIMITS.stockMax}
                required
                value={stock}
                onChange={(e) => setStock(e.target.value)}
                placeholder="0"
                className="w-full h-10 px-3 text-sm font-mono tabular-nums bg-white border border-[#d6ddd8] rounded-lg text-[#16201b] placeholder:text-[#86948c] focus:outline-none focus:border-[#156343] focus:ring-2 focus:ring-[#156343]/15"
              />
            </div>

            <div>
              <label htmlFor="prod-limit" className="block text-xs font-medium text-[#37443d] mb-1.5">
                Low-Stock Alert Limit ({unit})
              </label>
              <input
                id="prod-limit"
                type="number"
                step="0.01"
                min="0"
                max={LIMITS.lowStockLimitMax}
                required
                value={lowStockLimit}
                onChange={(e) => setLowStockLimit(e.target.value)}
                placeholder={String(defaultLowStockThreshold)}
                className="w-full h-10 px-3 text-sm font-mono tabular-nums bg-white border border-[#d6ddd8] rounded-lg text-[#16201b] placeholder:text-[#86948c] focus:outline-none focus:border-[#156343] focus:ring-2 focus:ring-[#156343]/15"
              />
              <p className="mt-1 text-[11px] text-[#697770]">
                Alert triggers when stock drops to or below this level.
              </p>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#e8ece9]">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="px-4 py-2 text-sm font-medium text-[#37443d] bg-white border border-[#d6ddd8] rounded-lg hover:bg-[#f4f6f4] transition-colors cursor-pointer whitespace-nowrap"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 text-sm font-medium text-white bg-[#156343] rounded-lg hover:bg-[#104f35] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
            >
              {saving ? 'Saving...' : editingProduct ? 'Save Changes' : 'Add Product'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
