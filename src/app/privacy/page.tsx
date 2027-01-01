import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Privacy Policy",
  description:
    "Luwah Technologies privacy policy. How we collect, use, and protect your data.",
  path: "/privacy",
});

export default function PrivacyPage() {
  return (
    <div className="pt-24">
      <section className="py-24 md:py-32">
        <div className="mx-auto max-w-[720px] px-6">
          <h1
            className="mb-3 text-3xl font-bold md:text-4xl"
            style={{ fontFamily: "var(--font-display)" }}
          >
            Privacy Policy
          </h1>
          <p className="mb-10 text-sm" style={{ color: "var(--color-text-muted)" }}>
            Last updated: January 2027
          </p>

          <div
            className="flex flex-col gap-8 text-sm leading-relaxed"
            style={{ color: "var(--color-text-secondary)" }}
          >
            <section>
              <h2 className="mb-3 text-lg font-semibold" style={{ color: "var(--color-text-primary)", fontFamily: "var(--font-display)" }}>Information We Collect</h2>
              <p>When you use our consultation intake form, we collect: your name, email address, phone number (optional), business name, industry, current tools you use, your business challenges, scheduling preferences, and how you found us. We also collect the result of the Cloudflare Turnstile check, which blocks bots. We use your IP address to limit how often you can send our forms. We save a hashed copy of it with each form you send. We do the same with each early step we save from the consultation form.</p>
              <p className="mt-3">We also have forms for contact, website orders, website builds, and automation. They collect what you type into them. This can include how to reach you and facts about your business. It can also include your project needs, your budget, and links you share.</p>
              <p className="mt-3"><strong style={{ color: "var(--color-text-primary)" }}>Progressive Form Data:</strong> When you finish each of the first three steps of our consultation form, we save your name, your email address, and the step you reached. We keep these in Sanity, our data service, even if you do not send the form. We also pass them to our automation system. That system keeps a log of what it handles, including these details, for about 7 days. Backups can keep them longer. If you have not sent the form after a short time, the system may send you a follow-up email. It may also email us a notice. Both emails go through Resend, our email service. The system then saves your email address, which form it was, and the step you reached in our MySQL database.</p>
            </section>

            <section>
              <h2 className="mb-3 text-lg font-semibold" style={{ color: "var(--color-text-primary)", fontFamily: "var(--font-display)" }}>How We Use Your Information</h2>
              <p>We use your information to: prepare for and schedule your consultation, communicate with you about our services, sort and rank messages, stop misuse of our forms, improve our website and services, and send you relevant follow-up communications. We do not sell or rent your personal information. We share it only with the service providers listed below, to run this site.</p>
            </section>

            <section>
              <h2 className="mb-3 text-lg font-semibold" style={{ color: "var(--color-text-primary)", fontFamily: "var(--font-display)" }}>Data Storage & Security</h2>
              <p>Form submissions are stored in Sanity, our content and data service. Contact, consultation, website build and website order submissions are also copied to a MySQL database on our own self-hosted automation system. Contact and consultation submissions are further copied to a Microsoft Excel workbook on OneDrive. These copies give us a backup. The copies from our contact and consultation forms also help us sort messages. Our automation system checks what you send through those two forms for set words and swear words. It also checks accessibility reports, which reach us the same way contact messages do. It checks your name and the message or business problem you type in. It saves what it finds with the MySQL and Excel copies. This can include a priority, a category, and any words that matched. What you send through our automation form is saved in Sanity. It is not sent to our automation system. The site is hosted on Render, which receives each request to the site, including form submissions, in order to serve it. All data is transmitted over encrypted connections (HTTPS/TLS). Our infrastructure uses Cloudflare for DNS, CDN, and DDoS protection.</p>
              <p className="mt-3"><strong style={{ color: "var(--color-text-primary)" }}>Self-Hosted Infrastructure:</strong> To ensure the highest level of security and data sovereignty, Luwah Technologies processes operational data and webhook submissions on our private, self-hosted infrastructure (Proxmox) located in Aurora, Colorado, secured via Cloudflare zero-trust tunnels.</p>
            </section>

            <section>
              <h2 className="mb-3 text-lg font-semibold" style={{ color: "var(--color-text-primary)", fontFamily: "var(--font-display)" }}>Third-Party Processing</h2>
              <p><strong style={{ color: "var(--color-text-primary)" }}>Data Storage:</strong> Sanity stores the details you submit in our forms, such as your name, email, phone number, and message. It also stores the early-step details described above.</p>
              <p className="mt-3"><strong style={{ color: "var(--color-text-primary)" }}>Spreadsheet Backup:</strong> Microsoft OneDrive hosts the Excel workbook that holds a copy of contact and consultation submissions, including your name, email, phone number, and message.</p>
              <p className="mt-3"><strong style={{ color: "var(--color-text-primary)" }}>Error Monitoring:</strong> We use Sentry to detect site errors. When an error occurs, Sentry receives the error details, the page address, your browser and device type, and your IP address. Sentry also records the timing, page address, and browser type of page requests. It runs on every page load, does not set advertising cookies, and does not record sessions.</p>
              <p className="mt-3"><strong style={{ color: "var(--color-text-primary)" }}>Email Delivery:</strong> We send our site emails through Resend. It handles what is in each email so it can deliver it. Some of these emails go to you, such as ones that confirm or follow up. Others are alerts to us. Those hold details you send, such as your name, email, phone number, and message. Resend keeps email and log data for about 30 days. The alerts also stay in our Microsoft 365 mailbox. We do not delete them on a set schedule.</p>
            </section>

            <section id="artificial-intelligence">
              <h2 className="mb-3 text-lg font-semibold" style={{ color: "var(--color-text-primary)", fontFamily: "var(--font-display)" }}>Artificial Intelligence</h2>
              <p>We use AI tools, including Anthropic Claude and Google Gemini, to help draft content, write code, and operate our systems. A person reviews everything before it is published or deployed. Some text on this site was drafted with AI assistance and reviewed by us before publication. Information you submit through this site is not sent to an AI tool that trains on it.</p>
            </section>
            <section>
              <h2 className="mb-3 text-lg font-semibold" style={{ color: "var(--color-text-primary)", fontFamily: "var(--font-display)" }}>Data Retention</h2>
              <p>Consultation records are retained for 2 years from the date of submission. After this period, records are archived or deleted. Right now, we do not auto-delete form records. The run logs below are the one exception. We have not set how long we keep what you send through our contact, website order, website build, or automation forms. This includes accessibility reports. The same is true for saved early steps and follow-up records, even if you send the form later. Our automation system keeps run logs. These are records of each form and early step it handles, with the details you send. It keeps them for about 7 days. Backups of that system can keep copies of the logs for longer. Some backups have no set end date. You may request deletion of your data at any time by contacting us at hello@luwahtechnologies.com. Copies may remain in the backups described above.</p>
            </section>

            <section id="cookies">
              <h2 className="mb-3 text-lg font-semibold" style={{ color: "var(--color-text-primary)", fontFamily: "var(--font-display)" }}>Cookies & Tracking</h2>
              <p>Cloudflare Turnstile is used for bot prevention and is cookieless. We do not use retargeting pixels or advertising scripts.</p>
              <p className="mt-3">If enabled, we also use Google Analytics 4 to count visits and form submissions. It loads only after you click Accept on the consent banner, and it sets cookies. We turn on IP anonymization and turn off advertising features and ad personalization. Form events record only the form name and never what you type. Declining leaves the script unloaded. If your browser sends a Global Privacy Control signal, we treat it as Decline, show no banner, and never load the script. Your choice is saved in your browser and you can clear it by clearing site data. We never run it on internal admin pages.</p>
            </section>

            <section id="accessibility">
              <h2 className="mb-3 text-lg font-semibold" style={{ color: "var(--color-text-primary)", fontFamily: "var(--font-display)" }}>Accessibility Preferences</h2>
              <p>Every page carries an Accessibility Center, a panel you open from the button in the lower left corner. It lets you change contrast, text size, spacing, motion, cursor, and other display settings. It is our own code. This site does not use a third-party accessibility overlay.</p>
              <ul className="mt-3 list-disc space-y-1 pl-6">
                <li><strong>Where your choices are stored.</strong> In your own browser, in local storage, under the keys <code>a11y-prefs</code>, <code>a11y-interface-hidden</code>, and <code>a11y-lang</code>.</li>
                <li><strong>What we receive.</strong> Nothing. Your accessibility choices never reach our servers, are never attached to a lead record or an email, are never used to identify or profile you, and are never shared. We cannot see what you selected.</li>
                <li><strong>Why no cookie notice covers it.</strong> These values exist only to render the page the way you asked. They carry no identifier and they are not analytics.</li>
                <li><strong>How to clear them.</strong> Clear this site&apos;s browsing data in your browser. That also restores the accessibility button if you used Hide interface.</li>
              </ul>
              <p className="mt-3">If you report an accessibility problem through the form on our <a href="/accessibility-statement" className="underline underline-offset-2" style={{ color: "var(--color-copper)" }}>Accessibility Statement</a> page, we receive what you type: your name, email, an optional phone number, the category you pick, and your description. We also store a hashed copy of your IP address, as with our other forms. Your report reaches us through the same intake as our contact form and is stored and retained the same way. We sort it, then use it to answer you and to work on fixing the underlying issue.</p>
            </section>

            <section>
              <h2 className="mb-3 text-lg font-semibold" style={{ color: "var(--color-text-primary)", fontFamily: "var(--font-display)" }}>Your Rights</h2>
              <p>You have the right to: access the personal data we hold about you, request correction of inaccurate data, request deletion of your data, and withdraw consent for communications at any time. To exercise any of these rights, contact us at hello@luwahtechnologies.com.</p>
            </section>

            <section>
              <h2 className="mb-3 text-lg font-semibold" style={{ color: "var(--color-text-primary)", fontFamily: "var(--font-display)" }}>Contact</h2>
              <p>Luwah Technologies LLC<br />Aurora, CO 80017<br />hello@luwahtechnologies.com<br />+1 (720) 421-7184</p>
            </section>
          </div>
        </div>
      </section>
    </div>
  );
}
