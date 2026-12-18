import * as Sentry from "@sentry/nextjs";
import { SENTRY_DSN, SENTRY_TAGS, tracesSampler, dropInvoicePath } from "./sentry.shared";

Sentry.init({
  dsn: SENTRY_DSN,
  initialScope: { tags: SENTRY_TAGS },
  tracesSampler,
  // Form bodies hold names, emails and phone numbers. Never attach them to traces or errors.
  // This replaces the default Http integration, so keep the flag @sentry/nextjs sets on it.
  // Without it Sentry's own request spans return and record the visitor IP on every request.
  integrations: [
    Sentry.httpIntegration({
      disableIncomingRequestSpans: true,
      maxIncomingRequestBodySize: "none",
    }),
  ],
  beforeSend: dropInvoicePath,
});
