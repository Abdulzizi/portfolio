"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";

const THEME_EVENT = "portfolio-theme-change";

function subscribeTheme(onChange: () => void) {
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  window.addEventListener("storage", onChange);
  window.addEventListener(THEME_EVENT, onChange);
  media.addEventListener("change", onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(THEME_EVENT, onChange);
    media.removeEventListener("change", onChange);
  };
}

function readTheme() {
  const saved = window.localStorage.getItem("portfolio-theme");
  return saved ? saved === "dark" : window.matchMedia("(prefers-color-scheme: dark)").matches;
}

function readThemeOnServer() {
  return false;
}

export function TopBar({ home = false }: { home?: boolean }) {
  const pathname = usePathname();
  const dark = useSyncExternalStore(subscribeTheme, readTheme, readThemeOnServer);

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
  }, [dark]);

  function toggleTheme() {
    const enabled = !dark;
    window.localStorage.setItem("portfolio-theme", enabled ? "dark" : "light");
    window.dispatchEvent(new Event(THEME_EVENT));
  }

  return (
    <header className="field-nav" id="top">
      <Link href="/" className="field-mark" aria-label="A. J. Azizi, home">
        A/J
      </Link>
      <nav aria-label="Primary navigation">
        <Link
          href={home ? "#board" : "/"}
          aria-current={pathname === "/" ? "page" : undefined}
        >
          Board
        </Link>
        <Link
          href="/work"
          aria-current={pathname.startsWith("/work") ? "page" : undefined}
        >
          Work
        </Link>
        <Link
          href="/blog"
          aria-current={pathname.startsWith("/blog") ? "page" : undefined}
        >
          Notes
        </Link>
        <Link href={home ? "#contact" : "/#contact"}>Contact</Link>
      </nav>
      <div className="field-nav-tools">
        <button type="button" onClick={toggleTheme} aria-pressed={dark}>
          {dark ? "Light" : "Dark"}
          <span className="sr-only"> mode</span>
        </button>
      </div>
    </header>
  );
}
