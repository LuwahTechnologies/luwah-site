import { NextResponse } from "next/server";
import crypto from "crypto";
import { writeClient } from "@/lib/sanityWrite";
import { rateLimit, clientKey } from "@/lib/rateLimit";
import { reportError } from "@/lib/report";
import { signPayload } from "@/lib/signPayload";

const PARTIAL_SOURCES = ["consultation", "build-intake", "automation-intake", "order"] as const;

/**
 * POST /api/partial
 *
 * Captures an abandoned lead when the user completes an early step of the
 * intake form. Replaces the old browser-to-n8n call, which exposed an
 * unauthenticated public webhook. One document per email, updated in place as
 * the user advances, so the admin sees the furthest step reached, not duplicates.
 */
export async function POST(request: Request) {
  try {
    // Looser limit: this fires once per intake step as the user advances.
    const limit = rateLimit(clientKey(request, "partial"), 15, 60_000);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Too many requests." },
        { status: 429, headers: { "Retry-After": String(limit.retryAfter) } }
      );
    }

    const body = await request.json().catch(() => ({}));
    const name = typeof body.name === "string" ? body.name.slice(0, 200) : "";
    const email = typeof body.email === "string" ? body.email.slice(0, 200) : "";
    // Clamped: n8n stores step in a TINYINT, and an overflow would break its dedupe record.
    const step = Number.isInteger(body.step) ? Math.min(Math.max(body.step, 1), 10) : 1;
    // Allowlist, so a client cannot put arbitrary text in the follow-up alert.
    const formSource = PARTIAL_SOURCES.find((s) => s === body.source) ?? "consultation";

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return NextResponse.json({ error: "Invalid email" }, { status: 400 });
    }

    if (writeClient) {
      // Deterministic id keyed on email keeps one row per abandoning person.
      const id = `partial.${crypto.createHash("sha256").update(email).digest("hex").slice(0, 24)}`;
      try {
        await writeClient.createOrReplace({
          _id: id,
          _type: "submission",
          status: "new",
          formType: "partial",
          leadStatus: `partial-step-${step}`,
          fullName: name,
          email,
          submittedAt: new Date().toISOString(),
          ipHash: crypto
            .createHash("sha256")
            .update(request.headers.get("x-forwarded-for") || "unknown")
            .digest("hex")
            .slice(0, 16),
          source: `intake-step-${step}`,
        });
      } catch (err) {
        reportError("api.partial.store", err);
      }
    }

    // Signed server-side forward. n8n waits, skips anyone who finished the form,
    // then emails the lead and alerts the owner. Base is the n8n webhook root.
    const base = process.env.NEXT_PUBLIC_N8N_PARTIAL_WEBHOOK_URL;
    if (!base) {
      // Unset means no follow-up ever fires. Report it instead of skipping silently.
      reportError("api.partial.n8n", new Error("NEXT_PUBLIC_N8N_PARTIAL_WEBHOOK_URL is not set"));
    } else {
      try {
        const payload = { name, email, step, source: formSource, timestamp: new Date().toISOString() };
        const res = await fetch(`${base.replace(/\/+$/, "")}/intake-partial`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Webhook-Signature": signPayload(payload),
          },
          body: JSON.stringify(payload),
          signal: AbortSignal.timeout(8000),
        });
        if (!res.ok) reportError("api.partial.n8n", new Error(`n8n responded ${res.status}`));
      } catch (err) {
        reportError("api.partial.n8n", err);
      }
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    reportError("api.partial", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
