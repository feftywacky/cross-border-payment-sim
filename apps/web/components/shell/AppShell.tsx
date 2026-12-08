"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { Logo } from "../ui/kit";

type Theme = "system" | "light" | "dark";

function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>("system");
  useEffect(() => {
    const t = document.documentElement.dataset.theme;
    if (t === "light" || t === "dark") queueMicrotask(() => setTheme(t));
  }, []);
  const apply = (t: Theme) => {
    setTheme(t);
    if (t === "system") delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = t;
    try {
      if (t === "system") localStorage.removeItem("theme");
      else localStorage.setItem("theme", t);
    } catch {
      /* storage unavailable */
    }
  };
  const next: Record<Theme, Theme> = { system: "dark", dark: "light", light: "system" };
  const icon: Record<Theme, ReactNode> = {
    system: <path d="M3 4h14v9H3zM7 16h6" />,
    dark: <path d="M15 12.5A6 6 0 0 1 7.5 5a6 6 0 1 0 7.5 7.5Z" />,
    light: (
      <>
        <circle cx="10" cy="10" r="3.2" />
        <path d="M10 2.5v2M10 15.5v2M2.5 10h2M15.5 10h2M4.7 4.7l1.4 1.4M13.9 13.9l1.4 1.4M4.7 15.3l1.4-1.4M13.9 6.1l1.4-1.4" />
      </>
    ),
  };
  return (
    <button
      type="button"
      onClick={() => apply(next[theme])}
      className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted transition hover:bg-hover hover:text-text"
      aria-label={`Theme: ${theme}. Switch to ${next[theme]}`}
      title={`Theme: ${theme}`}
    >
      <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        {icon[theme]}
      </svg>
    </button>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-30 border-b border-line bg-bg/85 backdrop-blur-md">
        <div className="mx-auto flex h-12 max-w-[1200px] items-center gap-3 px-4">
          <Link href="/" className="flex items-center gap-2" aria-label="Strait home">
            <Logo className="h-6 w-6" />
            <span className="text-[15px] font-semibold tracking-tight">Strait</span>
          </Link>
          <span className="hidden text-[12.5px] text-faint sm:inline">Live cross-border rates · stablecoin vs. banks</span>
          <nav className="ml-auto flex items-center gap-1" aria-label="Main">
            <Link href="/sources#method" className="rounded-md px-2 py-1 text-[12.5px] text-muted transition hover:bg-hover hover:text-text">
              Method
            </Link>
            <ThemeToggle />
          </nav>
        </div>
      </header>
      <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 pb-12">{children}</main>
      <footer className="mx-auto w-full max-w-[1200px] px-4 py-4 text-[11.5px] text-faint">
        Estimates from live public data. Not a quote — no money moves.
      </footer>
    </div>
  );
}
