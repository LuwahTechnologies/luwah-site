"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";

const FOOTER_LINKS = {
  services: [
    { href: "/services", label: "Services" },
    { href: "/work", label: "Work" },
    { href: "/consultation", label: "Free Consultation" },
  ],
  company: [
    { href: "/about", label: "About" },
    { href: "/blog", label: "Blog" },
    { href: "/contact", label: "Contact" },
    { href: "https://links.luwahtechnologies.com/@hub", label: "Links" },
  ],
  legal: [
    { href: "/terms", label: "Terms & Conditions" },
    { href: "/privacy", label: "Privacy Policy" },
    { href: "/accessibility-statement", label: "Accessibility" },
    { href: "/agreements", label: "Client Agreements" },
    { href: "/faq", label: "FAQ" },
  ],
};

export function Footer() {
  const pathname = usePathname();
  return (
    <footer
      style={{
        backgroundColor: "var(--color-bg-primary)",
        borderTop: "1px solid var(--color-border)",
      }}
    >
      {/* CTA Block. The home page ends with its own closing call to action. */}
      {pathname !== "/" && (
        <section className="py-20 text-center">
          <h2
            className="mb-4 text-3xl font-bold md:text-4xl"
            style={{ fontFamily: "var(--font-display)" }}
          >
            Ready to automate?
          </h2>
          <p
            className="mx-auto mb-8 max-w-2xl text-base"
            style={{ color: "var(--color-text-secondary)" }}
          >
            Book a free consultation and we&apos;ll map out what to automate
            first.
          </p>
          <Link href="/consultation" className="btn-primary">
            Book a Free Consultation
          </Link>
        </section>
      )}

      {/* Footer Grid */}
      <section
        // The deep bottom padding keeps Back to top off the last footer line.
        // --bottom-bar is the height of a pinned bar, such as the cookie banner.
        className="mx-auto max-w-[var(--container-max)] px-6 pt-12 pb-[calc(6rem+var(--bottom-bar,0px))]"
        style={{ borderTop: "1px solid var(--color-border)" }}
      >
        <div className="mb-10 flex items-center gap-3">
          <Image
            src="/images/logo-favicon.png"
            alt="Luwah Technologies"
            width={44}
            height={44}
            style={{ height: "auto" }}
          />
          <div>
            <div
              className="text-2xl font-bold tracking-tight"
              style={{ fontFamily: "var(--font-display)" }}
            >
              <span style={{ color: "var(--color-copper)" }}>Luwah</span>{" "}
              <span style={{ color: "#4A90A4" }}>Technologies</span>
            </div>
            <p
              className="text-sm"
              style={{ color: "var(--color-text-muted)" }}
            >
              Where Simplicity Meets Innovation.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-8 md:grid-cols-4 md:gap-10">

          {(
            [
              { title: "Services", links: FOOTER_LINKS.services },
              { title: "Company", links: FOOTER_LINKS.company },
              { title: "Legal", links: FOOTER_LINKS.legal },
            ] as const
          ).map((section) => (
            <div key={section.title}>
              <h3
                className="mb-4 text-sm font-semibold"
                style={{ color: "var(--color-text-muted)" }}
              >
                {section.title}
              </h3>
              <ul className="flex flex-col">
                {section.links.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      {...(link.href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                      className="footer-link inline-flex min-h-11 items-center text-sm no-underline transition-colors duration-200"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}

          <div>
            <h3
              className="mb-4 text-sm font-semibold"
              style={{ color: "var(--color-text-muted)" }}
            >
              Contact
            </h3>
            <ul className="flex flex-col">
              <li>
                <a
                  href="mailto:hello@luwahtechnologies.com"
                  className="footer-link inline-flex min-h-11 items-center break-all text-sm no-underline transition-colors duration-200"
                >
                  hello@luwahtechnologies.com
                </a>
              </li>
              <li>
                <a
                  href="tel:+17204217184"
                  className="footer-link inline-flex min-h-11 items-center text-sm no-underline transition-colors duration-200"
                >
                  (720) 421-7184
                </a>
              </li>
              <li>
                <a
                  href="https://maps.app.goo.gl/YWThgDPBMUsTQNVD8"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="footer-link inline-flex min-h-11 items-center text-sm no-underline transition-colors duration-200"
                >
                  Leave a Google review
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div
          className="mt-12 flex flex-col items-center justify-between gap-4 pt-8 md:flex-row"
          style={{ borderTop: "1px solid var(--color-border)" }}
        >
          <p className="text-xs" style={{ color: "var(--color-text-muted)" }}>
            &copy; {new Date().getFullYear()} Luwah Technologies LLC. All rights
            reserved.
          </p>
          <div className="flex items-center gap-4">
            {process.env.NEXT_PUBLIC_BUILD_ID && (
              <p className="text-xs" style={{ color: "var(--color-text-muted)" }}>
                {process.env.NEXT_PUBLIC_BUILD_ID}
              </p>
            )}
            <p className="text-xs" style={{ color: "var(--color-text-muted)" }}>
              Made by{" "}
              <Link href="/about" className="underline underline-offset-2" style={{ color: "var(--color-copper)" }}>Daniel Cooke</Link>
            </p>
          </div>
        </div>
      </section>
    </footer>
  );
}
