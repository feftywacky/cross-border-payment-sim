"use client";

import type { ComparisonResponse } from "@sim/contracts";
import { useState } from "react";
import { FAMILY_LABEL, type Names, type Option } from "@/lib/derive";
import { chainSym, dpOf, dur, num } from "@/lib/format";
import { cn, FamilyMark, Tick } from "../ui/kit";
import type { Point } from "./useLive";

/** "Your bank" choice, remembered per sending currency. Client-only: Hero renders after the first fetch. */
function stored(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function Delta({ v, ccy }: { v: number; ccy: string }) {
  return (
    <span className={cn("num", v > 0 ? "text-up" : v < 0 ? "text-down" : "text-muted")}>
      {v > 0 ? "+" : v < 0 ? "−" : ""}
      {num(Math.abs(v), dpOf(ccy))} {ccy}
    </span>
  );
}

/** Live sparkline of how far the best stablecoin route is ahead of (or behind) the best non-crypto option. */
function Edge({ history, ccy }: { history: Point[]; ccy: string }) {
  const pts = history.filter((p) => p.usdc != null && p.conv != null).map((p) => ({ t: p.t, v: p.usdc! - p.conv! }));
  if (!pts.length) return null;
  const W = 240;
  const H = 40;
  const vs = pts.map((p) => p.v);
  const lo = Math.min(...vs, 0);
  const hi = Math.max(...vs, 0);
  const span = hi - lo || 1;
  const x = (i: number) => (pts.length === 1 ? W : (i / (pts.length - 1)) * W);
  const y = (v: number) => H - 3 - ((v - lo) / span) * (H - 6);
  const last = pts[pts.length - 1].v;
  const secs = Math.round((pts[pts.length - 1].t - pts[0].t) / 1000);
  return (
    <div className="min-w-0">
      <div className="flex items-baseline justify-between gap-3">
        <span className="eyebrow">Stablecoin edge</span>
        <span className="text-[12px]">
          <Tick value={last}>
            <Delta v={last} ccy={ccy} />
          </Tick>
        </span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="mt-1.5 h-10 w-full" aria-label={`Stablecoin edge over the last ${secs}s`}>
        <line x1="0" x2={W} y1={y(0)} y2={y(0)} stroke="var(--line-2)" strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />
        <polyline
          points={pts.map((p, i) => `${x(i)},${y(p.v)}`).join(" ")}
          fill="none"
          stroke={last >= 0 ? "var(--up)" : "var(--down)"}
          strokeWidth="1.75"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
        <circle cx={x(pts.length - 1)} cy={y(last)} r="2.5" fill={last >= 0 ? "var(--up)" : "var(--down)"} />
      </svg>
      <div className="mt-0.5 text-[10.5px] text-faint">vs best non-crypto · {pts.length > 1 ? `last ${secs < 120 ? `${secs}s` : `${Math.round(secs / 60)}m`}` : "collecting…"}</div>
    </div>
  );
}

export function Hero({
  data,
  options,
  names,
  history,
  stale,
  onOpen,
}: {
  data: ComparisonResponse;
  options: Option[];
  names: Names;
  history: Point[];
  stale: boolean;
  onOpen: (o: Option) => void;
}) {
  const ccy = data.request.destination_currency;
  const best = [...options].sort((a, b) => Number(b.best.recipient_amount) - Number(a.best.recipient_amount))[0];
  const banks = options.filter((o) => o.family === "bank").sort((a, b) => Number(b.best.recipient_amount) - Number(a.best.recipient_amount));
  const wise = options.find((o) => o.key === "conv:wise");
  const storeKey = `strait.bank.${data.request.source_currency}`;
  const [, rerender] = useState(0);
  const bank = banks.find((b) => b.key === stored(storeKey)) ?? banks[0];

  if (!best) {
    return (
      <section className="rounded-2xl border border-line bg-panel p-5">
        <h2 className="text-base font-semibold">No route available</h2>
        <p className="mt-1 text-[13px] text-muted">Try another amount or payment method.</p>
      </section>
    );
  }
  const r = best.best;
  const amt = Number(r.recipient_amount);
  const chain = r.type === "usdc" ? names.net(r.network) : null;

  return (
    <section aria-labelledby="hero" className={cn("overflow-hidden rounded-2xl border border-line bg-panel transition-opacity", stale && "opacity-60")}>
      <div className="grid gap-5 p-5 md:grid-cols-[minmax(0,1fr)_240px]">
        <div className="min-w-0">
          <h2 id="hero" className="eyebrow flex items-center gap-1.5">
            <FamilyMark family={best.family} /> Best right now · {FAMILY_LABEL[best.family]}
          </h2>
          <div className="num mt-2 text-[40px] leading-[44px] font-semibold tracking-tight">
            <Tick value={amt}>{num(amt, dpOf(ccy))}</Tick>
            <span className="ml-2 text-lg font-medium text-muted">{ccy}</span>
          </div>
          <button type="button" onClick={() => onOpen(best)} className="mt-1.5 flex max-w-full items-center gap-1.5 text-left text-[13px] text-muted hover:text-text">
            <span className="truncate">
              <span className="font-medium text-text">{best.title}</span>
              {chain && <> · USDC on {chain}</>} · {r.duration.known ? `~${dur(r.duration.typical)}` : "time unknown"}
            </span>
            <span aria-hidden className="text-faint">→</span>
          </button>
        </div>
        {best.family === "usdc" || options.some((o) => o.family === "usdc") ? <Edge history={history} ccy={ccy} /> : null}
      </div>
      <dl className="grid grid-cols-2 border-t border-line text-[12.5px] sm:grid-cols-4">
        {wise && wise !== best && (
          <div className="border-r border-line px-5 py-3">
            <dt className="eyebrow">vs Wise</dt>
            <dd className="mt-0.5">
              <Delta v={amt - Number(wise.best.recipient_amount)} ccy={ccy} />
            </dd>
          </div>
        )}
        {bank && bank !== best && (
          <div className="border-r border-line px-5 py-3">
            <dt className="eyebrow flex items-center gap-1">
              vs
              <select
                aria-label="Your bank"
                value={bank.key}
                onChange={(e) => {
                  try {
                    localStorage.setItem(storeKey, e.target.value);
                  } catch {
                    /* storage unavailable */
                  }
                  rerender((n) => n + 1);
                }}
                className="-my-0.5 max-w-[130px] cursor-pointer truncate rounded bg-transparent font-mono text-[10.5px] tracking-[0.08em] text-text uppercase outline-none hover:bg-hover"
              >
                {banks.map((b) => (
                  <option key={b.key} value={b.key}>
                    {b.title}
                  </option>
                ))}
              </select>
            </dt>
            <dd className="mt-0.5">
              <Delta v={amt - Number(bank.best.recipient_amount)} ccy={ccy} />
            </dd>
          </div>
        )}
        <div className="border-r border-line px-5 py-3">
          <dt className="eyebrow">Total cost</dt>
          <dd className="num mt-0.5">{num(r.all_in_cost_pct, 2)}%</dd>
        </div>
        <div className="px-5 py-3">
          <dt className="eyebrow">Arrives</dt>
          <dd className="num mt-0.5">{r.duration.known ? `${dur(r.duration.min)}–${dur(r.duration.max)}` : "—"}</dd>
        </div>
      </dl>
      {r.type === "usdc" && best.variants.length > 1 && (
        <div className="flex flex-wrap items-center gap-1 border-t border-line px-5 py-2.5 text-[11px] text-faint">
          Also via
          {best.variants
            .filter((v) => v.id !== r.id)
            .slice(0, 6)
            .map((v) => (
              <span key={v.id} className="num rounded bg-usdc-soft px-1 text-[10px] text-usdc-ink" title={names.net(v.network)}>
                {chainSym(v.network)}
              </span>
            ))}
        </div>
      )}
    </section>
  );
}
