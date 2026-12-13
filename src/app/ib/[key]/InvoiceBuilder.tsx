"use client";

import { useState } from "react";
import type { WebCatalog } from "@/lib/webCatalog";

type Line = {
  id: string;
  description: string;
  qty: number;
  unitCents: number;
  unitText: string; // raw dollars text so typing "12." does not jump
  unitError?: boolean;
  flag?: string;
};

type Client = {
  name: string;
  business: string;
  email: string;
  invoiceNumber: string;
  date: string;
  notes: string;
};

const FLAG = "From, edit before sending";
const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const money = (cents: number) => usd.format(cents / 100);

function todayLocal() {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

let seq = 0;
function makeLine(description: string, unitCents: number, flag?: string): Line {
  seq += 1;
  return {
    id: `l${seq}`,
    description,
    qty: 1,
    unitCents,
    unitText: (unitCents / 100).toFixed(2),
    flag,
  };
}

function parseLabel(label: string | undefined, unit: "mo" | "hr"): number | null {
  const m = label?.match(unit === "mo" ? /^\$([\d,]+)\/mo$/ : /^\$([\d,]+)\/hr$/);
  return m ? parseInt(m[1].replace(/,/g, ""), 10) * 100 : null;
}

const sum = (lines: Line[]) => lines.reduce((t, l) => t + l.qty * l.unitCents, 0);

const field =
  "min-h-11 w-full rounded border border-[var(--color-border-hover)] bg-[var(--color-bg-input)] px-3 text-[var(--color-text-primary)]";
const btn =
  "min-h-11 rounded border border-[var(--color-copper-border)] px-4 font-medium text-[var(--color-copper)] hover:bg-[var(--color-copper-subtle)] disabled:opacity-40";

export default function InvoiceBuilder({
  catalog,
  signoutAction,
}: {
  catalog: WebCatalog;
  signoutAction: string;
}) {
  const [client, setClient] = useState<Client>({
    name: "",
    business: "",
    email: "",
    invoiceNumber: "",
    date: todayLocal(),
    notes: "",
  });
  const [oneTime, setOneTime] = useState<Line[]>([]);
  const [recurring, setRecurring] = useState<Line[]>([]);
  const [pick, setPick] = useState("");

  function addFromCatalog() {
    const [kind, key] = pick.split(":");
    const one: Line[] = [];
    const rec: Line[] = [];
    if (kind === "tier") {
      const t = catalog.tiers.find((x) => x.key === key);
      if (t) one.push(makeLine(`${t.name} (${t.pages})`, t.price * 100, t.cta ? FLAG : undefined));
    } else if (kind === "page") {
      one.push(makeLine("Additional page", catalog.perPagePrice * 100));
    } else if (kind === "addon") {
      const a = catalog.addons.find((x) => x.key === key);
      if (a) {
        if (a.oneTime > 0) one.push(makeLine(a.name, a.oneTime * 100, a.variable ? FLAG : undefined));
        else if (a.variable) one.push(makeLine(a.name, 0, FLAG));
        const mo = parseLabel(a.monthlyLabel, "mo");
        if (mo !== null) rec.push(makeLine(`${a.name}, monthly`, mo));
      }
    } else if (kind === "care") {
      const p = catalog.supportPlans.find((x) => x.key === key);
      if (p) {
        const mo = parseLabel(p.priceLabel, "mo");
        const hr = parseLabel(p.priceLabel, "hr");
        if (mo !== null) rec.push(makeLine(p.name, mo));
        else if (hr !== null) one.push(makeLine("Hourly work, Pay as you go", hr));
      }
    }
    if (one.length) setOneTime((l) => [...l, ...one]);
    if (rec.length) setRecurring((l) => [...l, ...rec]);
    setPick("");
  }

  const update = (set: typeof setOneTime) => (id: string, patch: Partial<Line>) =>
    set((ls) => ls.map((l) => (l.id === id ? { ...l, ...patch } : l)));
  const remove = (set: typeof setOneTime) => (id: string) =>
    set((ls) => ls.filter((l) => l.id !== id));

  const oneTimeTotal = sum(oneTime);
  const monthlyTotal = sum(recurring);
  const empty = oneTime.length + recurring.length === 0;
  const hostingKeys = new Set(catalog.addons.filter((a) => a.oneTime === 0 && a.monthlyLabel).map((a) => a.key));
  const addonOptions = catalog.addons.filter((a) => !hostingKeys.has(a.key));
  const hostingOptions = catalog.addons.filter((a) => hostingKeys.has(a.key));
  const careOptions = catalog.supportPlans.filter(
    (p) => parseLabel(p.priceLabel, "mo") !== null || parseLabel(p.priceLabel, "hr") !== null
  );

  const printButton = (
    <button type="button" className={btn} disabled={empty} onClick={() => window.print()}>
      Print or save as PDF
    </button>
  );

  return (
    <div className="text-[var(--color-text-primary)]">
      <div className="print:hidden mx-auto max-w-4xl px-4 py-6 flex flex-col gap-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-xl font-semibold">Invoice builder</h1>
          <div className="flex gap-3">
            {printButton}
            <form method="post" action={signoutAction}>
              <button type="submit" className={btn}>
                Sign out
              </button>
            </form>
          </div>
        </div>

        <details open className="rounded border border-[var(--color-border-hover)] p-3">
          <summary className="min-h-11 cursor-pointer font-medium leading-[2.75rem]">Client details</summary>
          <div className="grid gap-3 sm:grid-cols-2 mt-2">
            {(
              [
                ["name", "Client name", "text"],
                ["business", "Business", "text"],
                ["email", "Email", "email"],
                ["invoiceNumber", "Invoice number", "text"],
                ["date", "Date", "date"],
              ] as const
            ).map(([k, label, type]) => (
              <label key={k} className="flex flex-col gap-1 text-sm">
                {label}
                <input
                  type={type}
                  className={field}
                  value={client[k]}
                  onChange={(e) => setClient({ ...client, [k]: e.target.value })}
                />
              </label>
            ))}
            <label className="flex flex-col gap-1 text-sm sm:col-span-2">
              Notes
              <textarea
                rows={3}
                className={`${field} py-2`}
                value={client.notes}
                onChange={(e) => setClient({ ...client, notes: e.target.value })}
              />
            </label>
          </div>
        </details>

        <div className="flex flex-col gap-2 sm:flex-row">
          <select
            aria-label="Add from catalog"
            className={field}
            value={pick}
            onChange={(e) => setPick(e.target.value)}
          >
            <option value="">Add from catalog</option>
            <optgroup label="Tiers">
              {catalog.tiers.map((t) => (
                <option key={t.key} value={`tier:${t.key}`}>
                  {t.name}
                </option>
              ))}
            </optgroup>
            <optgroup label="Extra page">
              <option value="page:extra">Additional page</option>
            </optgroup>
            <optgroup label="Add-ons">
              {addonOptions.map((a) => (
                <option key={a.key} value={`addon:${a.key}`}>
                  {a.name}
                </option>
              ))}
            </optgroup>
            <optgroup label="Care plans">
              {careOptions.map((p) => (
                <option key={p.key} value={`care:${p.key}`}>
                  {p.name}
                </option>
              ))}
            </optgroup>
            <optgroup label="Hosting">
              {hostingOptions.map((a) => (
                <option key={a.key} value={`addon:${a.key}`}>
                  {a.name}
                </option>
              ))}
            </optgroup>
          </select>
          <button type="button" className={btn} disabled={!pick} onClick={addFromCatalog}>
            Add
          </button>
        </div>

        {empty && (
          <p className="text-[var(--color-text-secondary)]">
            Add a line from the catalog or start a blank line.
          </p>
        )}

        <Section
          title="One-time"
          lines={oneTime}
          total={oneTimeTotal}
          onAdd={() => setOneTime((l) => [...l, makeLine("", 0)])}
          onChange={update(setOneTime)}
          onRemove={remove(setOneTime)}
        />

        <details open={recurring.length > 0} className="rounded border border-[var(--color-border-hover)] p-3">
          <summary className="min-h-11 cursor-pointer font-medium leading-[2.75rem]">Monthly</summary>
          <Section
            title="Monthly"
            hideTitle
            lines={recurring}
            total={monthlyTotal}
            onAdd={() => setRecurring((l) => [...l, makeLine("", 0)])}
            onChange={update(setRecurring)}
            onRemove={remove(setRecurring)}
          />
        </details>

        <div className="flex">{printButton}</div>
      </div>

      <section className="invoice-print hidden print:block p-8 text-sm">
        <h2 className="text-2xl font-semibold">Luwah Technologies LLC</h2>
        <p>hello@luwahtechnologies.com</p>
        <p>(720) 421-7184</p>
        <div className="mt-6 flex justify-between gap-6">
          <div>
            <p className="font-semibold">Bill to</p>
            {client.name && <p>{client.name}</p>}
            {client.business && <p>{client.business}</p>}
            {client.email && <p>{client.email}</p>}
          </div>
          <div className="text-right">
            {client.invoiceNumber && <p>Invoice {client.invoiceNumber}</p>}
            <p>{client.date}</p>
          </div>
        </div>
        <PrintTable title="One-time" lines={oneTime} total={oneTimeTotal} totalLabel="One-time total" />
        {recurring.length > 0 && (
          <PrintTable title="Monthly" lines={recurring} total={monthlyTotal} totalLabel="Monthly total" />
        )}
        {client.notes && <p className="mt-6 whitespace-pre-wrap">{client.notes}</p>}
        <p className="mt-6 text-xs">{catalog.legal}</p>
      </section>
    </div>
  );
}

function PrintTable({
  title,
  lines,
  total,
  totalLabel,
}: {
  title: string;
  lines: Line[];
  total: number;
  totalLabel: string;
}) {
  if (lines.length === 0) return null;
  return (
    <div className="mt-6">
      <h3 className="font-semibold">{title}</h3>
      <table className="mt-1 w-full border-collapse">
        <thead>
          <tr className="border-b border-black text-left">
            <th className="py-1">Description</th>
            <th className="py-1 text-right">Qty</th>
            <th className="py-1 text-right">Unit</th>
            <th className="py-1 text-right">Total</th>
          </tr>
        </thead>
        <tbody>
          {lines.map((l) => (
            <tr key={l.id} className="border-b border-black/20">
              <td className="py-1">{l.description}</td>
              <td className="py-1 text-right">{l.qty}</td>
              <td className="py-1 text-right">{money(l.unitCents)}</td>
              <td className="py-1 text-right">{money(l.qty * l.unitCents)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <td colSpan={3} className="py-1 text-right font-semibold">
              {totalLabel}
            </td>
            <td className="py-1 text-right font-semibold">{money(total)}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

function Section({
  title,
  hideTitle,
  lines,
  total,
  onAdd,
  onChange,
  onRemove,
}: {
  title: string;
  hideTitle?: boolean;
  lines: Line[];
  total: number;
  onAdd: () => void;
  onChange: (id: string, patch: Partial<Line>) => void;
  onRemove: (id: string) => void;
}) {
  const addId = `ib-add-${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
  return (
    <div className="flex flex-col gap-3">
      {!hideTitle && <h2 className="font-medium">{title}</h2>}
      {lines.length > 0 && (
        <div className="hidden md:grid md:grid-cols-[1fr_5rem_8rem_7rem_6rem] gap-2 text-xs text-[var(--color-text-secondary)]">
          <span>Description</span>
          <span>Qty</span>
          <span>Unit (USD)</span>
          <span className="text-right">Total</span>
          <span />
        </div>
      )}
      {lines.map((l, i) => (
        <div
          key={l.id}
          className="flex flex-col gap-2 rounded border border-[var(--color-border-hover)] p-3 md:grid md:grid-cols-[1fr_5rem_8rem_7rem_6rem] md:items-center md:rounded-none md:border-0 md:border-b md:p-0 md:py-2"
        >
          <div className="flex flex-col gap-1">
            <input
              aria-label={`${title} description, line ${i + 1}`}
              className={field}
              value={l.description}
              onChange={(e) => onChange(l.id, { description: e.target.value })}
            />
            {l.flag && (
              <span className="self-start rounded bg-[var(--color-copper-subtle)] px-2 text-xs text-[var(--color-copper)]">
                {l.flag}
              </span>
            )}
          </div>
          <div className="grid grid-cols-2 gap-2 md:contents">
            <input
              aria-label={`Quantity, line ${i + 1}`}
              type="number"
              inputMode="numeric"
              min={0}
              max={999}
              step={1}
              className={field}
              value={l.qty}
              onChange={(e) => {
                const n = Math.round(parseFloat(e.target.value));
                onChange(l.id, { qty: Number.isFinite(n) ? Math.min(999, Math.max(0, n)) : 0 });
              }}
            />
            <div className="flex flex-col gap-1">
              <input
                aria-label={`Unit price in dollars, line ${i + 1}`}
                type="number"
                inputMode="decimal"
                min={0}
                max={1000000}
                step="0.01"
                className={field}
                value={l.unitText}
                aria-invalid={l.unitError || undefined}
                aria-describedby={l.unitError ? `${l.id}-unit-err` : undefined}
                onChange={(e) => {
                  const text = e.target.value;
                  const v = parseFloat(text);
                  const ok = Number.isFinite(v) && v >= 0 && v <= 1000000;
                  onChange(l.id, {
                    unitText: text,
                    unitCents: ok ? Math.round(v * 100) : 0,
                    unitError: !ok,
                    flag: undefined,
                  });
                }}
              />
              {l.unitError && <span id={`${l.id}-unit-err`} className="text-xs text-red-400">Enter an amount from 0 to 1,000,000.</span>}
            </div>
          </div>
          <div className="flex items-center justify-between gap-2 md:contents">
            <span className="font-medium md:text-right">{money(l.qty * l.unitCents)}</span>
            <button
              type="button"
              className={btn}
              aria-label={`Remove ${title} line ${i + 1}`}
              onClick={() => {
                onRemove(l.id);
                // The row unmounts and takes focus with it. Send focus to the add button.
                requestAnimationFrame(() => document.getElementById(`${addId}`)?.focus());
              }}
            >
              Remove
            </button>
          </div>
        </div>
      ))}
      <div className="flex items-center justify-between gap-3">
        <button type="button" id={addId} className={btn} onClick={onAdd}>
          Add blank line
        </button>
        <p className="font-semibold">
          {title === "Monthly" ? "Monthly total" : "One-time total"}: {money(total)}
        </p>
      </div>
    </div>
  );
}
