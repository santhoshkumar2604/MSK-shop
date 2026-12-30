import React from 'react';
import { Printer, X, Ban, AlertTriangle } from 'lucide-react';
import { formatCurrency, formatQuantity, formatTimestamp } from '../lib/format';
import type { BillItemRecord, BillRecord, StoreSettings } from '../types';

interface ReceiptModalProps {
  isOpen: boolean;
  bill: BillRecord | null;
  items: BillItemRecord[];
  store: StoreSettings | null;
  loadingItems?: boolean;
  newlyLowStock?: Array<{
    name: string;
    remainingStock: number;
    unit: string;
    lowStockLimit: number;
  }>;
  onClose: () => void;
  onVoidBill?: (billId: string) => Promise<void>;
  voiding?: boolean;
}

export function ReceiptModal({
  isOpen,
  bill,
  items,
  store,
  loadingItems = false,
  newlyLowStock = [],
  onClose,
  onVoidBill,
  voiding = false,
}: ReceiptModalProps) {
  if (!isOpen || !bill) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0e1712]/45 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="receipt-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md bg-white border border-[#e2e6e3] rounded-xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#e8ece9]">
          <h2 id="receipt-modal-title" className="font-display text-base font-semibold text-[#16201b]">
            Bill Receipt
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close receipt"
            className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-[#53615a] hover:bg-[#f1f4f2] hover:text-[#16201b] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="overflow-y-auto p-5 flex-1">
          {newlyLowStock.length > 0 && (
            <div className="mb-4 rounded-lg border border-[#fde68a] bg-[#fffbeb] p-3 text-xs text-[#92400e]">
              <div className="flex items-center gap-1.5 font-semibold mb-1">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span>Low-stock alert triggered by this bill</span>
              </div>
              <ul className="space-y-0.5 pl-5 list-disc">
                {newlyLowStock.map((item) => (
                  <li key={item.name}>
                    {item.name}:{' '}
                    <span className="font-mono tabular-nums font-medium">
                      {formatQuantity(item.remainingStock)} {item.unit}
                    </span>{' '}
                    left (limit {formatQuantity(item.lowStockLimit)} {item.unit})
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Printable receipt container */}
          <div id="printable-receipt" className="bg-white border border-[#e8ece9] rounded-lg p-5">
            <div className="text-center pb-4 border-b border-dashed border-[#cfd6d1]">
              <h3 className="font-display text-lg font-semibold text-[#16201b]">
                {store?.storeName || 'MSK Malligai Kadai'}
              </h3>
              {store?.address && (
                <p className="text-xs text-[#53615a] mt-0.5">{store.address}</p>
              )}
              {store?.phone && (
                <p className="text-xs font-mono text-[#53615a] mt-0.5">Ph: {store.phone}</p>
              )}
            </div>

            <div className="py-3 border-b border-dashed border-[#cfd6d1] text-xs space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-[#53615a]">Bill No.</span>
                <span className="font-mono font-medium text-[#16201b] tabular-nums">{bill.billNumber}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#53615a]">Date</span>
                <span className="font-mono text-[#16201b] tabular-nums">{formatTimestamp(bill.createdAt)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#53615a]">Payment</span>
                <span className="font-medium text-[#16201b]">{bill.paymentMethod}</span>
              </div>
              {bill.customerName && (
                <div className="flex items-center justify-between">
                  <span className="text-[#53615a]">Customer</span>
                  <span className="text-[#16201b]">{bill.customerName}</span>
                </div>
              )}
              {bill.customerPhone && (
                <div className="flex items-center justify-between">
                  <span className="text-[#53615a]">Phone</span>
                  <span className="font-mono text-[#16201b] tabular-nums">{bill.customerPhone}</span>
                </div>
              )}
              {bill.status === 'voided' && (
                <div className="pt-1 flex items-center justify-between text-[#b91c1c] font-semibold">
                  <span>Status</span>
                  <span>Voided (Stock Restored)</span>
                </div>
              )}
            </div>

            <div className="py-3 border-b border-dashed border-[#cfd6d1]">
              <div className="grid grid-cols-12 text-[11px] font-medium text-[#53615a] pb-2">
                <span className="col-span-6">Item</span>
                <span className="col-span-3 text-right">Qty</span>
                <span className="col-span-3 text-right">Amount</span>
              </div>
              {loadingItems ? (
                <div className="space-y-2 py-2">
                  <div className="h-4 bg-[#f1f4f2] rounded animate-pulse" />
                  <div className="h-4 bg-[#f1f4f2] rounded animate-pulse w-3/4" />
                </div>
              ) : (
                <div className="space-y-2">
                  {items.map((item) => (
                    <div key={item.id} className="grid grid-cols-12 text-xs items-baseline">
                      <div className="col-span-6 pr-2">
                        <p className="text-[#16201b] font-medium leading-snug">{item.productName}</p>
                        <p className="text-[11px] font-mono text-[#697770] tabular-nums">
                          {formatCurrency(item.unitPrice)} / {item.unit}
                        </p>
                      </div>
                      <span className="col-span-3 text-right font-mono text-[#37443d] tabular-nums">
                        {formatQuantity(item.quantity)} {item.unit}
                      </span>
                      <span className="col-span-3 text-right font-mono text-[#16201b] font-medium tabular-nums">
                        {formatCurrency(item.lineTotal)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="pt-3 space-y-1.5 text-xs">
              <div className="flex items-center justify-between text-[#53615a]">
                <span>Subtotal</span>
                <span className="font-mono tabular-nums">{formatCurrency(bill.subtotal)}</span>
              </div>
              {bill.discount > 0 && (
                <div className="flex items-center justify-between text-[#156343]">
                  <span>Discount</span>
                  <span className="font-mono tabular-nums">-{formatCurrency(bill.discount)}</span>
                </div>
              )}
              <div className="flex items-center justify-between text-sm font-semibold text-[#16201b] pt-2 border-t border-[#e8ece9]">
                <span>Total</span>
                <span className="font-mono tabular-nums">{formatCurrency(bill.total)}</span>
              </div>
            </div>

            <p className="mt-5 text-center text-[11px] text-[#697770]">
              Thank you for shopping at {store?.storeName || 'MSK Malligai Kadai'}.
            </p>
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-[#e8ece9] bg-[#fafbfa] flex items-center justify-between gap-2">
          {bill.status === 'completed' && onVoidBill ? (
            <button
              type="button"
              onClick={() => onVoidBill(bill.id)}
              disabled={voiding}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#b91c1c] border border-[#fecaca] bg-white rounded-lg hover:bg-[#fef2f2] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Ban className="w-3.5 h-3.5" />
              {voiding ? 'Voiding...' : 'Void & Restore Stock'}
            </button>
          ) : (
            <span />
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#156343] rounded-lg hover:bg-[#104f35] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              Print Receipt
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
