import { OrderForm } from "./OrderForm";
import { getWebCatalog } from "@/lib/getWebCatalog";
import { toPublicCatalog } from "@/lib/publicCatalog";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Request a Website Quote",
  description:
    "Tell us about your business and the website you need. Pick a starting option and any features. We reply with a fixed quote within 24 to 48 hours.",
  path: "/order",
});

export const revalidate = 60;

export default async function OrderPage() {
  const catalog = toPublicCatalog(await getWebCatalog());
  return (
    <div className="pt-28 pb-24">
      <div className="mx-auto max-w-3xl px-6">
        <h1 className="mb-3 text-3xl font-bold md:text-4xl" style={{ fontFamily: "var(--font-display)" }}>
          Request a website quote
        </h1>
        <p className="mb-12 text-base" style={{ color: "var(--color-text-secondary)" }}>
          Tell us what you need. We will reply with a quote within 24 to 48 hours. No payment is
          taken here.
        </p>
        <OrderForm catalog={catalog} />
      </div>
    </div>
  );
}
