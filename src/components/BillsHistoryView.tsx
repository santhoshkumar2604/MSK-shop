import React, { useMemo, useState } from 'react';
import { ReceiptText, Search } from 'lucide-react';
import { formatCurrency, formatTimestamp } from '../lib/format';
import type { BillRecord } from '../types';

interface BillsHistoryViewProps {
  bills: BillRecord[];
  loading: boolean;
  onOpenBill: (bill: BillRecord) => void;
  onStartBilling: () => void;
}

export function BillsHistoryView({
  bills,
  loading,
  onOpenBill,
  onStartBilling,
}: BillsHistoryViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'completed' | 'voided'>('all');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bills.filter((b) => {
      if (statusFilter !== 'all' && b.status !== statusFilter) return false;
      if (!q) return true;
      return (
        b.billNumber.toLowerCase().includes(q) ||
        b.customerName.toLowerCase().includes(q) ||
        b.paymentMethod.toLowerCase().includes(q)
      );
    });
  }, [bills, search, statusFilter]);

  const totalCollected = useMemo(
    () =>
      filtered
        .filter((b) => b.status === 'completed')
        .reduce((sum, b) => sum + b.total, 0),
    [filtered],
  );

  return (
    <div className="bg-white border border-[#e2e6e3] rounded-xl overflow-hidden">
      <div className="p-4 border-b border-[#e8ece9] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-[#697770] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search bill number or customer..."
            className="w-full h-9 pl-9 pr-3 text-sm bg-[#fafbfa] border border-[#d6ddd8] rounded-lg text-[#16201b] placeholder:text-[#86948c] focus:outline-none focus:bg-white focus:border-[#156343]"
          />
        </div>

        <div className="flex items-center gap-3">
          <div className="inline-flex items-center gap-1 p-1 bg-[#f1f4f2] rounded-lg">
            {(['all', 'completed', 'voided'] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md capitalize transition-colors cursor-pointer whitespace-nowrap ${
                  statusFilter === status
                    ? 'bg-white text-[#16201b] shadow-xs'
                    : 'text-[#53615a] hover:text-[#16201b]'
                }`}
              >
                {status}
              </button>
            ))}
          </div>

          <span className="hidden md:inline text-xs text-[#53615a] font-mono tabular-nums whitespace-nowrap">
            Collected: <strong className="text-[#16201b]">{formatCurrency(totalCollected)}</strong>
          </span>
        </div>
      </div>

      {loading ? (
        <div className="p-6 space-y-3">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-11 bg-[#f3f6f4] rounded animate-pulse" />
          ))}
        </div>
      ) : bills.length === 0 ? (
        <div className="px-6 py-16 text-center">
          <p className="text-sm font-medium text-[#16201b]">No bills recorded yet</p>
          <p className="text-xs text-[#697770] mt-1 mb-4">
            Completed checkouts will appear here with printable receipts and stock-restore options.
          </p>
          <button
            type="button"
            onClick={onStartBilling}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-[#156343] rounded-lg hover:bg-[#104f35] cursor-pointer"
          >
            <ReceiptText className="w-4 h-4" />
            Create First Bill
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="px-6 py-14 text-center">
          <p className="text-sm text-[#53615a]">No bills match your search.</p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#e8ece9] bg-[#fafbfa] text-[11px] font-medium text-[#53615a]">
                <th className="py-2.5 px-5">Bill No.</th>
                <th className="py-2.5 px-3">Date &amp; Time</th>
                <th className="py-2.5 px-3">Customer</th>
                <th className="py-2.5 px-3">Payment</th>
                <th className="py-2.5 px-3 text-right">Items</th>
                <th className="py-2.5 px-3 text-right">Total</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-5 text-right">Receipt</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eff2f0] text-sm">
              {filtered.map((bill) => (
                <tr key={bill.id} className="hover:bg-[#fafbfa] transition-colors">
                  <td className="py-3 px-5 font-mono font-medium text-[#16201b] tabular-nums whitespace-nowrap">
                    {bill.billNumber}
                  </td>
                  <td className="py-3 px-3 text-xs font-mono text-[#53615a] tabular-nums whitespace-nowrap">
                    {formatTimestamp(bill.createdAt)}
                  </td>
                  <td className="py-3 px-3 text-xs text-[#16201b] whitespace-nowrap">
                    {bill.customerName || 'Walk-in customer'}
                  </td>
                  <td className="py-3 px-3 text-xs text-[#53615a] whitespace-nowrap">
                    {bill.paymentMethod}
                  </td>
                  <td className="py-3 px-3 text-right text-xs font-mono text-[#53615a] tabular-nums">
                    {bill.itemCount}
                  </td>
                  <td
                    className={`py-3 px-3 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${
                      bill.status === 'voided' ? 'text-[#86948c] line-through' : 'text-[#16201b]'
                    }`}
                  >
                    {formatCurrency(bill.total)}
                  </td>
                  <td className="py-3 px-3 text-xs font-medium whitespace-nowrap">
                    {bill.status === 'voided' ? (
                      <span className="text-[#b91c1c]">Voided</span>
                    ) : (
                      <span className="text-[#156343]">Completed</span>
                    )}
                  </td>
                  <td className="py-3 px-5 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => onOpenBill(bill)}
                      className="text-xs font-medium text-[#156343] hover:text-[#104f35] cursor-pointer"
                    >
                      View
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
