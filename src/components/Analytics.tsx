"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import Script from "next/script";
import {
  ConsentBanner,
  CONSENT_EVENT,
  CONSENT_KEY,
  gpcEnabled,
  readConsent,
} from "@/components/ConsentBanner";

// Inlined at build. Validated because it is written into an inline script.
const RAW_ID = process.env.NEXT_PUBLIC_GA_ID ?? "";
const GA_ID = /^G-[A-Z0-9]{4,20}$/.test(RAW_ID) ? RAW_ID : "";
// Ads shows ids as AW-123 or AW-123/label. Only the part before the slash is the tag id.
const RAW_ADS = (process.env.NEXT_PUBLIC_GADS_ID ?? "").split("/")[0];
const ADS_ID = /^AW-[0-9]{6,15}$/.test(RAW_ADS) ? RAW_ADS : "";
// A bad id otherwise fails silently and Ads keeps reporting "not detected".
if (process.env.NEXT_PUBLIC_GADS_ID && !ADS_ID) {
  console.warn(
    "NEXT_PUBLIC_GADS_ID is set but is not a valid AW- id. The Ads tag is off.",
  );
}
if (RAW_ID && !GA_ID) {
  console.warn(
    "NEXT_PUBLIC_GA_ID is set but is not a valid G- id. GA4 is off.",
  );
}
// gtag.js needs one id in the URL. Every other id is added through config.
const LOAD_ID = GA_ID || ADS_ID;

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

// gtag requires an arguments object, not an array. Pushing to dataLayer works
// even before gtag.js has finished loading.
function gtagPush(..._args: unknown[]): void {
  const w = window as Window;
  w.dataLayer = w.dataLayer || [];
  // eslint-disable-next-line prefer-rest-params
  w.dataLayer.push(arguments);
}

function excluded(path: string | null): boolean {
  if (!path) return false;
  return (
    path === "/studio" ||
    path.startsWith("/studio/") ||
    path === "/ib" ||
    path.startsWith("/ib/")
  );
}

// No-ops without a GA id, consent, or a loaded gtag. Params must hold no PII.
export function trackEvent(
  name: string,
  params?: Record<string, string | number | boolean>,
): void {
  if (!LOAD_ID || typeof window === "undefined") return;
  if (readConsent() !== "granted" || typeof window.gtag !== "function") return;
  window.gtag("event", name, params);
}

export function Analytics() {
  const pathname = usePathname();
  const [granted, setGranted] = useState(false);
  // Checked after mount so server and client markup match. A Global Privacy
  // Control signal means the tag never loads, as the privacy page promises.
  const [tagAllowed, setTagAllowed] = useState(false);
  // What the stored choice was at load. The inline default already uses it.
  const grantedAtLoad = useRef<boolean | null>(null);

  useEffect(() => {
    setTagAllowed(!gpcEnabled());
    const sync = () => {
      const g = readConsent() === "granted";
      if (grantedAtLoad.current === null) grantedAtLoad.current = g;
      setGranted(g);
    };
    sync();
    window.addEventListener(CONSENT_EVENT, sync);
    return () => window.removeEventListener(CONSENT_EVENT, sync);
  }, []);

  useEffect(() => {
    // Returning visitors are covered by the inline default. This handles a
    // click on Accept during the visit.
    if (!granted || grantedAtLoad.current !== false) return;
    grantedAtLoad.current = true;
    gtagPush("consent", "update", { analytics_storage: "granted" });
    // The first page_view went out as denied. Send one that carries consent.
    gtagPush("event", "page_view");
  }, [granted]);

  if (!LOAD_ID || excluded(pathname)) return null;

  return (
    <>
      <ConsentBanner />
      {/* Loads before consent so Google can detect the tag. Every consent
          type starts denied unless the visitor already accepted on an earlier
          visit. Accepting grants analytics_storage only. Ad storage stays denied. */}
      {tagAllowed && (
        <>
          <Script
            src={`https://www.googletagmanager.com/gtag/js?id=${LOAD_ID}`}
            strategy="afterInteractive"
          />
          <Script id="ga-init" strategy="afterInteractive">
            {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}window.gtag=gtag;var g=false;try{g=localStorage.getItem('${CONSENT_KEY}')==='granted'}catch(e){}gtag('consent','default',{ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',analytics_storage:g?'granted':'denied'});gtag('js',new Date());${
              GA_ID
                ? `gtag('config','${GA_ID}',{anonymize_ip:true,allow_google_signals:false,allow_ad_personalization_signals:false});`
                : ""
            }${ADS_ID ? `gtag('config','${ADS_ID}',{allow_ad_personalization_signals:false});` : ""}`}
          </Script>
        </>
      )}
    </>
  );
}
