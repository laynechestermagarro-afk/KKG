// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AuthField, AuthFrame, PasswordToggle } from "./auth-layout";

describe("AuthFrame, AuthField, and PasswordToggle", () => {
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
  });

  it("renders Dark Mode Command Center auth shell with accessible fields and password toggle", () => {
    const onToggle = vi.fn();

    act(() =>
      root.render(
        <AuthFrame
          eyebrow="Welcome back"
          title="Sign in to your workspace"
          description="Use your approved Hope, Inc. account to continue."
        >
          <AuthField
            name="password"
            label="Password"
            type="password"
            autoComplete="current-password"
            placeholder="Enter your password"
            hint="Use at least 8 characters."
            trailing={<PasswordToggle visible={false} onToggle={onToggle} />}
          />
        </AuthFrame>,
      ),
    );

    const main = host.querySelector("main");
    expect(main?.getAttribute("data-erp-theme")).toBe("auth");
    expect(host.textContent).toContain("KKG");
    expect(host.textContent).toContain("Command Center");
    expect(host.querySelector('img[alt="KKG logo"]')).not.toBeNull();

    const input = host.querySelector<HTMLInputElement>("input#password");
    expect(input?.getAttribute("aria-describedby")).toBe("password-hint");
    expect(host.querySelector("#password-hint")?.textContent).toBe("Use at least 8 characters.");

    const toggle = host.querySelector<HTMLButtonElement>('button[aria-label="Show password"]');
    expect(toggle).not.toBeNull();
    act(() => toggle?.click());
    expect(onToggle).toHaveBeenCalledTimes(1);
  });
});
