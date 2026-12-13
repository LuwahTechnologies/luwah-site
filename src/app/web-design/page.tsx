import { WebDesignSection } from "@/components/WebDesignSection";
import { getWebCatalog } from "@/lib/getWebCatalog";
import { toPublicCatalog } from "@/lib/publicCatalog";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Website Design and Build",
  description:
    "Websites for small businesses, from realtor landing pages to booking systems and custom builds. Build, deployment and 30 days of support included. Request a quote.",
  path: "/web-design",
});

export const revalidate = 60;

export default async function WebDesignPage() {
  const catalog = toPublicCatalog(await getWebCatalog());
  return (
    <div className="pt-24">
      <WebDesignSection catalog={catalog} asH1 />
    </div>
  );
}
