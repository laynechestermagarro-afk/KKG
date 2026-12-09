// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  CustomerDeleteModal,
  CustomerEmptyState,
  CustomerErrorBanner,
  CustomerLoadingSkeleton,
} from "./customer-ui-states";

describe("Customer UI states and confirm-delete modal", () => {
  let host: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    Object.defineProperty(globalThis, "IS_REACT_ACT_ENVIRONMENT", { value: true, configurable: true });
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
  });

  afterEach(() => {
    act(() => root.unmount());
    host.remove();
    vi.restoreAllMocks();
  });

  it("renders accessible loading skeleton while customers are being fetched", () => {
    act(() => root.render(<CustomerLoadingSkeleton />));
    const status = host.querySelector('[role="status"]');
    expect(status?.getAttribute("aria-busy")).toBe("true");
    expect(status?.textContent).toContain("Loading customer records");
  });

  it("renders error banner with Retry and Dismiss actions", () => {
    const onRetry = vi.fn();
    const onDismiss = vi.fn();
    act(() =>
      root.render(
        <CustomerErrorBanner
          message="Could not load customers."
          onRetry={onRetry}
          onDismiss={onDismiss}
        />,
      ),
    );
    expect(host.querySelector('[role="alert"]')?.textContent).toContain("Could not load customers.");
    const retryBtn = Array.from(host.querySelectorAll("button")).find((btn) => btn.textContent === "Try again");
    const dismissBtn = host.querySelector('button[aria-label="Dismiss customer error"]') as HTMLButtonElement;
    act(() => retryBtn?.click());
    act(() => dismissBtn?.click());
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it("renders empty states for first-record creation and search misses", () => {
    const onAddFirst = vi.fn();
    const onClearFilters = vi.fn();

    act(() =>
      root.render(
        <CustomerEmptyState
          hasAnyCustomers={false}
          hasActiveCustomers={false}
          hasSearchQuery={false}
          hasFilterApplied={false}
          activeTabLabel="Active"
          canAddCustomer={true}
          canFilterCustomers={true}
          onAddFirst={onAddFirst}
          onClearFilters={onClearFilters}
        />,
      ),
    );
    expect(host.textContent).toContain("No customer records yet");
    const addBtn = Array.from(host.querySelectorAll("button")).find((btn) => btn.textContent === "Add first customer");
    act(() => addBtn?.click());
    expect(onAddFirst).toHaveBeenCalledTimes(1);

    act(() =>
      root.render(
        <CustomerEmptyState
          hasAnyCustomers={true}
          hasActiveCustomers={true}
          hasSearchQuery={true}
          hasFilterApplied={false}
          activeTabLabel="Active"
          canAddCustomer={true}
          canFilterCustomers={true}
          onAddFirst={onAddFirst}
          onClearFilters={onClearFilters}
        />,
      ),
    );
    expect(host.textContent).toContain("No customers match your search");
    const clearBtn = Array.from(host.querySelectorAll("button")).find((btn) => btn.textContent === "Clear search and filters");
    act(() => clearBtn?.click());
    expect(onClearFilters).toHaveBeenCalledTimes(1);
  });

  it("renders confirm-delete modal with customer details, busy lock, inline error, and Escape dismiss", () => {
    const onCancel = vi.fn();
    const onConfirm = vi.fn();

    act(() =>
      root.render(
        <CustomerDeleteModal
          customer={{ code: "C-001", name: "Northstar Gaming Lounge", terms: "Net 30" }}
          busy={false}
          error="Cannot delete customer with active sales transactions."
          onCancel={onCancel}
          onConfirm={onConfirm}
        />,
      ),
    );

    const dialog = host.querySelector('[role="alertdialog"]');
    expect(dialog?.textContent).toContain("Northstar Gaming Lounge");
    expect(dialog?.textContent).toContain("C-001");
    expect(dialog?.textContent).toContain("Net 30");
    expect(host.querySelector('[role="alert"]')?.textContent).toContain("active sales transactions");

    const confirmBtn = Array.from(host.querySelectorAll("button")).find((btn) => btn.textContent === "Delete customer");
    act(() => confirmBtn?.click());
    expect(onConfirm).toHaveBeenCalledTimes(1);

    act(() => {
      dialog?.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    });
    expect(onCancel).toHaveBeenCalledTimes(1);

    act(() =>
      root.render(
        <CustomerDeleteModal
          customer={{ code: "C-001", name: "Northstar Gaming Lounge", terms: "Net 30" }}
          busy={true}
          onCancel={onCancel}
          onConfirm={onConfirm}
        />,
      ),
    );
    const busyBtn = Array.from(host.querySelectorAll("button")).find((btn) => btn.textContent === "Deleting…") as HTMLButtonElement;
    expect(busyBtn?.disabled).toBe(true);
  });
});
