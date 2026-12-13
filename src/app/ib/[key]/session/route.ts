import { rateLimit, clientKey } from "@/lib/rateLimit";
import { adminSecretMatches, makeSessionCookie, pathKeyMatches, SESSION_COOKIE } from "@/lib/invoiceAuth";

export const dynamic = "force-dynamic";

function redirect(location: string, cookie?: string) {
  const headers = new Headers({ Location: location, "Cache-Control": "private, no-store" });
  if (cookie) headers.append("Set-Cookie", cookie);
  return new Response(null, { status: 303, headers });
}

export async function POST(request: Request, ctx: { params: Promise<{ key: string }> }) {
  try {
    const limit = rateLimit(clientKey(request, "ib-session"), 5, 60_000);
    if (!limit.allowed) {
      return new Response(null, { status: 429, headers: { "Retry-After": String(limit.retryAfter) } });
    }
    const { key } = await ctx.params;
    if (!pathKeyMatches(key)) return new Response(null, { status: 404 });

    const form = await request.formData();
    const raw = form.get("secret");
    const secret = typeof raw === "string" ? raw.slice(0, 512) : "";
    if (!adminSecretMatches(secret)) return redirect(`/ib/${key}?e=1`);

    const { value, maxAge } = makeSessionCookie();
    const cookie = `${SESSION_COOKIE}=${value}; HttpOnly; Secure; SameSite=Strict; Path=/ib/${key}; Max-Age=${maxAge}`;
    return redirect(`/ib/${key}`, cookie);
  } catch {
    console.error("ib-session failed");
    return new Response(null, { status: 500 });
  }
}
