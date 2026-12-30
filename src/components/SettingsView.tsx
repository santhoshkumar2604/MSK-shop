import React, { useEffect, useState } from 'react';
import { Check, Save } from 'lucide-react';
import type { StoreSettings } from '../types';
import { LIMITS, validateStoreSettingsInput } from '../lib/validation';

interface SettingsViewProps {
  store: StoreSettings | null;
  productCount: number;
  onSaveSettings: (input: {
    storeName: string;
    address: string;
    phone: string;
    defaultLowStockThreshold: number;
  }) => Promise<void>;
  onApplyDefaultToAll: (threshold: number) => Promise<void>;
}

export function SettingsView({
  store,
  productCount,
  onSaveSettings,
  onApplyDefaultToAll,
}: SettingsViewProps) {
  const [storeName, setStoreName] = useState('MSK Malligai Kadai');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [defaultLimit, setDefaultLimit] = useState('10');
  const [saving, setSaving] = useState(false);
  const [applyingAll, setApplyingAll] = useState(false);
  const [savedNote, setSavedNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!store) return;
    setStoreName(store.storeName || 'MSK Malligai Kadai');
    setAddress(store.address || '');
    setPhone(store.phone || '');
    setDefaultLimit(String(store.defaultLowStockThreshold ?? 10));
  }, [store]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSavedNote(null);
    setError(null);

    const parsed = defaultLimit.trim() === '' ? NaN : Number(defaultLimit);
    const payload = {
      storeName: storeName.trim(),
      address: address.trim(),
      phone: phone.trim(),
      defaultLowStockThreshold: parsed,
    };

    const validationError = validateStoreSettingsInput(payload);
    if (validationError) {
      setError(validationError);
      return;
    }

    setSaving(true);
    try {
      await onSaveSettings(payload);
      setSavedNote('Store settings saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save settings.');
    } finally {
      setSaving(false);
    }
  }

  async function handleApplyAll() {
    const parsed = defaultLimit.trim() === '' ? NaN : Number(defaultLimit);
    if (!Number.isFinite(parsed) || parsed < 0 || parsed > LIMITS.defaultThresholdMax) {
      setError(`Default low-stock limit must be between 0 and ${LIMITS.defaultThresholdMax}.`);
      return;
    }
    setError(null);
    setSavedNote(null);
    setApplyingAll(true);
    try {
      await onApplyDefaultToAll(parsed);
      setSavedNote(`Updated low-stock alert limit to ${parsed} across ${productCount} products.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update product limits.');
    } finally {
      setApplyingAll(false);
    }
  }

  return (
    <div className="max-w-2xl space-y-6">
      <form
        onSubmit={handleSubmit}
        className="bg-white border border-[#e2e6e3] rounded-xl overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-[#e8ece9]">
          <h2 className="font-display text-base font-semibold text-[#16201b]">
            Store Profile &amp; Receipt Details
          </h2>
          <p className="text-xs text-[#697770] mt-0.5">
            Printed at the top of every customer receipt and bill.
          </p>
        </div>

        <div className="p-6 space-y-4">
          {error && (
            <div className="rounded-lg border border-[#fecaca] bg-[#fef2f2] px-3.5 py-2.5 text-xs text-[#b91c1c]">
              {error}
            </div>
          )}
          {savedNote && (
            <div className="rounded-lg border border-[#b9dbc8] bg-[#edf6f1] px-3.5 py-2.5 text-xs text-[#156343] flex items-center gap-1.5">
              <Check className="w-3.5 h-3.5 shrink-0" />
              <span>{savedNote}</span>
            </div>
          )}

          <div>
            <label htmlFor="store-name" className="block text-xs font-medium text-[#37443d] mb-1.5">
              Store Name
            </label>
            <input
              id="store-name"
              type="text"
              required
              maxLength={LIMITS.storeNameMax}
              value={storeName}
              onChange={(e) => setStoreName(e.target.value)}
              className="w-full h-10 px-3 text-sm bg-white border border-[#d6ddd8] rounded-lg text-[#16201b] focus:outline-none focus:border-[#156343]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="store-phone" className="block text-xs font-medium text-[#37443d] mb-1.5">
                Store Phone
              </label>
              <input
                id="store-phone"
                type="tel"
                maxLength={LIMITS.phoneMax}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98400 XXXXX"
                className="w-full h-10 px-3 text-sm font-mono bg-white border border-[#d6ddd8] rounded-lg text-[#16201b] placeholder:text-[#86948c] focus:outline-none focus:border-[#156343]"
              />
            </div>

            <div>
              <label htmlFor="store-limit" className="block text-xs font-medium text-[#37443d] mb-1.5">
                Default Low-Stock Alert Limit
              </label>
              <input
                id="store-limit"
                type="number"
                step="1"
                min="0"
                max={LIMITS.defaultThresholdMax}
                required
                value={defaultLimit}
                onChange={(e) => setDefaultLimit(e.target.value)}
                className="w-full h-10 px-3 text-sm font-mono tabular-nums bg-white border border-[#d6ddd8] rounded-lg text-[#16201b] focus:outline-none focus:border-[#156343]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="store-address" className="block text-xs font-medium text-[#37443d] mb-1.5">
              Store Address
            </label>
            <input
              id="store-address"
              type="text"
              maxLength={LIMITS.addressMax}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="e.g., 42 Bazaar Street, Madurai"
              className="w-full h-10 px-3 text-sm bg-white border border-[#d6ddd8] rounded-lg text-[#16201b] placeholder:text-[#86948c] focus:outline-none focus:border-[#156343]"
            />
          </div>

          <div className="pt-4 border-t border-[#e8ece9] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            {productCount > 0 ? (
              <button
                type="button"
                onClick={handleApplyAll}
                disabled={applyingAll || saving}
                className="px-3.5 py-2 text-xs font-medium text-[#37443d] border border-[#d6ddd8] bg-white rounded-lg hover:bg-[#f4f6f4] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
              >
                {applyingAll
                  ? 'Applying to all...'
                  : `Apply limit to all ${productCount} products`}
              </button>
            ) : (
              <span />
            )}

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center justify-center gap-1.5 px-5 py-2 text-sm font-medium text-white bg-[#156343] rounded-lg hover:bg-[#104f35] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Saving...' : 'Save Settings'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
