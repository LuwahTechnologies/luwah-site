"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { ArrowUp } from "lucide-react";
import { readStoredPrefs, resolveReduceMotion } from "@/lib/a11y";

export function BackToTop() {
  const path = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [focused, setFocused] = useState(false);
  const [barHeight, setBarHeight] = useState(0);
  // Not on the Studio or the internal invoice builder. A focused button stays,
  // so keyboard focus is never pulled out from under the visitor.
  const internal = /^\/(studio|ib)(\/|$)/.test(path ?? "");
  const shown = !internal && (scrolled || focused);

  useEffect(() => {
    const update = () => setScrolled(window.scrollY > window.innerHeight);
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [path]);

  // Sit above any bar pinned to the bottom of the screen, such as the cookie
  // banner. Its height changes with the screen width and it can come and go.
  useEffect(() => {
    if (!shown) return;
    const sizes = new ResizeObserver(() => place());
    function place() {
      let height = 0;
      document.querySelectorAll('[role="region"]').forEach((el) => {
        if (getComputedStyle(el).position !== "fixed") return;
        const box = el.getBoundingClientRect();
        if (!box.height || box.bottom < window.innerHeight - 1) return;
        sizes.observe(el);
        height = Math.max(height, window.innerHeight - box.top);
      });
      setBarHeight(height);
    }
    const added = new MutationObserver(place);
    added.observe(document.body, { childList: true, subtree: true });
    window.addEventListener("resize", place);
    place();
    return () => {
      sizes.disconnect();
      added.disconnect();
      window.removeEventListener("resize", place);
    };
  }, [shown]);

  // The footer pads itself by this, so its last line can scroll clear of the bar.
  useEffect(() => {
    document.documentElement.style.setProperty("--bottom-bar", `${barHeight}px`);
  }, [barHeight]);

  // Not rendered while hidden, so it can never take focus.
  if (!shown) return null;

  function toTop() {
    const reduce = resolveReduceMotion(readStoredPrefs());
    // "instant", not "auto": html sets scroll-behavior: smooth.
    window.scrollTo({ top: 0, behavior: reduce ? "instant" : "smooth" });
    document.getElementById("main-content")?.focus({ preventScroll: true });
  }

  return (
    <button
      type="button"
      onClick={toTop}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      aria-label="Back to top"
      // Right side, level with the accessibility launcher on the left.
      className="dual-focus fixed right-5 z-30 flex h-12 w-12 cursor-pointer items-center justify-center rounded-full in-data-menu-open:invisible print:hidden"
      style={{
        bottom: barHeight ? barHeight + 12 : 24,
        background: "var(--color-bg-secondary)",
        border: "1px solid var(--color-copper)",
        color: "var(--color-copper)",
      }}
    >
      <ArrowUp size={20} aria-hidden="true" />
    </button>
  );
}
