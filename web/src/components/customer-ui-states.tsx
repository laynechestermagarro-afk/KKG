"use client";

import type { ReactNode } from "react";

export type CustomerSummaryTarget = {
  code: string;
  name: string;
  terms: string;
};

export function CustomerLoadingSkeleton() {
  return (
    <div role="status" aria-live="polite" aria-busy="true" className="divide-y divide-white/10 px-5 py-3">
      <span className="sr-only">Loading customer records...</span>
      {[0, 1, 2, 3].map((row) => (
        <div key={row} className="flex items-center justify-between gap-4 py-4 animate-pulse">
          <div className="flex items-center gap-3">
            <span className="h-9 w-9 rounded-full bg-slate-800 ring-1 ring-white/10" />
            <div className="space-y-1.5">
              <div className="h-3 w-36 rounded bg-slate-800" />
              <div className="h-2.5 w-16 rounded bg-slate-800/70" />
            </div>
          </div>
          <div className="hidden h-3 w-44 rounded bg-slate-800/70 sm:block" />
          <div className="h-5 w-16 rounded-full bg-slate-800/70" />
          <div className="h-7 w-20 rounded-[7px] bg-slate-800/70" />
        </div>
      ))}
    </div>
  );
}

export function CustomerErrorBanner({
  message,
  onRetry,
  onDismiss,
}: {
  message: string;
  onRetry?: () => void;
  onDismiss?: () => void;
}) {
  if (!message) return null;
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-rose-400/30 bg-rose-500/12 px-4 py-3 text-[12px] text-rose-200"
    >
      <span className="min-w-0 flex-1 font-medium">{message}</span>
      <div className="flex items-center gap-2">
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="h-8 rounded-[8px] border border-rose-400/35 bg-rose-500/15 px-3 text-[11px] font-bold text-rose-100 transition hover:bg-rose-500/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
          >
            Try again
          </button>
        )}
        {onDismiss && (
          <button
            type="button"
            aria-label="Dismiss customer error"
            onClick={onDismiss}
            className="flex h-7 w-7 items-center justify-center rounded-full text-rose-200 transition hover:bg-rose-500/20"
          >
            ×
          </button>
        )}
      </div>
    </div>
  );
}

export function CustomerEmptyState({
  hasAnyCustomers,
  hasActiveCustomers,
  hasSearchQuery,
  hasFilterApplied,
  activeTabLabel,
  canAddCustomer,
  canFilterCustomers,
  icon,
  onAddFirst,
  onClearFilters,
}: {
  hasAnyCustomers: boolean;
  hasActiveCustomers: boolean;
  hasSearchQuery: boolean;
  hasFilterApplied: boolean;
  activeTabLabel: string;
  canAddCustomer: boolean;
  canFilterCustomers: boolean;
  icon?: ReactNode;
  onAddFirst: () => void;
  onClearFilters: () => void;
}) {
  const title = !hasAnyCustomers && !hasSearchQuery
    ? "No customer records yet"
    : !canFilterCustomers && !hasActiveCustomers && !hasSearchQuery
      ? "No active customers available"
      : hasSearchQuery
        ? "No customers match your search"
        : `No ${activeTabLabel.toLowerCase()} customers`;

  const subtitle = !hasAnyCustomers && !hasSearchQuery
    ? "Add a customer to start your directory and record sales."
    : !canFilterCustomers && !hasActiveCustomers && !hasSearchQuery
      ? "There are currently no active customer records available for your account."
      : hasSearchQuery
        ? "Try another customer name, number, business address, or payment term."
        : "Adjust the status or payment terms filter to view other customer records.";

  return (
    <div className="px-5 py-12 text-center" data-testid="customer-empty-state">
      <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-cyan-400/25 bg-cyan-500/10 text-cyan-300 shadow-[0_0_24px_rgba(34,211,238,0.14)]">
        {icon ?? (
          <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
            <circle cx="9" cy="7" r="4" />
            <path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
          </svg>
        )}
      </span>
      <p className="mt-3 text-[13px] font-semibold text-slate-100">{title}</p>
      <p className="mx-auto mt-1 max-w-md text-[12px] leading-5 text-slate-400">{subtitle}</p>
      <div className="mt-4 flex flex-wrap justify-center gap-2">
        {!hasAnyCustomers && !hasSearchQuery && canAddCustomer ? (
          <button
            type="button"
            onClick={onAddFirst}
            className="h-9 rounded-[9px] bg-[#2563eb] px-4 text-[12px] font-bold text-white transition hover:bg-[#1d4ed8] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-cyan-400/30"
          >
            Add first customer
          </button>
        ) : hasSearchQuery || hasFilterApplied ? (
          <button
            type="button"
            onClick={onClearFilters}
            className="h-9 rounded-[9px] border border-white/15 bg-white/[0.06] px-4 text-[12px] font-bold text-slate-200 transition hover:border-cyan-400/40 hover:bg-white/[0.1] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-cyan-400/20"
          >
            Clear search and filters
          </button>
        ) : null}
      </div>
    </div>
  );
}

export function CustomerDeleteModal({
  customer,
  busy = false,
  error = "",
  onCancel,
  onConfirm,
}: {
  customer: CustomerSummaryTarget;
  busy?: boolean;
  error?: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) onCancel();
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape" && !busy) {
          event.stopPropagation();
          onCancel();
        }
      }}
    >
      <section
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="customer-delete-title"
        aria-describedby="customer-delete-description"
        className="w-full max-w-[460px] overflow-hidden rounded-[18px] border border-white/15 bg-[#0d1322] shadow-[0_32px_90px_rgba(0,0,0,0.75)]"
      >
        <div className="p-5 sm:p-6">
          <span className="flex h-10 w-10 items-center justify-center rounded-full border border-amber-400/30 bg-amber-500/15 text-amber-300">
            <svg width={17} height={17} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M20 13c0 5-3.5 7.5-8 9-4.5-1.5-8-4-8-9V5l8-3 8 3Z" />
              <path d="M12 9v4M12 17h.01" />
            </svg>
          </span>
          <h2 id="customer-delete-title" className="mt-4 text-[16px] font-bold text-white">
            Delete this customer?
          </h2>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-white/10 bg-white/[0.04] px-3.5 py-2.5">
            <div>
              <p className="text-[12px] font-bold text-slate-100">{customer.name}</p>
              <p className="font-mono text-[10px] text-slate-400">{customer.code}</p>
            </div>
            <span className="inline-flex rounded-full border border-cyan-400/25 bg-cyan-500/12 px-2.5 py-1 text-[10px] font-semibold text-cyan-200">
              {customer.terms}
            </span>
          </div>
          <p id="customer-delete-description" className="mt-3 text-[12px] leading-5 text-slate-400">
            This removes the customer from active lists. Historical records are retained and can be restored later by an authorized user. Customers with active sales transactions cannot be deleted.
          </p>
          {error && (
            <p role="alert" className="mt-3 rounded-[9px] border border-rose-400/30 bg-rose-500/12 px-3 py-2 text-[11px] font-medium text-rose-200">
              {error}
            </p>
          )}
        </div>
        <footer className="flex justify-end gap-2 border-t border-white/10 bg-white/[0.03] px-5 py-3.5 sm:px-6">
          <button
            type="button"
            autoFocus
            disabled={busy}
            onClick={onCancel}
            className="h-9 rounded-[9px] border border-white/15 bg-white/[0.06] px-4 text-[11px] font-bold text-slate-200 transition hover:bg-white/[0.11] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-cyan-400/20 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className="h-9 rounded-[9px] bg-rose-600 px-4 text-[11px] font-bold text-white shadow-[0_6px_18px_rgba(225,29,72,0.35)] transition hover:bg-rose-500 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-rose-400/30 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {busy ? "Deleting…" : "Delete customer"}
          </button>
        </footer>
      </section>
    </div>
  );
}
