import { NextResponse } from "next/server";
import crypto from "crypto";
import { writeClient, privateId } from "@/lib/sanityWrite";
import { verifyTurnstile } from "@/lib/verifyTurnstile";
import { signPayload } from "@/lib/signPayload";
import { rateLimit, clientKey } from "@/lib/rateLimit";
import { getWebCatalog } from "@/lib/getWebCatalog";
import { computeOrderTotal } from "@/lib/webCatalog";
import { notifyEmail } from "@/lib/notifyEmail";
import { reportError } from "@/lib/report";
import { EMAIL_RE } from "@/lib/intakeOptions";

// supportPlanKey and extraPages are legacy keys from order tabs opened before
// the quote form shipped. They are accepted and ignored.
const ALLOWED_KEYS = new Set([
  "fullName", "email", "phone", "businessName", "tierKey", "addonKeys", "notes",
  "turnstile_token", "extraPages", "supportPlanKey",
]);

function cleanString(v: unknown, max: number): string {
  return typeof v === "string" ? v.slice(0, max) : "";
}
function cleanArray(v: unknown, maxItems: number): string[] {
  return Array.isArray(v)
    ? v.filter((x): x is string => typeof x === "string").map((x) => x.slice(0, 64)).slice(0, maxItems)
    : [];
}

/**
 * POST /api/web-order
 * Receives a quote request from the /order form. Verifies Turnstile,
 * computes the total server-side for internal use, stores it as a `webOrder`
 * document for the admin Studio, and optionally forwards to n8n.
 */
export async function POST(request: Request) {
  try {
    const limit = rateLimit(clientKey(request, "web-order"), 5, 60_000);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Too many requests. Please try again shortly." },
        { status: 429, headers: { "Retry-After": String(limit.retryAfter) } }
      );
    }

    const parsed: unknown = await request.json().catch(() => null);
    if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
      return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
    }
    const raw = parsed as Record<string, unknown>;

    const unexpected = Object.keys(raw).find((k) => !ALLOWED_KEYS.has(k));
    if (unexpected !== undefined) {
      return NextResponse.json({ error: `Unexpected field: ${unexpected}` }, { status: 400 });
    }

    const fullName = cleanString(raw.fullName, 120).trim();
    const email = cleanString(raw.email, 254).trim();
    const phone = cleanString(raw.phone, 40).trim();
    const businessName = cleanString(raw.businessName, 160).trim();
    const tierKey = cleanString(raw.tierKey, 64).trim();
    const notes = cleanString(raw.notes, 2000).trim();

    if (!fullName || !email || !tierKey) {
      return NextResponse.json(
        { error: "Missing required fields: name, email, tier" },
        { status: 400 }
      );
    }
    if (!EMAIL_RE.test(email)) {
      return NextResponse.json({ error: "Invalid email address" }, { status: 400 });
    }

    // Load the catalog. Unknown tiers fail before Turnstile runs.
    const catalog = await getWebCatalog({ failOpen: true });
    const tier = catalog.tiers.find((t) => t.key === tierKey);
    if (!tier) {
      return NextResponse.json({ error: "Unknown option" }, { status: 400 });
    }

    if (!(await verifyTurnstile(typeof raw.turnstile_token === "string" ? raw.turnstile_token : undefined))) {
      return NextResponse.json({ error: "Bot verification failed" }, { status: 403 });
    }

    // Keep only add-ons a client may order and the tier does not already bundle.
    // Hosting tiers are set by Luwah. Everything else is dropped silently.
    const addonKeys = cleanArray(raw.addonKeys, 20).filter((k) =>
      catalog.addons.some(
        (a) =>
          a.key === k &&
          a.orderable !== false &&
          !(tier.includedAddons || []).includes(k) &&
          !(a.includedIn || []).includes(tierKey)
      )
    );

    // The total is computed on the server for internal use only. extraPages is
    // a tolerated legacy key and its value is ignored.
    const extraPages = 0;
    const totals = computeOrderTotal(catalog, { tierKey, addonKeys, extraPages });
    if (!totals.tierName) {
      return NextResponse.json({ error: "Unknown option" }, { status: 400 });
    }

    const submissionId = crypto.randomUUID();
    const ipHash = crypto
      .createHash("sha256")
      .update(request.headers.get("x-forwarded-for") || "unknown")
      .digest("hex")
      .slice(0, 16);
    const submittedAt = new Date().toISOString();

    let stored = false;
    if (writeClient) {
      try {
        await writeClient.create({
          _type: "webOrder",
          status: "new",
          submissionId,
          fullName,
          email,
          phone,
          businessName,
          tierKey,
          tierName: totals.tierName,
          extraPages,
          addonKeys,
          supportPlanKey: "",
          estimatedTotal: totals.total,
          hasVariableItems: totals.hasVariableItems,
          notes,
          submittedAt,
          ipHash,
          _id: privateId(),
        });
        stored = true;
      } catch (err) {
        reportError("api.web-order.store", err);
      }
    }

    if (stored) {
      await notifyEmail({
        subject: `New Luwah Technologies Web Order from ${fullName}`,
        heading: `New web order: ${totals.tierName}`,
        badge: "New Order",
        rows: [
          { label: "Name", value: fullName },
          { label: "Email", value: email },
          { label: "Phone", value: phone },
          { label: "Business", value: businessName },
          { label: "Tier", value: totals.tierName },
          { label: "Add-ons", value: addonKeys.join(", ") },
          { label: "Estimated total", value: `$${totals.total.toLocaleString("en-US")}${totals.hasVariableItems ? " + quoted items" : ""}` },
        ],
        quote: notes.slice(0, 1000),
        note: "Logged in Studio under Web Orders. Send a quote within 24 to 48 hours.",
        ctaUrl: "https://luwahtechnologies.com/studio/structure/webOrders",
        ctaLabel: "View in Studio",
      });
    }

    // Optional n8n forward. Off until the webhook env var is set.
    const webhookUrl = process.env.N8N_WEB_WEBHOOK_URL;
    let delivered = false;
    if (webhookUrl) {
      const payload = {
        form_type: "web-order",
        submission_id: submissionId,
        fullName,
        email,
        phone,
        businessName,
        tierKey,
        tierName: totals.tierName,
        addonKeys,
        extraPages,
        supportPlanKey: "",
        estimatedTotal: totals.total,
        hasVariableItems: totals.hasVariableItems,
        notes,
        metadata: { submitted_at: submittedAt, ip_hash: ipHash },
      };
      try {
        const res = await fetch(webhookUrl, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Webhook-Signature": signPayload(payload),
          },
          body: JSON.stringify(payload),
          signal: AbortSignal.timeout(10000),
        });
        delivered = res.ok;
      } catch (err) {
        reportError("api.web-order.n8n", err);
      }
    }

    if (!stored && !delivered) {
      return NextResponse.json(
        { error: "Order could not be saved. Please email hello@luwahtechnologies.com" },
        { status: 502 }
      );
    }

    return NextResponse.json({
      success: true,
      submission_id: submissionId,
    });
  } catch (error) {
    reportError("api.web-order", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
