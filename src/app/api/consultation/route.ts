import { NextResponse } from "next/server";
import crypto from "crypto";
import { saveSubmission } from "@/lib/sanityWrite";
import { verifyTurnstile } from "@/lib/verifyTurnstile";
import { signPayload } from "@/lib/signPayload";
import { rateLimit, clientKey, clientIp } from "@/lib/rateLimit";
import { notifyEmail } from "@/lib/notifyEmail";
import { reportError } from "@/lib/report";
import { readJsonObject, str, strList, BAD_BODY, BAD_FIELD } from "@/lib/validate";
import { EMAIL_RE } from "@/lib/emailRe";

/**
 * POST /api/consultation
 *
 * Receives the intake form submission from the frontend.
 * 1. Validates required fields (server-side)
 * 2. Verifies Cloudflare Turnstile token
 * 3. Flattens payload and signs with HMAC for n8n verification
 * 4. Forwards to n8n webhook via Cloudflare Tunnel
 *
 * Confirmation email is sent by n8n after processing.
 */
export async function POST(request: Request) {
  try {
    // Throttle per IP before doing any work. 5 submissions per minute.
    const limit = rateLimit(clientKey(request, "consultation"), 5, 60_000);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Too many requests. Please try again shortly." },
        { status: 429, headers: { "Retry-After": String(limit.retryAfter) } }
      );
    }

    const raw = await readJsonObject(request);
    if (!raw) return NextResponse.json(BAD_BODY, { status: 400 });

    // Nested sections must be plain objects. Anything else is a malformed body.
    const section = (v: unknown): Record<string, unknown> | null =>
      v === undefined ? {} : v !== null && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
    const contact = section(raw.contact);
    const business = section(raw.business);
    const tools = section(business?.current_tools);
    const needs = section(raw.needs);
    const meta = section(raw.metadata);
    if (!contact || !business || !tools || !needs || !meta) {
      return NextResponse.json(BAD_FIELD, { status: 400 });
    }

    // Every scalar must be absent or a string within its limit. Arrays of
    // strings are capped in count and length.
    const scalars: Array<[unknown, number]> = [
      [contact.full_name, 200], [contact.email, 254], [contact.phone, 50], [contact.preferred_contact, 50],
      [business.name, 200], [business.industry, 200], [tools.pos, 200], [tools.booking, 200], [tools.accounting, 200],
      [needs.biggest_challenge, 5000], [needs.urgency, 200], [raw.budget_range, 200], [raw.referral_source, 200],
      [meta.turnstile_token, 4096],
    ];
    const bad = scalars.some(([v, max]) => v !== undefined && v !== null && (typeof v !== "string" || v.length > max));
    if (bad || (needs.help_areas !== undefined && !Array.isArray(needs.help_areas))) {
      return NextResponse.json(BAD_FIELD, { status: 400 });
    }

    // --- 1. Server-side validation ---
    const fullName = str(contact.full_name, 200);
    const email = str(contact.email, 254);
    const companyName = str(business.name, 200);
    if (!fullName.trim() || !email || !companyName.trim()) {
      return NextResponse.json(
        { error: "Missing required fields: name, email, business name" },
        { status: 400 }
      );
    }

    if (!EMAIL_RE.test(email)) {
      return NextResponse.json(
        { error: "Invalid email address" },
        { status: 400 }
      );
    }

    // --- 2. Verify Cloudflare Turnstile (required, not optional) ---
    if (!(await verifyTurnstile(str(meta.turnstile_token, 4096)))) {
      return NextResponse.json(
        { error: "Bot verification failed" },
        { status: 403 }
      );
    }

    // --- 3. Generate submission ID and flatten payload for n8n ---
    const submissionId = crypto.randomUUID();
    const payload = {
      form_type: "consultation",
      submission_id: submissionId,
      lead_status: "complete",
      fullName,
      email,
      phone: str(contact.phone, 50),
      preferred_contact: str(contact.preferred_contact, 50) || "Email",
      companyName,
      industry: str(business.industry, 200),
      pos: str(tools.pos, 200),
      booking: str(tools.booking, 200),
      accounting: str(tools.accounting, 200),
      message: str(needs.biggest_challenge, 5000),
      help_areas: strList(needs.help_areas, 20, 100),
      urgency: str(needs.urgency, 200),
      budget_range: str(raw.budget_range, 200),
      referral_source: str(raw.referral_source, 200),
      metadata: {
        submitted_at: new Date().toISOString(),
        ip_hash: crypto
          .createHash("sha256")
          .update(clientIp(request))
          .digest("hex")
          .slice(0, 16),
        turnstile_verified: true,
      },
    };

    // Store the lead in Sanity so it shows in the admin Studio, independent of
    // n8n. The return value is the durable record of whether the lead is safe.
    const stored = await saveSubmission({
      formType: "consultation",
      leadStatus: payload.lead_status,
      submissionId: payload.submission_id,
      fullName: payload.fullName,
      email: payload.email,
      phone: payload.phone,
      preferredContact: payload.preferred_contact,
      companyName: payload.companyName,
      industry: payload.industry,
      message: payload.message,
      helpAreas: payload.help_areas,
      urgency: payload.urgency,
      referralSource: payload.referral_source,
      pos: payload.pos,
      booking: payload.booking,
      accounting: payload.accounting,
      submittedAt: payload.metadata.submitted_at,
      ipHash: payload.metadata.ip_hash,
      source: "consultation-form",
    });

    if (stored) {
      await notifyEmail({
        subject: `New Luwah Technologies Consultation Request from ${payload.fullName}`,
        heading: `New consultation request from ${payload.fullName}`,
        badge: "New Lead",
        rows: [
          { label: "Name", value: payload.fullName },
          { label: "Email", value: payload.email },
          { label: "Phone", value: payload.phone },
          { label: "Company", value: payload.companyName },
          { label: "Industry", value: payload.industry },
          { label: "Urgency", value: payload.urgency },
          { label: "Help areas", value: (payload.help_areas || []).join(", ") },
        ],
        quote: payload.message,
        note: "Logged in Studio under Submissions, Consultations.",
        ctaUrl: "https://luwahtechnologies.com/studio/structure/submissions;consultations",
        ctaLabel: "View in Studio",
      });
    }

    // --- 4. Forward to n8n webhook (triggers the confirmation email) ---
    const webhookUrl = process.env.N8N_WEBHOOK_URL;
    let delivered = false;
    if (webhookUrl) {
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
      } catch (webhookError) {
        reportError("api.consultation.n8n", webhookError);
      }
    }

    // Only report failure when the lead is lost in BOTH stores. If Sanity has
    // it, the lead is safe even though the n8n email automation did not fire.
    if (!stored && !delivered) {
      return NextResponse.json(
        { error: "Submission could not be processed. Please email hello@luwahtechnologies.com" },
        { status: 502 }
      );
    }

    return NextResponse.json({
      success: true,
      submission_id: submissionId,
    });
  } catch (error) {
    reportError("api.consultation", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
