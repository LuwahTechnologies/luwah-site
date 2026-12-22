"use client";

import { useEffect, useState } from "react";

export const CONSENT_KEY = "luwah-analytics-consent";
export const CONSENT_EVENT = "luwah-consent-change";

export type Consent = "granted" | "denied";

// Global Privacy Control is an opt-out signal. It overrides any stored choice.
export function gpcEnabled(): boolean {
  return (
    typeof navigator !== "undefined" &&
    (navigator as Navigator & { globalPrivacyControl?: boolean })
      .globalPrivacyControl === true
  );
}

export function readConsent(): Consent | null {
  if (gpcEnabled()) return "denied";
  try {
    const v = window.localStorage.getItem(CONSENT_KEY);
    return v === "granted" || v === "denied" ? v : null;
  } catch {
    return null;
  }
}

function writeConsent(value: Consent) {
  try {
    window.localStorage.setItem(CONSENT_KEY, value);
  } catch {
    // Storage blocked. The choice holds for this page view only.
  }
  window.dispatchEvent(new CustomEvent(CONSENT_EVENT, { detail: value }));
}

// Both buttons share one class string so neither is visually favored.
const BUTTON_CLASS =
  "min-h-11 min-w-24 rounded-md border px-5 py-2 text-sm font-semibold";
const BUTTON_STYLE = {
  borderColor: "var(--color-text-primary)",
  color: "var(--color-text-primary)",
  background: "transparent",
};

export function ConsentBanner() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    setVisible(readConsent() === null);
  }, []);

  if (!visible) return null;

  function choose(value: Consent) {
    writeConsent(value);
    setVisible(false);
  }

  return (
    <div
      role="region"
      aria-label="Analytics consent"
      className="fixed inset-x-0 bottom-0 z-50 border-t p-4"
      style={{
        background: "var(--color-bg-primary, #fff)",
        color: "var(--color-text-primary)",
        borderColor: "var(--color-text-primary)",
      }}
    >
      <div className="mx-auto flex max-w-3xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm">
          May we use Google Analytics to count visits and form submissions?
          Accepting sets analytics cookies. Google&apos;s tag also loads either
          way and sets no cookies until you accept. See our{" "}
          <a href="/privacy#cookies" className="underline">
            privacy policy
          </a>
          .
        </p>
        <div className="flex gap-3">
          <button type="button" className={BUTTON_CLASS} style={BUTTON_STYLE} onClick={() => choose("granted")}>
            Accept
          </button>
          <button type="button" className={BUTTON_CLASS} style={BUTTON_STYLE} onClick={() => choose("denied")}>
            Decline
          </button>
        </div>
      </div>
    </div>
  );
}
