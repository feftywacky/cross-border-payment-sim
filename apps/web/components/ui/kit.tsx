"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import type { Family } from "@/lib/derive";

export const cn = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

/** Strait mark: two shores with a passage between them. */
export function Logo({ className }: { className?: string }) {
  const id = useId();
  return (
    <svg aria-hidden viewBox="0 0 32 32" className={className}>
      <defs>
        <linearGradient id={id} x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="#2563eb" />
          <stop offset="1" stopColor="#14b8a6" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="8" fill={`url(#${id})`} />
      <path d="M7 7h12L7 19z" fill="#fff" fillOpacity=".38" stroke="#fff" strokeOpacity=".38" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M25 13v12H13z" fill="#fff" fillOpacity=".38" stroke="#fff" strokeOpacity=".38" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M11.5 20.5 20.5 11.5M14.5 11.5h6v6" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Radio-group segmented control: real radios, so it is keyboard- and screen-reader-native. */
export function Seg<T extends string>({
  label,
  value,
  onChange,
  options,
  size = "md",
}: {
  label: string;
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: ReactNode; hint?: string }[];
  size?: "sm" | "md";
}) {
  const name = useId();
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-lg border border-line bg-panel-2 p-0.5">
      {options.map((o) => (
        <label
          key={o.value}
          title={o.hint}
          className={cn(
            "relative cursor-pointer select-none rounded-md font-medium whitespace-nowrap transition has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-usdc",
            size === "sm" ? "px-2 py-0.5 text-[11.5px]" : "px-2.5 py-1 text-xs",
            value === o.value ? "bg-hover text-text shadow-[inset_0_0_0_1px_var(--line-2)]" : "text-muted hover:text-text",
          )}
        >
          <input type="radio" name={name} value={o.value} aria-label={o.hint ?? (typeof o.label === "string" ? o.label : undefined)} checked={value === o.value} onChange={() => onChange(o.value)} className="absolute inset-0 m-0 cursor-pointer appearance-none opacity-0" />
          {o.label}
        </label>
      ))}
    </div>
  );
}

type Tone = "neutral" | "usdc" | "up" | "down" | "warn";

export function Tag({ tone = "neutral", children, className, title }: { tone?: Tone; children: ReactNode; className?: string; title?: string }) {
  return (
    <span
      title={title}
      className={cn(
        "inline-flex h-[18px] items-center gap-1 whitespace-nowrap rounded px-1.5 font-mono text-[10px] font-medium uppercase tracking-wide",
        tone === "neutral" && "bg-hover text-muted",
        tone === "usdc" && "bg-usdc-soft text-usdc-ink",
        tone === "up" && "bg-up-soft text-up",
        tone === "down" && "bg-down-soft text-down",
        tone === "warn" && "bg-warn-soft text-warn",
        className,
      )}
    >
      {children}
    </span>
  );
}

export function Dot({ tone, pulse, label }: { tone: "live" | "off" | "error" | "warn"; pulse?: boolean; label?: string }) {
  const color = { live: "text-up bg-up", warn: "text-warn bg-warn", off: "text-faint bg-faint", error: "text-down bg-down" }[tone];
  return <span role={label ? "img" : undefined} aria-label={label} aria-hidden={!label} className={cn("inline-block h-1.5 w-1.5 shrink-0 rounded-full", color, pulse && "pulse")} />;
}

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn("skeleton", className)} />;
}

export function Spinner({ label }: { label?: string }) {
  return (
    <span role="status" className="inline-flex items-center gap-2 text-xs text-muted">
      <svg aria-hidden viewBox="0 0 16 16" className="h-3.5 w-3.5 animate-spin">
        <circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" strokeOpacity="0.25" strokeWidth="2" />
        <path d="M14 8a6 6 0 0 0-6-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
      {label ?? "Loading"}
    </span>
  );
}

/** Family mark: colour AND shape (circle / diamond / square), so identity never rests on hue alone. */
export function FamilyMark({ family, size = 10 }: { family: Family; size?: number }) {
  const fill = `var(--${family})`;
  return (
    <svg aria-hidden width={size} height={size} viewBox="0 0 10 10" className="shrink-0">
      {family === "usdc" && <circle cx="5" cy="5" r="4.5" fill={fill} />}
      {family === "app" && <path d="M5 0.5 9.5 5 5 9.5 0.5 5Z" fill={fill} />}
      {family === "bank" && <rect x="1" y="1" width="8" height="8" rx="1.5" fill={fill} />}
    </svg>
  );
}

/** Monogram avatar tinted by family. */
export function Avatar({ text, family }: { text: string; family: Family }) {
  return (
    <span
      aria-hidden
      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg font-mono text-[11px] font-semibold"
      style={{ background: `color-mix(in oklab, var(--${family}) 16%, transparent)`, color: `var(--${family}-ink, var(--${family}))` }}
    >
      {text}
    </span>
  );
}

/** A figure that flashes green/red when it moves between polls. */
export function Tick({ value, children, className }: { value: number | null | undefined; children: ReactNode; className?: string }) {
  const [s, setS] = useState({ v: value, dir: 0, n: 0 });
  if (value != null && s.v != null && value !== s.v) setS({ v: value, dir: value > s.v ? 1 : -1, n: s.n + 1 });
  else if (value !== s.v) setS({ v: value, dir: 0, n: s.n });
  return (
    <span key={s.n} className={cn(className, s.n > 0 && (s.dir > 0 ? "tick-up" : s.dir < 0 ? "tick-down" : ""))}>
      {children}
    </span>
  );
}

export function ErrorNote({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <p role="alert" className="rounded-xl border border-down/30 bg-down-soft px-4 py-3 text-[13px]">
      <span className="font-medium text-down">{title}</span> <span className="text-muted">{children}</span>
    </p>
  );
}

export function Drawer({ open, onClose, label, children }: { open: boolean; onClose: () => void; label: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      aria-label={label}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      className="fixed inset-y-0 right-0 left-auto m-0 h-dvh max-h-dvh w-[min(520px,100vw)] max-w-none overflow-hidden border-l border-line bg-panel p-0 text-text shadow-2xl"
    >
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between border-b border-line px-5 py-2.5">
          <span className="eyebrow">{label}</span>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-md px-2 py-1 text-xs text-muted hover:bg-hover hover:text-text">
            Close <kbd className="ml-1 rounded border border-line px-1 font-mono text-[10px]">esc</kbd>
          </button>
        </div>
        <div className="scroll-thin flex-1 overflow-y-auto">{open && children}</div>
      </div>
    </dialog>
  );
}
