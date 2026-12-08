"use client";

import { useEffect, useRef, useState } from "react";
import { FAMILY_LABEL, type Family, type Option } from "@/lib/derive";
import { dpOf, dur, num } from "@/lib/format";
import { cn, FamilyMark } from "../ui/kit";

const H = 240;
const M = { top: 40, right: 16, bottom: 28, left: 64 };
const TICKS = [5, 15, 60, 240, 720, 1440, 2880, 4320, 10080, 20160];

/** Family shape at (x, y): circle / diamond / square, matching FamilyMark, with a 2px surface ring. */
function Mark({ family, x, y, r, active }: { family: Family; x: number; y: number; r: number; active?: boolean }) {
  const common = { fill: `var(--${family})`, stroke: "var(--panel)", strokeWidth: 2 };
  const s = active ? r + 1.5 : r;
  if (family === "usdc") return <circle cx={x} cy={y} r={s} {...common} />;
  if (family === "app") return <path d={`M${x} ${y - s - 1}L${x + s + 1} ${y}L${x} ${y + s + 1}L${x - s - 1} ${y}Z`} {...common} />;
  return <rect x={x - s} y={y - s} width={s * 2} height={s * 2} rx={1.5} {...common} />;
}

function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

/** Speed vs. value: every option at (typical arrival time, amount received). Up-left is better. */
export function SpeedValue({ options, ccy, onOpen, stale }: { options: Option[]; ccy: string; onOpen: (o: Option) => void; stale: boolean }) {
  const [ref, W] = useWidth();
  const [hover, setHover] = useState<string | null>(null);
  const pts = options
    .filter((o) => o.best.duration.known && o.best.duration.typical != null)
    .map((o) => ({ o, t: Math.max(1, o.best.duration.typical!), v: Number(o.best.recipient_amount) }));
  const dp = dpOf(ccy);

  const families = (["usdc", "app", "bank"] as Family[]).filter((f) => pts.some((p) => p.o.family === f));
  const iw = Math.max(1, W - M.left - M.right);
  const ih = H - M.top - M.bottom;

  let body = null;
  if (W > 0 && pts.length) {
    const tLo = Math.log10(Math.min(...pts.map((p) => p.t)) / 1.6);
    const tHi = Math.log10(Math.max(...pts.map((p) => p.t)) * 1.6);
    const vLo = Math.min(...pts.map((p) => p.v));
    const vHi = Math.max(...pts.map((p) => p.v));
    const pad = (vHi - vLo || vHi * 0.01) * 0.12;
    const [y0, y1] = [vLo - pad, vHi + pad];
    const x = (t: number) => M.left + ((Math.log10(t) - tLo) / (tHi - tLo || 1)) * iw;
    const y = (v: number) => M.top + (1 - (v - y0) / (y1 - y0)) * ih;
    const xt = TICKS.filter((t) => Math.log10(t) >= tLo && Math.log10(t) <= tHi);
    const yt = [0, 0.5, 1].map((k) => y0 + pad + k * (vHi - vLo));
    const best = pts.reduce((a, b) => (b.v > a.v ? b : a));
    const wise = pts.find((p) => p.o.key === "conv:wise");
    const labeled = new Set([best.o.key, wise?.o.key].filter(Boolean) as string[]);
    const hp = pts.find((p) => p.o.key === hover);
    // draw the best, then the hovered point, last so they sit on top of near-identical routes
    const rank = (k: string) => (k === hover ? 2 : k === best.o.key ? 1 : 0);
    const ordered = [...pts].sort((a, b) => rank(a.o.key) - rank(b.o.key));

    body = (
      <>
        <svg width={W} height={H} role="img" aria-label={`Speed versus amount received for ${pts.length} options`} className="block overflow-visible">
          {yt.map((v, i) => (
            <g key={i}>
              <line x1={M.left} x2={W - M.right} y1={y(v)} y2={y(v)} stroke="var(--line)" />
              <text x={M.left - 8} y={y(v)} dy="0.32em" textAnchor="end" className="num fill-[var(--faint)] text-[10.5px]">
                {num(v, vHi - vLo > 100 ? 0 : dp)}
              </text>
            </g>
          ))}
          {xt.map((t) => (
            <text key={t} x={x(t)} y={H - 8} textAnchor="middle" className="num fill-[var(--faint)] text-[10.5px]">
              {dur(t)}
            </text>
          ))}
          <text x={M.left} y={10} className="fill-[var(--faint)] text-[10.5px]">
            {ccy} received ↑ · ← faster
          </text>
          {ordered.map((p) => (
            <g
              key={p.o.key}
              tabIndex={0}
              role="button"
              aria-label={`${p.o.title}: ${num(p.v, dp)} ${ccy}, ${dur(p.t)}`}
              className="cursor-pointer outline-none"
              onPointerEnter={() => setHover(p.o.key)}
              onPointerLeave={() => setHover((h) => (h === p.o.key ? null : h))}
              onFocus={() => setHover(p.o.key)}
              onBlur={() => setHover(null)}
              onClick={() => onOpen(p.o)}
              onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && onOpen(p.o)}
            >
              <circle cx={x(p.t)} cy={y(p.v)} r={12} fill="transparent" />
              <Mark family={p.o.family} x={x(p.t)} y={y(p.v)} r={4.5} active={hover === p.o.key} />
            </g>
          ))}
          {pts
            .filter((p) => labeled.has(p.o.key) && p.o.key !== hover)
            .map((p) => {
              const right = x(p.t) < M.left + iw * 0.7;
              const isBest = p.o.key === best.o.key;
              // Best sits above its dot, Wise below, so the two never collide in a tight cluster.
              const above = isBest ? y(p.v) - 18 > 14 : !(y(p.v) + 18 < M.top + ih);
              return (
                <text
                  key={`l${p.o.key}`}
                  x={isBest ? x(p.t) + (right ? 4 : -4) : Math.min(Math.max(x(p.t), M.left + 20), W - M.right - 20)}
                  y={y(p.v) + (above ? -11 : 15)}
                  dy="0.32em"
                  textAnchor={isBest ? (right ? "start" : "end") : "middle"}
                  className="pointer-events-none fill-[var(--muted)] text-[11px]"
                >
                  {p.o.key === best.o.key ? `Best · ${p.o.title}` : p.o.title}
                </text>
              );
            })}
        </svg>
        {hp && (
          <div
            role="tooltip"
            className="pointer-events-none absolute z-10 rounded-lg border border-line-2 bg-panel/95 px-3 py-2 text-xs shadow-xl backdrop-blur"
            style={{
              left: x(hp.t) > W * 0.6 ? undefined : x(hp.t) + 14,
              right: x(hp.t) > W * 0.6 ? W - x(hp.t) + 14 : undefined,
              top: Math.max(0, y(hp.v) - 24),
            }}
          >
            <div className="num text-[13px] font-semibold">
              {num(hp.v, dp)} {ccy}
            </div>
            <div className="mt-0.5 flex items-center gap-1.5 text-muted">
              <span aria-hidden className="inline-block h-0.5 w-3 rounded" style={{ background: `var(--${hp.o.family})` }} />
              {hp.o.title} · {dur(hp.t)}
            </div>
          </div>
        )}
      </>
    );
  }

  return (
    <section aria-labelledby="sv-h" className={cn("rounded-2xl border border-line bg-panel transition-opacity", stale && "opacity-60")}>
      <header className="flex flex-wrap items-center justify-between gap-2 px-4 pt-3.5">
        <h2 id="sv-h" className="text-[13px] font-semibold">
          Speed vs. value
        </h2>
        <ul className="flex items-center gap-3 text-[11.5px] text-muted" aria-label="Legend">
          {families.map((f) => (
            <li key={f} className="flex items-center gap-1.5">
              <FamilyMark family={f} size={9} />
              {FAMILY_LABEL[f]}
            </li>
          ))}
        </ul>
      </header>
      <div ref={ref} className="relative px-1 pt-1 pb-2" style={{ height: H + 12 }}>
        {body}
        {W > 0 && !pts.length && <p className="px-3 py-10 text-center text-[13px] text-muted">No timing data for this corridor.</p>}
      </div>
    </section>
  );
}
