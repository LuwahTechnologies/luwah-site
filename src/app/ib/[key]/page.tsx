import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { getWebCatalog } from "@/lib/getWebCatalog";
import { pathKeyMatches, sessionValid, SESSION_COOKIE } from "@/lib/invoiceAuth";
import InvoiceBuilder from "./InvoiceBuilder";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Internal",
  robots: { index: false, follow: false, nocache: true },
};

export default async function InvoicePage({
  params,
  searchParams,
}: {
  params: Promise<{ key: string }>;
  searchParams: Promise<{ e?: string }>;
}) {
  const { key } = await params;
  const { e } = await searchParams;
  if (!pathKeyMatches(key)) notFound();

  const session = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!sessionValid(session)) {
    return (
      <div className="mx-auto max-w-sm px-4 py-16">
        <h1 className="mb-6 text-xl font-semibold">Sign in</h1>
        <form method="post" action={`/ib/${key}/session`} className="flex flex-col gap-4">
          <label htmlFor="ib-secret" className="text-sm font-medium">
            Access secret
          </label>
          <input
            id="ib-secret"
            type="password"
            name="secret"
            autoComplete="current-password"
            required
            maxLength={512}
            aria-invalid={e === "1" || undefined}
            aria-describedby={e === "1" ? "ib-secret-err" : undefined}
            className="min-h-11 rounded border border-current/50 bg-transparent px-3"
          />
          {e === "1" && (
            <p id="ib-secret-err" role="alert" className="text-sm">
              That did not work.
            </p>
          )}
          <button type="submit" className="min-h-11 rounded border border-current/50 px-4 font-medium">
            Sign in
          </button>
        </form>
      </div>
    );
  }

  const catalog = await getWebCatalog({ failOpen: true });
  return <InvoiceBuilder catalog={catalog} signoutAction={`/ib/${key}/signout`} />;
}
