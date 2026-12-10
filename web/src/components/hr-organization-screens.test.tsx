// @vitest-environment jsdom
import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ModalDialog, HROrganizationScreens } from "./hr-organization-screens";

describe("ModalDialog", () => {
  let host: HTMLDivElement;
  let opener: HTMLButtonElement;
  let root: Root;

  beforeEach(() => {
    Object.defineProperty(globalThis, "IS_REACT_ACT_ENVIRONMENT", { value: true, configurable: true });
    host = document.createElement("div");
    opener = document.createElement("button");
    document.body.append(host, opener);
    opener.focus();
    root = createRoot(host);

    const visibleClientRects = Object.create(null, { length: { value: 1 } }) as DOMRectList;
    vi.spyOn(HTMLElement.prototype, "getClientRects").mockReturnValue(visibleClientRects);
  });

  afterEach(() => {
    act(() => root.unmount());
    host.remove();
    opener.remove();
    vi.restoreAllMocks();
  });

  it("traps keyboard focus, closes with Escape, and restores focus to its opener", () => {
    function DialogHarness() {
      const [open, setOpen] = useState(true);
      return open ? (
        <ModalDialog
          role="dialog"
          labelledBy="test-dialog-title"
          onDismiss={() => setOpen(false)}
          returnFocusElement={opener}
          className=""
        >
          <h2 id="test-dialog-title">Test dialog</h2>
          <button type="button">First action</button>
          <button type="button">Last action</button>
        </ModalDialog>
      ) : null;
    }

    act(() => root.render(<DialogHarness />));

    const actions = host.querySelectorAll("button");
    const firstAction = actions[0];
    const lastAction = actions[1];
    expect(document.activeElement).toBe(firstAction);

    act(() => document.dispatchEvent(new KeyboardEvent("keydown", {
      key: "Tab",
      shiftKey: true,
      bubbles: true,
      cancelable: true,
    })));
    expect(document.activeElement).toBe(lastAction);

    act(() => document.dispatchEvent(new KeyboardEvent("keydown", {
      key: "Escape",
      bubbles: true,
      cancelable: true,
    })));

    expect(host.querySelector('[role="dialog"]')).toBeNull();
    expect(document.activeElement).toBe(opener);
  });

  it("dismisses on backdrop interaction and restores focus to its opener", () => {
    function DialogHarness() {
      const [open, setOpen] = useState(true);
      return open ? (
        <ModalDialog
          role="alertdialog"
          labelledBy="test-alert-title"
          onDismiss={() => setOpen(false)}
          returnFocusElement={opener}
          className=""
        >
          <h2 id="test-alert-title">Confirm action</h2>
          <button type="button">Cancel</button>
        </ModalDialog>
      ) : null;
    }

    act(() => root.render(<DialogHarness />));
    const dialog = host.querySelector('[role="alertdialog"]');
    expect(dialog).not.toBeNull();

    act(() => dialog?.dispatchEvent(new MouseEvent("mousedown", { bubbles: true })));

    expect(host.querySelector('[role="alertdialog"]')).toBeNull();
    expect(document.activeElement).toBe(opener);
  });
});

describe("HROrganizationScreens permissions and persistence", () => {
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

  function mockHrFetch(historyRows: unknown[] = []) {
    return vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url.startsWith("/api/hr/departments")) {
        return new Response(JSON.stringify({
          departments: [{ department_code: "D-001", name: "Engineering", description: "", is_deleted: false, stamp: "CREATED" }],
        }), { status: 200 });
      }
      if (url.startsWith("/api/hr/jobs")) {
        return new Response(JSON.stringify({
          jobs: [{ job_code: "J-001", title: "Software Engineer", department_code: "D-001", description: "", is_deleted: false, stamp: "CREATED" }],
        }), { status: 200 });
      }
      if (url.startsWith("/api/hr/employees/") && url.includes("/job-history")) {
        return new Response(JSON.stringify({ history: historyRows }), { status: 200 });
      }
      if (url.startsWith("/api/hr/employees")) {
        return new Response(JSON.stringify({
          employees: [{ employee_code: "E-001", full_name: "Juan Reyes", hire_date: "2021-04-19", separation_date: null, is_deleted: false, stamp: "CREATED" }],
          assignments: [{ employee_code: "E-001", job_code: "J-001", department_code: "D-001", job_title: "Software Engineer", department_name: "Engineering" }],
        }), { status: 200 });
      }
      return new Response(JSON.stringify({ error: "Not found" }), { status: 404 });
    });
  }

  it("blocks job history fetch and hides salary when View Job History is not granted", async () => {
    const fetchMock = mockHrFetch();

    await act(async () => {
      root.render(
        <HROrganizationScreens
          activeTab="Employees"
          onTabChange={() => undefined}
          role="User"
          canViewJobHistory={false}
          grantedRights={["add_employee"]}
        />,
      );
    });

    const profileButton = host.querySelector<HTMLButtonElement>('button[aria-label="View profile for Juan Reyes"]');
    expect(profileButton).not.toBeNull();

    await act(async () => {
      profileButton?.click();
    });

    expect(host.textContent).toContain("Job history restricted");
    expect(host.textContent).not.toContain("84,000");
    expect(fetchMock.mock.calls.some(([url]) => String(url).includes("/job-history"))).toBe(false);
  });

  it("loads job history and shows add/edit/delete controls when history rights are granted", async () => {
    const fetchMock = mockHrFetch([
      { id: 10, employee_code: "E-001", job_code: "J-001", department_code: "D-001", effective_date: "2025-01-01", salary: 84000, is_deleted: false, stamp: "CREATED" },
    ]);

    await act(async () => {
      root.render(
        <HROrganizationScreens
          activeTab="Employees"
          onTabChange={() => undefined}
          role="User"
          canViewJobHistory={true}
          grantedRights={["view_job_history", "add_job_history", "edit_job_history", "delete_job_history"]}
        />,
      );
    });

    const profileButton = host.querySelector<HTMLButtonElement>('button[aria-label="View profile for Juan Reyes"]');
    await act(async () => {
      profileButton?.click();
    });

    expect(fetchMock.mock.calls.some(([url]) => String(url).includes("/api/hr/employees/E-001/job-history"))).toBe(true);
    expect(host.textContent).toContain("84,000");
    expect(host.textContent).toContain("Add entry");
    expect(host.textContent).toContain("Edit");
    expect(host.textContent).toContain("Delete");
  });
});
