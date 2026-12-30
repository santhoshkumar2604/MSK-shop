import React, { useState } from 'react';
import { ArrowRight, PackageCheck, ReceiptText, ShieldAlert } from 'lucide-react';

interface SignInScreenProps {
  onSignIn: () => Promise<void>;
  loading: boolean;
  error: string | null;
}

const HERO_IMAGE = '/src/assets/images/msk_storefront_groceries_1798641599336.jpg';

export function SignInScreen({ onSignIn, loading, error }: SignInScreenProps) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div className="min-h-screen bg-[#f6f7f6] flex items-center justify-center p-4 sm:p-8">
      <div className="w-full max-w-5xl bg-white border border-[#e2e6e3] rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        {/* Left: Editorial store visual */}
        <div className="relative lg:col-span-7 min-h-[260px] lg:min-h-[560px] bg-[#17261f] overflow-hidden">
          {!imgFailed ? (
            <img
              src={HERO_IMAGE}
              alt="MSK Malligai Kadai grocery shelves with rice sacks, pulses, and spices"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="absolute inset-0 w-full h-full object-cover"
            />
          ) : (
            <div className="absolute inset-0 bg-gradient-to-br from-[#132920] via-[#1b3d2f] to-[#0f1f18]" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#0d1813]/88 via-[#0d1813]/35 to-transparent" />
          <div className="relative h-full flex flex-col justify-end p-6 sm:p-10 text-white">
            <p className="text-xs font-medium tracking-wide text-white/80 mb-2">
              Neighborhood Provisions · Inventory &amp; Counter Billing
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold leading-tight tracking-tight max-w-md [text-wrap:balance]">
              MSK Malligai Kadai
            </h1>
            <p className="mt-3 text-sm sm:text-base text-white/80 max-w-md leading-relaxed">
              Manage grocery stock, generate bills with automatic deduction, and catch low-stock items before shelves run dry.
            </p>
          </div>
        </div>

        {/* Right: Clean sign-in panel */}
        <div className="lg:col-span-5 p-6 sm:p-10 flex flex-col justify-between gap-8">
          <div>
            <p className="text-xs font-medium text-[#53615a] mb-6">
              Store Operator Access
            </p>
            <h2 className="font-display text-2xl font-semibold text-[#16201b] tracking-tight">
              Open your shop register
            </h2>
            <p className="mt-2 text-sm text-[#53615a] leading-relaxed">
              Sign in with your Google account to access your saved inventory catalog, daily bills, and alert limits.
            </p>

            <div className="mt-8 space-y-4">
              <div className="flex items-start gap-3">
                <PackageCheck className="w-4 h-4 text-[#156343] mt-0.5 shrink-0" />
                <div>
                  <p className="text-sm font-medium text-[#16201b]">Product ledger</p>
                  <p className="text-xs text-[#53615a] mt-0.5">Add, edit, restock, and remove groceries with units and prices.</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <ReceiptText className="w-4 h-4 text-[#156343] mt-0.5 shrink-0" />
                <div>
                  <p className="text-sm font-medium text-[#16201b]">Atomic billing &amp; deduction</p>
                  <p className="text-xs text-[#53615a] mt-0.5">Every completed bill deducts exact quantities automatically.</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <ShieldAlert className="w-4 h-4 text-[#b45309] mt-0.5 shrink-0" />
                <div>
                  <p className="text-sm font-medium text-[#16201b]">Low-stock alerts</p>
                  <p className="text-xs text-[#53615a] mt-0.5">Set per-item or store-wide thresholds to flag items needing reorder.</p>
                </div>
              </div>
            </div>
          </div>

          <div>
            {error && (
              <div className="mb-4 rounded-lg border border-[#fecaca] bg-[#fef2f2] px-3.5 py-2.5 text-xs text-[#b91c1c]">
                {error}
              </div>
            )}
            <button
              type="button"
              onClick={onSignIn}
              disabled={loading}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2.5 px-5 py-3 text-sm font-medium text-white bg-[#156343] rounded-lg hover:bg-[#104f35] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#156343] disabled:opacity-60 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>{loading ? 'Signing in...' : 'Continue with Google'}</span>
              {!loading && <ArrowRight className="w-4 h-4" />}
            </button>
            <p className="mt-3 text-xs text-[#697770] text-center">
              Your inventory and invoices are private to your signed-in account.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
