"use client";

import { useCallback, useState } from "react";
import { motion } from "framer-motion";
import { Mail, Phone, MapPin } from "lucide-react";
import { SecureEmail } from "@/components/SecureEmail";
import { Turnstile } from "@/components/Turnstile";

interface ContactInfo {
  email?: string;
  phone?: string;
  location?: string;
}

// Built-in defaults used whenever the matching Sanity field is empty.
const CONTACT_DEFAULTS = {
  email: "hello@luwahtechnologies.com",
  phone: "+1 (720) 421-7184",
  location: "Aurora, CO 80017 United States",
};

export function ContactSection({ contact }: { contact?: ContactInfo }) {
  const email =
    contact?.email && contact.email.trim() ? contact.email : CONTACT_DEFAULTS.email;
  const phone =
    contact?.phone && contact.phone.trim() ? contact.phone : CONTACT_DEFAULTS.phone;
  const location =
    contact?.location && contact.location.trim() ? contact.location : CONTACT_DEFAULTS.location;
  // Phone hrefs must contain digits and a leading + only.
  const telHref = `tel:${phone.replace(/[^\d+]/g, "")}`;
  const [formData, setFormData] = useState({
    fullName: "",
    companyName: "",
    email: "",
    message: "",
  });
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const handleToken = useCallback((token: string) => setTurnstileToken(token), []);
  const handleExpire = useCallback(() => setTurnstileToken(null), []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!turnstileToken) return;
    setStatus("sending");

    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...formData, turnstile_token: turnstileToken }),
      });

      if (!res.ok) throw new Error("Failed to send");

      setStatus("sent");
      setFormData({ fullName: "", companyName: "", email: "", message: "" });
      setTimeout(() => setStatus("idle"), 5000);
    } catch {
      setStatus("error");
    }
  };

  const inputClassName =
    "w-full rounded-lg px-4 py-3 text-sm outline-none transition-colors duration-200 contact-input";

  const inputStyle: React.CSSProperties = {
    backgroundColor: "var(--color-bg-input)",
    border: "1px solid var(--color-border)",
    color: "var(--color-text-primary)",
    fontFamily: "var(--font-body)",
  };

  return (
    <section id="contact" className="py-24 md:py-32">
      <div className="mx-auto max-w-[var(--container-max)] px-6">
        <h1
          className="mb-14 text-3xl font-bold md:text-4xl"
          style={{ fontFamily: "var(--font-display)" }}
        >
          Get in touch
        </h1>

        <div className="grid gap-12 md:grid-cols-2">
          <div
            className="anim-fade flex flex-col gap-4"
          >
            <div className="card p-6">
              <Mail
                size={18}
                className="mb-3"
                style={{ color: "var(--color-copper)" }}
              />
              <h2
                className="mb-1 text-sm font-semibold"
                style={{ fontFamily: "var(--font-display)" }}
              >
                Email
              </h2>
              <SecureEmail
                className="text-sm no-underline"
                display={email}
                email={email}
              />
            </div>

            <div className="card p-6">
              <Phone
                size={18}
                className="mb-3"
                style={{ color: "var(--color-copper)" }}
              />
              <h2
                className="mb-1 text-sm font-semibold"
                style={{ fontFamily: "var(--font-display)" }}
              >
                Phone
              </h2>
              <a
                href={telHref}
                className="text-sm no-underline"
                style={{ color: "var(--color-text-secondary)" }}
              >
                {phone}
              </a>
            </div>

            <div className="card p-6">
              <MapPin
                size={18}
                className="mb-3"
                style={{ color: "var(--color-copper)" }}
              />
              <h2
                className="mb-1 text-sm font-semibold"
                style={{ fontFamily: "var(--font-display)" }}
              >
                Office
              </h2>
              <p
                className="text-sm"
                style={{ color: "var(--color-text-secondary)" }}
              >
                {location}
              </p>
              <p
                className="mt-2 text-sm"
                style={{ color: "var(--color-text-secondary)" }}
              >
                Most of our work is remote. In the Denver metro area we can meet you at your business.
              </p>
            </div>
          </div>

          <div
            className="anim-fade"
            style={{ "--anim-delay": "0.1s" } as React.CSSProperties}
          >
            {status === "sent" ? (
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.3 }}
                className="card flex flex-col items-center justify-center p-12 text-center"
              >
                <div
                  className="mb-4 flex h-12 w-12 items-center justify-center rounded-full"
                  style={{ backgroundColor: "var(--color-copper-subtle)" }}
                >
                  <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--color-copper)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                </div>
                <h3
                  className="mb-2 text-xl font-semibold"
                  style={{ fontFamily: "var(--font-display)" }}
                >
                  Thank you!
                </h3>
                <p
                  className="text-sm"
                  style={{ color: "var(--color-text-secondary)" }}
                >
                  Your message has been received. We&apos;ll be in touch within 24 hours.
                </p>
              </motion.div>
            ) : (
              <form onSubmit={handleSubmit} className="flex flex-col gap-4">
                <div>
                  <label
                    htmlFor="cs-name"
                    className="mb-1.5 block text-sm font-medium"
                    style={{ color: "var(--color-text-primary)" }}
                  >
                    Full Name
                  </label>
                  <input
                    id="cs-name"
                    type="text"
                    placeholder="John Doe"
                    autoComplete="name"
                    maxLength={120}
                    required
                    value={formData.fullName}
                    onChange={(e) =>
                      setFormData({ ...formData, fullName: e.target.value })
                    }
                    className={inputClassName}
                    style={inputStyle}
                  />
                </div>

                <div>
                  <label
                    htmlFor="cs-company"
                    className="mb-1.5 block text-sm font-medium"
                    style={{ color: "var(--color-text-primary)" }}
                  >
                    Company Name
                  </label>
                  <input
                    id="cs-company"
                    type="text"
                    placeholder="Acme Inc."
                    autoComplete="organization"
                    maxLength={160}
                    value={formData.companyName}
                    onChange={(e) =>
                      setFormData({ ...formData, companyName: e.target.value })
                    }
                    className={inputClassName}
                    style={inputStyle}
                  />
                </div>

                <div>
                  <label
                    htmlFor="cs-email"
                    className="mb-1.5 block text-sm font-medium"
                    style={{ color: "var(--color-text-primary)" }}
                  >
                    Email
                  </label>
                  <input
                    id="cs-email"
                    type="email"
                    placeholder="john@company.com"
                    autoComplete="email"
                    maxLength={254}
                    required
                    value={formData.email}
                    onChange={(e) =>
                      setFormData({ ...formData, email: e.target.value })
                    }
                    className={inputClassName}
                    style={inputStyle}
                  />
                </div>

                <div>
                  <label
                    htmlFor="cs-message"
                    className="mb-1.5 block text-sm font-medium"
                    style={{ color: "var(--color-text-primary)" }}
                  >
                    Message
                  </label>
                  <textarea
                    id="cs-message"
                    maxLength={5000}
                    placeholder="Tell us about your business and what you'd like to automate."
                    required
                    rows={4}
                    value={formData.message}
                    onChange={(e) =>
                      setFormData({ ...formData, message: e.target.value })
                    }
                    className={`${inputClassName} resize-y`}
                    style={inputStyle}
                  />
                </div>

                {/* Contains Cloudflare's fixed ~300px widget so it cannot
                    widen the page at a 320px viewport. */}
                <div className="a11y-embed-slot max-w-full min-w-0 overflow-x-auto">
                  <Turnstile onToken={handleToken} onExpire={handleExpire} />
                </div>

                <button
                  type="submit"
                  disabled={status === "sending" || !turnstileToken}
                  className="btn-primary w-full"
                  style={{ opacity: turnstileToken ? 1 : 0.5 }}
                >
                  {status === "sending" ? "Sending..." : "Send Message"}
                </button>

                {status === "error" && (
                  <p className="text-sm" style={{ color: "#ef4444" }}>
                    Something went wrong. Please try again or email us directly.
                  </p>
                )}
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
