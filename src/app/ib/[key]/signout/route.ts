import { pathKeyMatches, SESSION_COOKIE } from "@/lib/invoiceAuth";

export const dynamic = "force-dynamic";

export async function POST(_request: Request, ctx: { params: Promise<{ key: string }> }) {
  const { key } = await ctx.params;
  if (!pathKeyMatches(key)) return new Response(null, { status: 404 });
  const headers = new Headers({ Location: `/ib/${key}`, "Cache-Control": "private, no-store" });
  headers.append(
    "Set-Cookie",
    `${SESSION_COOKIE}=; HttpOnly; Secure; SameSite=Strict; Path=/ib/${key}; Max-Age=0`
  );
  return new Response(null, { status: 303, headers });
}
