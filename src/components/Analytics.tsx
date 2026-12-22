"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import Script from "next/script";
import {
  ConsentBanner,
  CONSENT_EVENT,
  gpcEnabled,
  readConsent,
} from "@/components/ConsentBanner";

// Inlined at build. Validated because it is written into an inline script.
const RAW_ID = process.env.NEXT_PUBLIC_GA_ID ?? "";
const GA_ID = /^G-[A-Z0-9]{4,20}$/.test(RAW_ID) ? RAW_ID : "";
const RAW_ADS = process.env.NEXT_PUBLIC_GADS_ID ?? "";
const ADS_ID = /^AW-[0-9]{6,15}$/.test(RAW_ADS) ? RAW_ADS : "";
// gtag.js needs one id in the URL. Every other id is added through config.
const LOAD_ID = GA_ID || ADS_ID;

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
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

  useEffect(() => {
    setTagAllowed(!gpcEnabled());
    const sync = () => setGranted(readConsent() === "granted");
    sync();
    window.addEventListener(CONSENT_EVENT, sync);
    return () => window.removeEventListener(CONSENT_EVENT, sync);
  }, []);

  useEffect(() => {
    if (!granted || typeof window === "undefined") return;
    // Queue on dataLayer so it works even if gtag.js has not finished loading.
    const w = window as Window;
    w.dataLayer = w.dataLayer || [];
    (function (..._a: unknown[]) {
      // gtag requires an arguments object, not an array.
      // eslint-disable-next-line prefer-rest-params
      w.dataLayer!.push(arguments);
    })("consent", "update", { analytics_storage: "granted" });
  }, [granted]);

  if (!LOAD_ID || excluded(pathname)) return null;

  return (
    <>
      <ConsentBanner />
      {/* Loads before consent so Google can detect the tag. Every consent
          type starts denied, so no cookies are set until the visitor accepts.
          Accepting grants analytics_storage only. Ad storage stays denied. */}
      {tagAllowed && (
        <>
          <Script
            src={`https://www.googletagmanager.com/gtag/js?id=${LOAD_ID}`}
            strategy="afterInteractive"
          />
          <Script id="ga-init" strategy="afterInteractive">
            {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}window.gtag=gtag;gtag('consent','default',{ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',analytics_storage:'denied'});gtag('js',new Date());${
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
