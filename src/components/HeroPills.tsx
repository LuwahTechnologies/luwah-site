"use client";

import { useEffect, useState } from "react";
import { Pause, Play } from "lucide-react";
import { A11Y_PREFS_EVENT, readStoredPrefs, resolveReduceMotion } from "@/lib/a11y";

// One row per pill, five lines per row. Edit the wording here. A longer line
// widens its pill, so check 1280px and 375px after a change.
const HERO_LINES = [
  // Automation
  [
    "Automation for the tasks you repeat every week",
    "Move data between apps without retyping it",
    "Reports that build themselves on a schedule",
    "Form entries filed straight into your spreadsheet",
    "Workflows in the cloud or scripts on your machine",
  ],
  // Websites
  [
    "Websites built for your business, not from templates",
    "You keep your code and your data",
    "Contact forms that reach your inbox",
    "Online booking built into your site",
    "Every website includes 30 days of support",
  ],
  // Working together
  [
    "Your first consultation is free",
    "Thirty minutes to talk through your project",
    "Straight advice on which tools to use",
    "Tested before you sign off",
    "Based in Aurora, Colorado",
  ],
];

// Phones show one pill, so it takes a line from each row in turn.
const PHONE_LINES = HERO_LINES[0].flatMap((_, i) => HERO_LINES.map((row) => row[i]));

// From md up one pill changes per step, so each line holds for three steps.
const STEP_MS = 2500;

function Pill({ lines, active }: { lines: string[]; active: number }) {
  return (
    <span
      // Not rounded-full, which turns a tall wrapped pill into a circle.
      className="inline-grid rounded-3xl px-4 py-1.5 text-xs font-medium"
      style={{
        background: "rgba(255,255,255,0.05)",
        border: "1px solid rgba(255,255,255,0.08)",
        color: "var(--color-text-secondary)",
      }}
    >
      {lines.map((line, i) => (
        // All lines share one grid cell, so the pill is always the size of its longest line.
        <span
          key={line}
          className={`col-start-1 row-start-1 self-center text-center text-balance transition-[opacity,visibility] duration-500 ${
            i === active ? "visible opacity-100 delay-500" : "invisible opacity-0"
          }`}
        >
          {/* Inline, so the dot stays beside the first word when a line wraps. */}
          <span
            className="mr-2 inline-block h-1.5 w-1.5 rounded-full align-middle"
            style={{ backgroundColor: "var(--color-copper)" }}
            aria-hidden="true"
          />
          {line}
        </span>
      ))}
    </span>
  );
}

export function HeroPills() {
  const [step, setStep] = useState(0);
  const [paused, setPaused] = useState(false);
  // Starts true so nothing moves before the visitor's setting is known.
  const [reduceMotion, setReduceMotion] = useState(true);

  // The site's own reduce-motion setting wins over the system one.
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduceMotion(resolveReduceMotion(readStoredPrefs()));
    sync();
    media.addEventListener("change", sync);
    window.addEventListener(A11Y_PREFS_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      media.removeEventListener("change", sync);
      window.removeEventListener(A11Y_PREFS_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  useEffect(() => {
    if (paused || reduceMotion) return;
    const timer = window.setInterval(() => setStep((s) => s + 1), STEP_MS);
    return () => window.clearInterval(timer);
  }, [paused, reduceMotion]);

  const Icon = paused ? Play : Pause;

  return (
    // Phones wrap: with large text the button drops under the pill, not over it.
    <div className="mx-auto mb-6 flex flex-wrap items-center justify-center gap-x-1 md:grid md:grid-cols-[1fr_auto_1fr]">
      <span className="hidden md:block" />
      <ul role="list" className="hidden flex-col items-center gap-2 md:flex xl:flex-row">
        {HERO_LINES.map((lines, i) => (
          <li key={i} className="grid">
            <Pill lines={lines} active={Math.floor((step + 2 - i) / 3) % lines.length} />
          </li>
        ))}
      </ul>
      <p className="grid max-w-max min-w-0 flex-[1_1_9rem] md:hidden">
        <Pill lines={PHONE_LINES} active={Math.floor(step / 2) % PHONE_LINES.length} />
      </p>
      {/* Kept in the layout when hidden, so the pills do not shift. */}
      <button
        type="button"
        onClick={() => setPaused((p) => !p)}
        aria-label={paused ? "Play the rotating lines" : "Pause the rotating lines"}
        className={`dual-focus flex h-11 w-11 cursor-pointer items-center justify-center justify-self-start rounded-full border-none bg-transparent text-text-muted hover:text-text-primary ${
          reduceMotion ? "invisible" : ""
        }`}
      >
        <Icon size={14} aria-hidden="true" />
      </button>
    </div>
  );
}
