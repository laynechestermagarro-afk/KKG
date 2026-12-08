// @vitest-environment jsdom
import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ModalDialog } from "./hr-organization-screens";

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
