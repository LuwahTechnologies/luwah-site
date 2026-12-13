import type { WebCatalog } from "./webCatalog";

/**
 * Price-free view of the catalog. Public pages and client components receive
 * this shape only, so no price reaches the HTML or the RSC payload.
 */
export interface PublicTier {
  key: string;
  name: string;
  pages: string;
  summary: string;
  features: string[];
  highlight?: boolean;
  quoteOnly: boolean;
}

export interface PublicAddon {
  key: string;
  name: string;
  description?: string;
  includedIn: string[];
}

export interface PublicSupportPlan {
  key: string;
  name: string;
  includes: string;
}

export interface PublicCatalog {
  tiers: PublicTier[];
  addons: PublicAddon[];
  supportPlans: PublicSupportPlan[];
}

export const PRICE_PATTERN = /\$\s?\d/;

// Defense in depth for a live Sanity doc that still holds old price strings.
const clean = (s: string | undefined): string =>
  s && !PRICE_PATTERN.test(s) ? s : "";

export function toPublicCatalog(c: WebCatalog): PublicCatalog {
  const tiers: PublicTier[] = c.tiers.map((t) => {
    const tier: PublicTier = {
      key: t.key,
      name: clean(t.name) || t.key,
      pages: clean(t.pages),
      summary: clean(t.summary),
      features: (t.features || []).filter((f) => !PRICE_PATTERN.test(f)),
      quoteOnly: !!t.cta,
    };
    if (t.highlight) tier.highlight = true;
    return tier;
  });

  const addons: PublicAddon[] = c.addons
    .filter((a) => a.orderable !== false)
    .map((a) => {
      const fromTiers = c.tiers
        .filter((t) => (t.includedAddons || []).includes(a.key))
        .map((t) => t.key);
      const addon: PublicAddon = {
        key: a.key,
        name: clean(a.name) || a.key,
        includedIn: Array.from(new Set([...fromTiers, ...(a.includedIn || [])])),
      };
      const description = clean(a.description);
      if (description) addon.description = description;
      return addon;
    });

  const supportPlans: PublicSupportPlan[] = c.supportPlans
    .filter((p) => p.key !== "payg")
    .map((p) => ({ key: p.key, name: clean(p.name) || p.key, includes: clean(p.includes) }));

  return { tiers, addons, supportPlans };
}
