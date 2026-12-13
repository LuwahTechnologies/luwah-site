"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Turnstile } from "@/components/Turnstile";
import { trackEvent } from "@/components/Analytics";
import { EMAIL_RE } from "@/lib/emailRe";
import type { PublicCatalog } from "@/lib/publicCatalog";

const inputStyle: React.CSSProperties = {
  backgroundColor: "var(--color-bg-input)",
  border: "1px solid var(--color-border)",
  color: "var(--color-text-primary)",
  fontFamily: "var(--font-body)",
};

const inputClass = "min-h-11 w-full rounded-lg px-4 py-3 text-base intake-focus sm:text-sm";
const labelClass = "mb-1.5 block text-sm font-medium";
const NOTES_MAX = 2000;
const NOTES_COUNT_AT = 1800;

type FieldName = "fullName" | "email" | "tierKey" | "turnstile";

export function OrderForm({ catalog }: { catalog: PublicCatalog }) {
  const [form, setForm] = useState({ fullName: "", email: "", phone: "", businessName: "", notes: "" });
  const [tierKey, setTierKey] = useState("");
  const [addonKeys, setAddonKeys] = useState<string[]>([]);
  const [errors, setErrors] = useState<Partial<Record<FieldName, string>>>({});
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [resetSignal, setResetSignal] = useState(0);
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");

  const nameRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const tierRef = useRef<HTMLSelectElement>(null);
  const sentRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (status === "sent") sentRef.current?.focus();
  }, [status]);

  const handleToken = useCallback((t: string) => setTurnstileToken(t), []);
  const handleExpire = useCallback(() => setTurnstileToken(null), []);

  if (catalog.tiers.length === 0) {
    return (
      <p className="card p-6 text-sm" style={{ color: "var(--color-text-secondary)" }}>
        Website quotes are paused. Email hello@luwahtechnologies.com.
      </p>
    );
  }

  const tier = catalog.tiers.find((t) => t.key === tierKey);
  const isIncluded = (addonIncludedIn: string[]) => !!tierKey && addonIncludedIn.includes(tierKey);

  const toggleAddon = (key: string) =>
    setAddonKeys((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));

  const validate = () => {
    const next: Partial<Record<FieldName, string>> = {};
    if (!form.fullName.trim()) next.fullName = "Enter your full name.";
    const email = form.email.trim();
    if (!email) next.email = "Enter your email address.";
    else if (!EMAIL_RE.test(email)) next.email = "Enter a valid email address.";
    if (!tierKey) next.tierKey = "Choose an option.";
    if (!turnstileToken) next.turnstile = "Complete the security check above.";
    setErrors(next);
    if (next.fullName) nameRef.current?.focus();
    else if (next.email) emailRef.current?.focus();
    else if (next.tierKey) tierRef.current?.focus();
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (status === "sending") return;
    if (!validate()) return;
    setStatus("sending");
    try {
      const sendAddons = addonKeys.filter((k) => {
        const a = catalog.addons.find((x) => x.key === k);
        return a && !isIncluded(a.includedIn);
      });
      const res = await fetch("/api/web-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: form.fullName.trim(),
          email: form.email.trim(),
          phone: form.phone.trim(),
          businessName: form.businessName.trim(),
          tierKey,
          addonKeys: sendAddons,
          notes: form.notes.trim(),
          turnstile_token: turnstileToken,
        }),
      });
      if (!res.ok) throw new Error("Failed");
      setStatus("sent");
      trackEvent("generate_lead", { form_name: "order_quote" });
    } catch {
      setTurnstileToken(null);
      setResetSignal((n) => n + 1);
      setStatus("error");
    }
  };

  if (status === "sent") {
    return (
      <div className="card mx-auto max-w-xl p-6 text-center sm:p-10">
        <h2 ref={sentRef} tabIndex={-1} className="mb-3 text-2xl font-bold intake-focus" style={{ fontFamily: "var(--font-display)" }}>
          Request received
        </h2>
        <p className="mb-6 text-sm" style={{ color: "var(--color-text-secondary)" }}>
          Thanks. We will send a quote within 24 to 48 hours. To speed up the build, complete the
          intake form next so we have your brand, pages, and content.
        </p>
        <Link href="/intake/website" className="btn-primary">
          Continue to build intake
        </Link>
      </div>
    );
  }

  const errorStyle: React.CSSProperties = { color: "#ef4444" };

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
      <p className="text-sm" style={{ color: "var(--color-text-secondary)" }}>Fields marked * are required.</p>
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="order-name" className={labelClass}>Full name *</label>
          <input id="order-name" ref={nameRef} type="text" autoComplete="name" required
            maxLength={120} value={form.fullName}
            aria-invalid={!!errors.fullName} aria-describedby={errors.fullName ? "order-name-err" : undefined}
            onChange={(e) => setForm({ ...form, fullName: e.target.value })}
            className={inputClass} style={inputStyle} />
          {errors.fullName && <p id="order-name-err" className="mt-1 text-xs" style={errorStyle}>{errors.fullName}</p>}
        </div>
        <div>
          <label htmlFor="order-email" className={labelClass}>Email *</label>
          <input id="order-email" ref={emailRef} type="email" autoComplete="email" required
            maxLength={254} value={form.email}
            aria-invalid={!!errors.email} aria-describedby={errors.email ? "order-email-err" : undefined}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            className={inputClass} style={inputStyle} />
          {errors.email && <p id="order-email-err" className="mt-1 text-xs" style={errorStyle}>{errors.email}</p>}
        </div>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="order-phone" className={labelClass}>Phone</label>
          <input id="order-phone" type="tel" autoComplete="tel" maxLength={40} value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
            className={inputClass} style={inputStyle} />
        </div>
        <div>
          <label htmlFor="order-business" className={labelClass}>Business name</label>
          <input id="order-business" type="text" autoComplete="organization" maxLength={160}
            value={form.businessName}
            onChange={(e) => setForm({ ...form, businessName: e.target.value })}
            className={inputClass} style={inputStyle} />
        </div>
      </div>

      <div>
        <label htmlFor="order-tier" className={labelClass}>Which option fits best? *</label>
        <select id="order-tier" ref={tierRef} required value={tierKey}
          aria-invalid={!!errors.tierKey} aria-describedby={errors.tierKey ? "order-tier-err" : undefined}
          onChange={(e) => setTierKey(e.target.value)}
          className={inputClass} style={inputStyle}>
          <option value="" disabled>Choose an option</option>
          {catalog.tiers.map((t) => (
            <option key={t.key} value={t.key}>{t.pages ? `${t.name}: ${t.pages}` : t.name}</option>
          ))}
        </select>
        {errors.tierKey && <p id="order-tier-err" className="mt-1 text-xs" style={errorStyle}>{errors.tierKey}</p>}

        {tier && (
          <div className="mt-3 text-sm" style={{ color: "var(--color-text-secondary)" }}>
            {tier.summary && <p className="mb-2">{tier.summary}</p>}
            {tier.features.length > 0 && (
              <ul className="list-disc pl-5">
                {tier.features.map((f) => <li key={f}>{f}</li>)}
              </ul>
            )}
            {tier.quoteOnly && <p className="mt-2 font-medium">Quoted after a discovery call.</p>}
          </div>
        )}
      </div>

      {catalog.addons.length > 0 && (
        <details className="card">
          <summary className="flex min-h-11 cursor-pointer items-center px-4 py-3 text-sm font-medium">
            Add features (optional)
          </summary>
          <fieldset className="flex flex-col gap-1 px-4 pb-4">
            <legend className="sr-only">Optional features</legend>
            {catalog.addons.map((a) => {
              const included = isIncluded(a.includedIn);
              const checked = included || addonKeys.includes(a.key);
              const id = `order-addon-${a.key}`;
              return (
                <label key={a.key} htmlFor={id}
                  className="flex min-h-11 items-start gap-3 py-2"
                  style={{ opacity: included ? 0.75 : 1, cursor: included ? "default" : "pointer" }}>
                  <input id={id} type="checkbox" checked={checked} disabled={included}
                    onChange={() => toggleAddon(a.key)}
                    className="mt-0.5 h-5 w-5 shrink-0" />
                  <span className="text-sm">
                    {a.name}
                    {included && (
                      <span className="ml-2 text-xs" style={{ color: "var(--color-copper)" }}>
                        Included in this option
                      </span>
                    )}
                    {a.description && (
                      <span className="mt-0.5 block text-xs" style={{ color: "var(--color-text-muted)" }}>
                        {a.description}
                      </span>
                    )}
                  </span>
                </label>
              );
            })}
          </fieldset>
        </details>
      )}

      <div>
        <label htmlFor="order-notes" className={labelClass}>Notes</label>
        <textarea id="order-notes" rows={4} maxLength={NOTES_MAX} value={form.notes}
          onChange={(e) => setForm({ ...form, notes: e.target.value })}
          className={inputClass} style={inputStyle} />
        {form.notes.length > NOTES_COUNT_AT && (
          <p className="mt-1 text-xs" style={{ color: "var(--color-text-muted)" }}>
            {form.notes.length} of {NOTES_MAX}
          </p>
        )}
      </div>

      <div className="a11y-embed-slot max-w-full min-w-0 overflow-x-auto">
        <Turnstile onToken={handleToken} onExpire={handleExpire} resetSignal={resetSignal} />
      </div>
      {errors.turnstile && <p role="alert" className="text-xs" style={errorStyle}>{errors.turnstile}</p>}

      <button type="submit" disabled={status === "sending"} aria-busy={status === "sending"}
        className="btn-primary min-h-11 w-full justify-center">
        {status === "sending" ? "Sending..." : "Request a Quote"}
      </button>

      <div role="alert">
        {status === "error" && (
          <p className="text-center text-sm" style={errorStyle}>
            Something went wrong. Please try again or email hello@luwahtechnologies.com.
          </p>
        )}
      </div>
    </form>
  );
}
