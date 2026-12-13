"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import Script from "next/script";
import { ConsentBanner, CONSENT_EVENT, readConsent } from "@/components/ConsentBanner";

// Inlined at build. Validated because it is written into an inline script.
const RAW_ID = process.env.NEXT_PUBLIC_GA_ID ?? "";
const GA_ID = /^G-[A-Z0-9]{4,20}$/.test(RAW_ID) ? RAW_ID : "";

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
  if (!GA_ID || typeof window === "undefined") return;
  if (readConsent() !== "granted" || typeof window.gtag !== "function") return;
  window.gtag("event", name, params);
}

export function Analytics() {
  const pathname = usePathname();
  const [granted, setGranted] = useState(false);

  useEffect(() => {
    const sync = () => setGranted(readConsent() === "granted");
    sync();
    window.addEventListener(CONSENT_EVENT, sync);
    return () => window.removeEventListener(CONSENT_EVENT, sync);
  }, []);

  if (!GA_ID || excluded(pathname)) return null;

  return (
    <>
      <ConsentBanner />
      {granted && (
        <>
          <Script
            src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`}
            strategy="afterInteractive"
          />
          <Script id="ga-init" strategy="afterInteractive">
            {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}window.gtag=gtag;gtag('consent','default',{ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',analytics_storage:'granted'});gtag('js',new Date());gtag('config','${GA_ID}',{anonymize_ip:true,allow_google_signals:false,allow_ad_personalization_signals:false});`}
          </Script>
        </>
      )}
    </>
  );
}
