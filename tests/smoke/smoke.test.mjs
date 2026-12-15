/**
 * Smoke tests: `npm run test:smoke`.
 *
 * Builds the site and runs it against a mock Sanity, so it needs no secrets
 * and never touches the real project. It follows what Sanity does to a real
 * deploy:
 *
 *   1. Sanity is unreachable at build time. The build must still succeed and
 *      the pages must render from the bundled content.
 *   2. Sanity comes back. One webhook call must heal the pages that were
 *      built during the outage.
 *   3. Sanity fails while the site is running. The last good page must keep
 *      serving, not be replaced by the bundled fallback or a cached 404.
 *
 * It replaces .next, so stop `next dev` first. SMOKE_SKIP_BUILD=1 reuses an
 * existing build for quick reruns, which skips the build-time checks.
 */
import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { rmSync, readFileSync } from "node:fs";
import net from "node:net";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createMockSanity } from "./mock-sanity.mjs";
import { PROJECTS } from "../../src/data/projects.ts";
import { AUTOMATION_HOSTING_OPTIONS } from "../../src/lib/intakeOptions.ts";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "../..");
const SECRET = "smoke-secret";
const BUILD_ID = "smoke-test";
const PATH_TOKEN = "smoke-path-token-0000000000000000000";
const ADMIN_SECRET = "smoke-admin-secret-00000000000000000";
const MAPS_URL = "https://maps.app.goo.gl/YWThgDPBMUsTQNVD8";
const BUNDLED = PROJECTS[0]; // what /work/<slug> shows with no Sanity content
const SANITY_ONLY = "smoke-only-project"; // a slug that exists only in Sanity

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Every listener stays open until all ports are chosen, so no two match.
async function freePorts(count) {
  const servers = await Promise.all(
    Array.from(
      { length: count },
      () =>
        new Promise((resolve, reject) => {
          const s = net.createServer();
          s.on("error", reject);
          s.listen(0, "127.0.0.1", () => resolve(s));
        })
    )
  );
  const ports = servers.map((s) => s.address().port);
  await Promise.all(servers.map((s) => new Promise((resolve) => s.close(resolve))));
  return ports;
}

const project = (slug, title) => ({
  slug,
  title,
  category: "Smoke",
  description: "A project used only by the smoke tests.",
  image: "/images/qimono-cubes-2492010_1920.jpg",
  metrics: [{ value: "1", label: "Metric" }],
  overview: "Overview.",
  challenge: [],
  solution: [],
  technologies: [],
  updatedAt: "2026-09-01T00:00:00Z",
});

const mock = createMockSanity();
let mockPort;
let base;
let server;
let serverLog = "";
let buildLog = "";
let buildStatus = null;

function smokeEnv() {
  const env = {
    ...process.env,
    NEXT_TELEMETRY_DISABLED: "1",
    NEXT_PUBLIC_SANITY_PROJECT_ID: "smoke0000",
    NEXT_PUBLIC_SANITY_DATASET: "production",
    NEXT_PUBLIC_SENTRY_DSN: "", // never report to the real Sentry project
    NEXT_PUBLIC_BUILD_ID: BUILD_ID,
    REVALIDATION_SECRET: SECRET,
    // Fake fixtures for the local test server only. Not production values.
    INVOICE_PATH_TOKEN: PATH_TOKEN,
    INVOICE_ADMIN_SECRET: ADMIN_SECRET,
    INVOICE_SESSION_SECRET: "smoke-session-secret-000000000000000",
    SMOKE_SANITY_ORIGIN: `http://127.0.0.1:${mockPort}`,
    NODE_OPTIONS: [
      process.env.NODE_OPTIONS,
      `--import ${pathToFileURL(path.join(HERE, "redirect-sanity.mjs")).href}`,
    ]
      .filter(Boolean)
      .join(" "),
  };
  delete env.SANITY_API_TOKEN;
  return env;
}

async function get(p) {
  const res = await fetch(`${base}${p}`, { redirect: "manual" });
  return { status: res.status, headers: res.headers, text: await res.text() };
}

const h1 = (html) =>
  (html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)?.[1] ?? "").replace(/<[^>]+>/g, "").trim();

const decode = (s) => s.replace(/&amp;/g, "&").replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"');

const revalidate = (body, secret = SECRET) =>
  fetch(`${base}/api/revalidate`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-revalidation-secret": secret },
    body: JSON.stringify(body),
  });

/** Retry an assertion. The first request after a webhook is served stale. */
async function eventually(fn, { timeout = 20000, every = 400 } = {}) {
  const start = Date.now();
  let last;
  while (Date.now() - start < timeout) {
    try {
      return await fn();
    } catch (err) {
      last = err;
      await sleep(every);
    }
  }
  throw last;
}

function stopServer() {
  if (server?.pid) {
    try {
      process.kill(-server.pid, "SIGTERM"); // the whole process group
    } catch {}
  }
}

describe("smoke", { timeout: 15 * 60 * 1000 }, () => {
  before(async () => {
    let appPort;
    [mockPort, appPort] = await freePorts(2);
    base = `http://127.0.0.1:${appPort}`;
    const env = smokeEnv();

    // The mock is deliberately not listening yet: Sanity is unreachable now.
    if (!process.env.SMOKE_SKIP_BUILD) {
      rmSync(path.join(ROOT, ".next"), { recursive: true, force: true });
      const built = spawnSync("npm", ["run", "build"], {
        cwd: ROOT,
        env,
        encoding: "utf8",
        maxBuffer: 64 * 1024 * 1024,
        timeout: 10 * 60 * 1000,
      });
      buildStatus = built.status;
      buildLog = `${built.stdout}\n${built.stderr}`;
      // Stop here with the build output. Carrying on would start a server that
      // exits at once and fail a minute later with an unrelated fetch error.
      if (buildStatus !== 0) {
        throw new Error(
          `next build failed (exit ${buildStatus}, signal ${built.signal})\n${buildLog.slice(-4000)}`
        );
      }
    }

    server = spawn(
      process.execPath,
      [path.join(ROOT, "node_modules/next/dist/bin/next"), "start", "-p", String(appPort)],
      { cwd: ROOT, env, detached: true, stdio: ["ignore", "pipe", "pipe"] }
    );
    server.stdout.on("data", (d) => (serverLog += d));
    server.stderr.on("data", (d) => (serverLog += d));
    process.once("exit", stopServer);

    await eventually(async () => assert.equal((await get("/api/health")).status, 200), {
      timeout: 60000,
      every: 500,
    });
  });

  after(async () => {
    stopServer();
    await mock.close().catch(() => {});
    if (process.exitCode) console.error(`--- server log ---\n${serverLog.slice(-4000)}`);
  });

  describe("Sanity unreachable at build time", () => {
    it("the build succeeds", { skip: !!process.env.SMOKE_SKIP_BUILD }, () => {
      assert.equal(buildStatus, 0, buildLog.slice(-3000));
      // Guard against a vacuous pass: Sanity really was unreachable.
      assert.match(buildLog, /\[sanity\.[\w-]+\] fetch failed/);
    });

    it("renders the homepage", async () => {
      const res = await get("/");
      assert.equal(res.status, 200);
      assert.match(h1(res.text), /lead follow-up/i);
      assert.match(res.text, /application\/ld\+json/);
    });

    it("renders the contact page", async () => {
      const res = await get("/contact");
      assert.equal(res.status, 200);
      assert.match(h1(res.text), /Get in touch/);
    });

    it("renders the intake fork with both paths", async () => {
      const res = await get("/intake");
      assert.equal(res.status, 200);
      assert.match(h1(res.text), /Start your intake/);
      assert.match(res.text, /href="\/intake\/website"/);
      assert.match(res.text, /href="\/intake\/automation"/);
    });

    it("renders the website intake", async () => {
      const res = await get("/intake/website");
      assert.equal(res.status, 200);
      assert.match(h1(res.text), /Website build intake/);
    });

    it("renders the automation intake", async () => {
      const res = await get("/intake/automation");
      assert.equal(res.status, 200);
      assert.match(h1(res.text), /Automation and operations intake/);
    });

    it("rejects an automation intake with an unexpected field", async () => {
      const res = await fetch(`${base}/api/automation-intake`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ unexpected: "x" }),
      });
      assert.equal(res.status, 400);
      assert.match((await res.json()).error, /Unexpected field/);
    });

    describe("automation intake pre-Turnstile validation", () => {
      const valid = {
        contactName: "Test User",
        email: "test@example.com",
        phone: "555-0100",
        processDescription: "Manual invoicing",
        trigger: "New order",
        destination: "QuickBooks",
        successDescription: "Invoice sent",
        hosting: "Managed by Luwah",
        printedName: "Test User",
        agreed: true,
      };
      let n = 0;
      // Each call gets its own forwarded IP so the 5 per minute limiter never trips.
      const post = (body, raw) =>
        fetch(`${base}/api/automation-intake`, {
          method: "POST",
          headers: { "content-type": "application/json", "x-forwarded-for": `10.9.0.${++n}` },
          body: raw ?? JSON.stringify(body),
        });
      const expect400 = async (body, re, raw) => {
        const res = await post(body, raw);
        assert.equal(res.status, 400);
        if (re) assert.match((await res.json()).error, re);
      };

      it("rejects a non-JSON body", () => expect400(null, /Invalid request body/, "not json"));
      it("rejects an array body", () => expect400([], /Invalid request body/));
      it("rejects a null body", () => expect400(null, /Invalid request body/, "null"));
      it("rejects missing required fields", () => expect400({ ...valid, trigger: "  " }, /Missing required/));
      it("rejects agreed not true", () => expect400({ ...valid, agreed: "true" }, /Missing required/));
      it("rejects a bad email", () => expect400({ ...valid, email: "nope" }, /Invalid email/));
      it("rejects a hosting value outside the options", () => expect400({ ...valid, hosting: "Cloud 9" }, /Invalid field value/));
      it("rejects a bad timeline", () => expect400({ ...valid, timeline: "Yesterday" }, /Invalid field value/));
      it("rejects a bad budget", () => expect400({ ...valid, budget: "$1" }, /Invalid field value/));
      it("rejects an unknown tool", () => expect400({ ...valid, currentTools: ["Nope"] }, /Invalid field value/));
      for (const bad of ["0", "201", "1.5", "abc", "-3", "1e2"]) {
        it(`rejects hoursPerWeek ${bad}`, () => expect400({ ...valid, hoursPerWeek: bad }, /Invalid field value/));
      }
      it("rejects hoursPerWeek as a number or null", async () => {
        await expect400({ ...valid, hoursPerWeek: 5 }, /Invalid field value/);
        await expect400({ ...valid, hoursPerWeek: null }, /Invalid field value/);
      });
      for (const bad of ["ftp://x.com/a", "javascript:alert(1)", "example.com", "https://a b"]) {
        it(`rejects currentStateLink ${bad}`, () => expect400({ ...valid, currentStateLink: bad }, /Invalid field value/));
      }
      it("accepts boundary values past validation (stops at Turnstile, not 400)", async () => {
        for (const extra of [{ hoursPerWeek: "1" }, { hoursPerWeek: "200" }, { hoursPerWeek: "" }, { currentStateLink: "https://loom.com/share/x" }]) {
          const res = await post({ ...valid, ...extra });
          assert.notEqual(res.status, 400, JSON.stringify(extra));
        }
      });
      it("rate limits the sixth request from one client", async () => {
        const ip = "10.99.99.99";
        const statuses = [];
        for (let i = 0; i < 6; i++) {
          const res = await fetch(`${base}/api/automation-intake`, {
            method: "POST",
            headers: { "content-type": "application/json", "x-forwarded-for": ip },
            body: JSON.stringify({ unexpected: "x" }),
          });
          statuses.push(res.status);
          if (i === 5) assert.ok(res.headers.get("retry-after"));
        }
        assert.deepEqual(statuses, [400, 400, 400, 400, 400, 429]);
      });
    });

    describe("form routes reject malformed input before Turnstile", () => {
      let n = 0;
      // Own forwarded IP per call so the 5 per minute limiter never trips.
      const post = (route, body, raw) =>
        fetch(`${base}/api/${route}`, {
          method: "POST",
          headers: { "content-type": "application/json", "x-forwarded-for": `10.8.0.${++n}` },
          body: raw ?? JSON.stringify(body),
        });
      const expect400 = async (route, body, re, raw) => {
        const res = await post(route, body, raw);
        assert.equal(res.status, 400, `${route} ${raw ?? JSON.stringify(body)}`);
        assert.match((await res.json()).error, re);
      };
      const long = "x".repeat(6000);
      const cases = {
        contact: { fullName: "T", email: "t@example.com", message: "hi" },
        review: { reviewerName: "T", quote: "good", ratings: {} },
        "build-intake": { businessName: "B", contactName: "T", email: "t@example.com" },
        consultation: { contact: { full_name: "T", email: "t@example.com" }, business: { name: "B" } },
      };
      for (const [route, valid] of Object.entries(cases)) {
        it(`${route}: non-JSON, array and null bodies`, async () => {
          await expect400(route, null, /Invalid request body/, "not json");
          await expect400(route, [], /Invalid request body/);
          await expect400(route, null, /Invalid request body/, "null");
        });
      }
      it("long free text and real payloads pass validation (stop at Turnstile, not 400)", async () => {
        const emoji = "\u{1F600}".repeat(2000);
        const ok = [
          ["contact", { ...cases.contact, message: "x".repeat(5000) }],
          ["contact", { ...cases.contact, message: long }],
          ["review", { ...cases.review, quote: emoji, ratings: { a: 1 } }],
          ["consultation", { ...cases.consultation, needs: { biggest_challenge: long, help_areas: ["Web"] } }],
          ["build-intake", { ...cases["build-intake"], addons: ["a"], pages: ["b"], agreed: true }],
        ];
        for (const [route, body] of ok) {
          const res = await post(route, body);
          // review needs valid ratings, so it may 400 on ratings, never on the quote.
          if (route === "review") {
            const j = await res.json();
            assert.doesNotMatch(j.error ?? "", /Invalid field value/);
          } else {
            assert.notEqual(res.status, 400, route);
          }
        }
      });
      it("contact: wrong types and oversize", async () => {
        const v = cases.contact;
        await expect400("contact", { ...v, email: { a: 1 } }, /Invalid field value/);
        await expect400("contact", { ...v, fullName: ["T"] }, /Invalid field value/);
        await expect400("contact", { ...v, companyName: 5 }, /Invalid field value/);
        await expect400("contact", { ...v, email: "a".repeat(250) + "@b.co" }, /Invalid field value/);
        await expect400("contact", { ...v, fullName: "  " }, /Missing required/);
        await expect400("contact", { ...v, email: "nope" }, /Invalid email/);
      });
      it("review: wrong types and oversize", async () => {
        const v = cases.review;
        await expect400("review", { ...v, reviewerName: { a: 1 } }, /Invalid field value/);
        await expect400("review", { ...v, company: ["x"] }, /Invalid field value/);
        await expect400("review", { ...v, quote: "  " }, /Missing required/);
        await expect400("review", { ...v, ratings: "five" }, /Please rate every category/);
      });
      it("build-intake: wrong types and oversize", async () => {
        const v = cases["build-intake"];
        await expect400("build-intake", { ...v, email: ["t@example.com"] }, /Invalid field value/);
        await expect400("build-intake", { ...v, businessName: 7 }, /Invalid field value/);
        await expect400("build-intake", { ...v, email: "a".repeat(260) + "@b.co" }, /Invalid field value/);
        await expect400("build-intake", { ...v, contactName: " " }, /Missing required/);
        await expect400("build-intake", { ...v, email: "nope" }, /Invalid email/);
      });
      it("consultation: wrong types and oversize", async () => {
        const v = cases.consultation;
        await expect400("consultation", { ...v, contact: "x" }, /Invalid field value/);
        await expect400("consultation", { ...v, business: [] }, /Invalid field value/);
        await expect400("consultation", { ...v, contact: { ...v.contact, email: { a: 1 } } }, /Invalid field value/);
        await expect400("consultation", { ...v, contact: { ...v.contact, phone: long } }, /Invalid field value/);
        await expect400("consultation", { ...v, needs: { help_areas: "web" } }, /Invalid field value/);
        await expect400("consultation", { ...v, business: { name: " " } }, /Missing required/);
        await expect400("consultation", { ...v, contact: { full_name: "T", email: "nope" } }, /Invalid email/);
      });
    });

    it("automation form has no file input and no hosting prices", async () => {
      const res = await get("/intake/automation");
      assert.doesNotMatch(res.text, /type="file"/i);
      // Steps 2 to 4 render client side only, so check the form source and option lists.
      const form = readFileSync(path.join(ROOT, "src/app/intake/automation/AutomationIntakeForm.tsx"), "utf8");
      assert.doesNotMatch(form, /type="file"/i);
      assert.deepEqual(AUTOMATION_HOSTING_OPTIONS, ["Managed by Luwah", "Self-hosted n8n", "Not sure, please advise"]);
      for (const h of AUTOMATION_HOSTING_OPTIONS) assert.doesNotMatch(h, /\$/);
      assert.doesNotMatch(form, /\bHOSTING_OPTIONS|\bAUTOMATION_OPTIONS|@\/data\//);
    });

    it("website intake still has no file input and links stay on /intake/website", async () => {
      const res = await get("/intake/website");
      assert.doesNotMatch(res.text, /type="file"/i);
      const order = await get("/order");
      assert.doesNotMatch(order.text, /href="\/intake"/);
    });

    it("renders a Sanity-driven route from the bundled content", async () => {
      const res = await get(`/work/${BUNDLED.slug}`);
      assert.equal(res.status, 200);
      assert.equal(decode(h1(res.text)), BUNDLED.title);
      assert.match(res.text, new RegExp(`rel="canonical" href="https://luwahtechnologies.com/work/${BUNDLED.slug}"`));
    });

    it("answers 5xx, never a 404, for a Sanity-only slug it cannot look up", async () => {
      const res = await get(`/work/${SANITY_ONLY}`);
      assert.ok(res.status >= 500, `expected 5xx, got ${res.status}`);
    });

    it("serves the sitemap and robots", async () => {
      const sitemap = await get("/sitemap.xml");
      assert.equal(sitemap.status, 200);
      assert.match(sitemap.text, new RegExp(`/work/${BUNDLED.slug}<`));
      assert.match(sitemap.text, /\/intake\/website</);
      assert.match(sitemap.text, /\/intake\/automation</);
      const robots = await get("/robots.txt");
      assert.equal(robots.status, 200);
      // "Disallow: /review" alone is a prefix rule and would also block the
      // public /reviews page that the sitemap lists.
      assert.match(robots.text, /Disallow: \/review\$/);
      assert.doesNotMatch(robots.text, /Disallow: \/review\s/);
      assert.doesNotMatch(sitemap.text, /\/pricing</);
      assert.doesNotMatch(sitemap.text, /\/ib/);
      assert.doesNotMatch(robots.text, /ib/);
    });

    it("exposes the build id", async () => {
      const home = await get("/");
      assert.equal(home.headers.get("x-build-id"), BUILD_ID);
      const status = await get("/status");
      assert.equal(status.status, 200);
      assert.match(status.text, new RegExp(`data-testid="status-build"[^>]*>${BUILD_ID}<`));
      assert.match(status.text, /noindex/);
      assert.equal((await (await fetch(`${base}/api/health`)).json()).version, BUILD_ID);
    });

    describe("public pricing removal, quote form, invoice gate", () => {
      let n = 0;
      const ip = () => `10.9.0.${++n}`;
      const post = (p, body, headers = {}) =>
        fetch(`${base}${p}`, {
          method: "POST",
          redirect: "manual",
          headers: { "content-type": "application/json", "x-forwarded-for": ip(), ...headers },
          body: typeof body === "string" ? body : JSON.stringify(body),
        });
      const T = PATH_TOKEN;
      // React flight data holds quoted references such as "$1" and "$L10".
      // Strip those whole tokens so only real text can match a price pattern.
      // Next 16.5 also emits path refs such as "$19:props:children".
      const noFlight = (html) => html.replace(/\\?"\$[0-9A-Za-z]+(?::[\w$]+)*\\?"/g, "");

      it("shows no dollar amounts on /order, /web-design, /faq, /about", async () => {
        for (const p of ["/order", "/web-design", "/faq", "/about", "/intake/website"]) {
          const res = await get(p);
          assert.equal(res.status, 200, p);
          assert.doesNotMatch(noFlight(res.text), /\$\s?\d/, p);
        }
      });

      it("/services shows only the $150 starting price", async () => {
        const res = await get("/services");
        assert.equal(res.status, 200);
        assert.match(res.text, /Fixed-price projects start at \$150\./);
        const found = noFlight(res.text).match(/\$\s?\d+/g) ?? [];
        assert.ok(found.length > 0);
        for (const m of found) assert.equal(m, "$150");
      });

      describe("web-order rejects before Turnstile", () => {
        const valid = { fullName: "Test User", email: "test@example.com", tierKey: "nope" };
        const expect400 = async (body, re) => {
          const res = await post("/api/web-order", body);
          assert.equal(res.status, 400);
          if (re) assert.match((await res.json()).error, re);
        };
        it("unexpected field", () => expect400({ ...valid, foo: 1 }, /^Unexpected field: foo$/));
        it("array body", () => expect400([], /^Invalid request body$/));
        it("missing tierKey", () => {
          const { tierKey, ...rest } = valid;
          return expect400(rest);
        });
        it("unknown tier", () => expect400(valid, /Unknown option/));
      });

      it("/pricing redirects to /services", async () => {
        const res = await get("/pricing");
        assert.ok([301, 308].includes(res.status), String(res.status));
        assert.match(res.headers.get("location") ?? "", /\/services$/);
      });

      describe("invoice gate", () => {
        const login = (secret, ipAddr = ip()) =>
          fetch(`${base}/ib/${T}/session`, {
            method: "POST",
            redirect: "manual",
            headers: { "content-type": "application/x-www-form-urlencoded", "x-forwarded-for": ipAddr },
            body: new URLSearchParams({ secret }).toString(),
          });

        it("wrong path token is 404", async () => {
          assert.equal((await get("/ib/wrong")).status, 404);
        });

        it("right token shows the login form, noindex and no-store, no prices", async () => {
          const res = await get(`/ib/${T}`);
          assert.equal(res.status, 200);
          assert.match(res.headers.get("x-robots-tag") ?? "", /noindex/i);
          assert.match(res.headers.get("cache-control") ?? "", /no-store/i);
          assert.match(res.text, /<form[^>]*action="\/ib\/[^"]+\/session"[^>]*method="post"/i);
          assert.match(res.text, /name="secret"/);
          assert.doesNotMatch(noFlight(res.text), /\$\s?\d/);
          assert.doesNotMatch(res.text, /Print or save as PDF/);
        });

        it("wrong secret redirects to ?e=1 without a cookie", async () => {
          const res = await login("wrong-secret");
          assert.equal(res.status, 303);
          assert.match(res.headers.get("location") ?? "", /\?e=1$/);
          assert.equal(res.headers.getSetCookie().length, 0);
        });

        it("right secret sets a hardened cookie", async () => {
          const res = await login(ADMIN_SECRET);
          assert.equal(res.status, 303);
          const raw = res.headers.getSetCookie();
          assert.equal(raw.length, 1);
          assert.match(raw[0], /HttpOnly/i);
          assert.match(raw[0], /SameSite=Strict/i);
          assert.ok(raw[0].includes(`Path=/ib/${T}`));
        });

        const validCookie = async () => (await login(ADMIN_SECRET)).headers.getSetCookie()[0].split(";")[0];

        // Known product finding (see .pipeline/changes-P10.md): the page calls
        // getWebCatalog() without failOpen, so it 500s while Sanity is down.
        it("a valid cookie unlocks the builder", async () => {
          const ok = await fetch(`${base}/ib/${T}`, { headers: { cookie: await validCookie() } });
          assert.equal(ok.status, 200);
          assert.match(await ok.text(), /Print or save as PDF/);
        });

        it("a tampered cookie gets the login form", async () => {
          const cookie = await validCookie();
          const last = cookie.slice(-1);
          const tampered = cookie.slice(0, -1) + (last === "a" ? "b" : "a");
          const bad = await fetch(`${base}/ib/${T}`, { headers: { cookie: tampered } });
          assert.equal(bad.status, 200);
          const html = await bad.text();
          assert.match(html, /name="secret"/);
          assert.doesNotMatch(html, /Print or save as PDF/);
        });

        it("GET on the session route is 405", async () => {
          assert.equal((await get(`/ib/${T}/session`)).status, 405);
        });
      });

      it("footer links to /faq, the mailbox and the maps listing", async () => {
        const res = await get("/");
        assert.match(res.text, /href="\/faq"/);
        assert.doesNotMatch(res.text, /href="\/#faq"/);
        assert.match(res.text, /mailto:hello@luwahtechnologies\.com/);
        assert.ok(res.text.includes(MAPS_URL));
      });

      it("home schema has sameAs and no aggregate rating", async () => {
        const res = await get("/");
        assert.ok(res.text.includes(MAPS_URL));
        assert.match(res.text, /"sameAs":\[[^\]]*maps\.app\.goo\.gl/);
        assert.match(res.text, /Luwah Technologies LLC/);
        assert.doesNotMatch(res.text, /aggregateRating/i);
      });

      it("old CTA wording is gone", async () => {
        const home = await get("/");
        assert.doesNotMatch(home.text, /Get Started/);
        assert.doesNotMatch(home.text, /Start Your Project/);
        assert.doesNotMatch((await get("/work")).text, /Start Your Project/);
      });
    });

    it("rejects revalidation without the secret", async () => {
      assert.equal((await revalidate({ _type: "project" }, "")).status, 401);
      assert.equal((await revalidate({ _type: "project" }, "wrong")).status, 401);
    });
  });

  describe("Sanity comes back", () => {
    before(async () => {
      mock.state.docs.project = [
        project(BUNDLED.slug, "Smoke project A v1"),
        project(SANITY_ONLY, "Smoke project B v1"),
      ];
      await mock.listen(mockPort);
    });

    it("one webhook heals pages that were built during the outage", async () => {
      const res = await revalidate({ _type: "project" });
      assert.equal(res.status, 200);
      assert.deepEqual((await res.json()).tags, ["sanity:project"]);

      // The bundled page is served stale once while it rebuilds.
      await eventually(async () => {
        assert.equal(h1((await get(`/work/${BUNDLED.slug}`)).text), "Smoke project A v1");
      });
      const created = await get(`/work/${SANITY_ONLY}`);
      assert.equal(created.status, 200, "an outage must not leave a cached 404 behind");
      assert.equal(h1(created.text), "Smoke project B v1");
    });

    it("the same webhook refreshes the sitemap", async () => {
      await eventually(async () => {
        assert.match((await get("/sitemap.xml")).text, new RegExp(`/work/${SANITY_ONLY}<`));
      });
    });

    it("an edit shows up after the next webhook", async () => {
      mock.state.docs.project = [
        project(BUNDLED.slug, "Smoke project A v2"),
        project(SANITY_ONLY, "Smoke project B v2"),
      ];
      await revalidate({ _type: "project" });
      // Visit both, so both have v2 as their last good copy for the outage
      // tests below. A stale page is only rebuilt when someone requests it.
      for (const [slug, title] of [
        [BUNDLED.slug, "Smoke project A v2"],
        [SANITY_ONLY, "Smoke project B v2"],
      ]) {
        await eventually(async () => {
          assert.equal(h1((await get(`/work/${slug}`)).text), title);
        });
      }
    });

    it("the list page shows Sanity content, and its query does not fetch bodies", async () => {
      await eventually(async () => {
        const list = await get("/work");
        assert.equal(list.status, 200);
        assert.match(list.text, /Smoke project A v2/);
        assert.match(list.text, /Smoke project B v2/);
      });
      const projectList = mock.state.hits.filter(
        (q) => q.includes('_type == "project"') && q.includes("order(completed desc)")
      );
      assert.ok(projectList.length > 0, "no project list query was seen");
      for (const q of projectList) assert.doesNotMatch(q, /overview|challenge|solution/);
    });
  });

  describe("Sanity fails while the site is running", () => {
    before(() => {
      mock.state.mode = "error";
    });

    it("keeps serving the last good pages after a webhook marks them stale", async () => {
      assert.equal((await revalidate({ _type: "project" })).status, 200);

      // Each request triggers a rebuild that fails. Every response must
      // still be the v2 content, over enough time for the rebuilds to fail.
      const paths = [`/work/${BUNDLED.slug}`, `/work/${SANITY_ONLY}`];
      for (let round = 0; round < 6; round++) {
        for (const p of paths) {
          const res = await get(p);
          assert.equal(res.status, 200, `${p} round ${round}`);
          assert.match(h1(res.text), /Smoke project [AB] v2/, `${p} round ${round}`);
        }
        await sleep(2000);
      }
      const sitemap = await get("/sitemap.xml");
      assert.equal(sitemap.status, 200);
      assert.match(sitemap.text, new RegExp(`/work/${SANITY_ONLY}<`));
    });

    it("a stalled Sanity fails a first render fast instead of hanging it", async () => {
      mock.state.mode = "stall";
      // Never rendered before, so there is no stale copy: it has to ask Sanity.
      const start = Date.now();
      const res = await get("/work/smoke-never-rendered");
      const took = Date.now() - start;
      assert.ok(res.status >= 500, `expected 5xx, got ${res.status}`);
      // The read is capped at 5 seconds. Without the cap this waits for Next's
      // 60 second limit or longer.
      assert.ok(took < 15000, `took ${took} ms`);
    });

    it("recovers without a restart", async () => {
      mock.state.mode = "up";
      mock.state.docs.project = [
        project(BUNDLED.slug, "Smoke project A v3"),
        project(SANITY_ONLY, "Smoke project B v3"),
      ];
      await revalidate({ _type: "project" });
      await eventually(async () => {
        assert.equal(h1((await get(`/work/${SANITY_ONLY}`)).text), "Smoke project B v3");
      });
    });
  });
});
