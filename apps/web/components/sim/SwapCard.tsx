"use client";

import type { Catalog, ComparisonRequest, ComparisonResponse } from "@sim/contracts";
import { useEffect, useRef, useState } from "react";
import { dpOf, flag, num } from "@/lib/format";
import { cn, Tick } from "../ui/kit";

type Ccy = Catalog["currencies"][number];
type Country = Catalog["countries"][number];

export function amountProblem(v: string, ccy: Ccy | undefined): string | null {
  if (v.trim() === "") return "Enter an amount";
  const n = Number(v);
  if (!Number.isFinite(n)) return "Not a number";
  if (!ccy) return null;
  if (n < Number(ccy.amount_min)) return `Min ${num(ccy.amount_min, 0)} ${ccy.code}`;
  if (n > Number(ccy.amount_max)) return `Max ${num(ccy.amount_max, 0)} ${ccy.code}`;
  return null;
}

const presets = (ccy: Ccy | undefined) => (ccy?.code === "JPY" ? ["30000", "300000", "3000000"] : ["500", "2500", "25000"]);

function CountrySelect({ catalog, value, onChange, exclude, label }: { catalog: Catalog; value: string; onChange: (c: string) => void; exclude?: string; label: string }) {
  const c = catalog.countries.find((x) => x.code === value);
  return (
    <label className="relative inline-flex h-10 shrink-0 cursor-pointer items-center gap-2 rounded-full border border-line-2 bg-panel pr-8 pl-2 text-sm font-medium transition hover:border-faint">
      <span aria-hidden className="text-lg leading-none">{flag(value)}</span>
      <span className="num">{c?.currency}</span>
      <svg aria-hidden viewBox="0 0 12 12" className="pointer-events-none absolute right-3 h-3 w-3 text-faint" fill="none" stroke="currentColor" strokeWidth="1.5">
        <path d="M3 4.5l3 3 3-3" />
      </svg>
      <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} className="absolute inset-0 cursor-pointer opacity-0">
        {catalog.countries
          .filter((x) => x.code !== exclude)
          .map((x) => (
            <option key={x.code} value={x.code}>
              {flag(x.code)} {x.name} · {x.currency}
            </option>
          ))}
      </select>
    </label>
  );
}

function RailSelect({ label, country, value, onChange }: { label: string; country: Country; value: string; onChange: (v: string) => void }) {
  return (
    <label className="flex items-center justify-between gap-3 text-[12px]">
      <span className="text-muted">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-7 max-w-[60%] rounded-md border border-line-2 bg-panel-2 px-1.5 text-[12px] text-text outline-none focus:border-usdc"
      >
        <option value="any_bank">Any</option>
        {country.rails.map((r) => (
          <option key={r.id} value={r.id}>
            {r.name}
            {r.schedule === "24/7" ? " · 24/7" : ""}
          </option>
        ))}
      </select>
    </label>
  );
}

export function SwapCard({
  catalog,
  value,
  onChange,
  data,
  stale,
}: {
  catalog: Catalog;
  value: ComparisonRequest;
  onChange: (r: ComparisonRequest) => void;
  data: ComparisonResponse | null;
  stale: boolean;
}) {
  const src = catalog.countries.find((c) => c.code === value.source_country)!;
  const dst = catalog.countries.find((c) => c.code === value.destination_country)!;
  const ccy = catalog.currencies.find((c) => c.code === src.currency);
  const [amount, setAmount] = useState(value.send_amount);
  const [seenAmount, setSeenAmount] = useState(value.send_amount);
  if (seenAmount !== value.send_amount) {
    setSeenAmount(value.send_amount);
    setAmount(value.send_amount);
  }
  const problem = amountProblem(amount, ccy);
  const best = data?.routes.find((r) => r.id === data.most_received_route_id);
  const mid = data?.reference_fx;

  const setCountry = (side: "src" | "dst", code: string) => {
    const c = catalog.countries.find((x) => x.code === code)!;
    if (side === "src") {
      const other = code === dst.code ? catalog.countries.find((x) => x.code !== code)! : dst;
      onChange({
        ...value,
        source_country: code,
        source_currency: c.currency,
        destination_country: other.code,
        destination_currency: other.currency,
        funding_method: "any_bank",
        payout_method: other.code === dst.code ? value.payout_method : "any_bank",
        send_amount: c.currency === src.currency ? value.send_amount : (catalog.currencies.find((x) => x.code === c.currency)?.amount_default ?? value.send_amount),
      });
    } else {
      onChange({ ...value, destination_country: code, destination_currency: c.currency, payout_method: "any_bank" });
    }
  };

  const flip = () =>
    onChange({
      ...value,
      source_country: dst.code,
      source_currency: dst.currency,
      destination_country: src.code,
      destination_currency: src.currency,
      funding_method: "any_bank",
      payout_method: "any_bank",
      send_amount: dst.currency === src.currency ? value.send_amount : (catalog.currencies.find((x) => x.code === dst.currency)?.amount_default ?? value.send_amount),
    });

  const commitT = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef(value);
  useEffect(() => {
    latest.current = value;
  }, [value]);
  const onAmount = (v: string) => {
    const clean = v.replace(/[^\d.]/g, "");
    setAmount(clean);
    if (commitT.current) clearTimeout(commitT.current);
    if (!amountProblem(clean, ccy)) commitT.current = setTimeout(() => onChange({ ...latest.current, send_amount: clean }), 250);
  };

  const recv = best?.recipient_amount != null ? Number(best.recipient_amount) : null;

  return (
    <section aria-label="Transfer" className="rounded-2xl border border-line bg-panel p-2">
      <div className={cn("rounded-xl border bg-panel-2 px-3.5 py-3 transition", problem ? "border-down/50" : "border-transparent focus-within:border-line-2")}>
        <label htmlFor="amount" className="eyebrow">
          You send
        </label>
        <div className="mt-1 flex items-center gap-3">
          <input
            id="amount"
            inputMode="decimal"
            autoComplete="off"
            aria-invalid={!!problem}
            className="num min-w-0 flex-1 bg-transparent text-[30px] leading-10 font-medium tracking-tight outline-none placeholder:text-faint"
            value={amount}
            onChange={(e) => onAmount(e.target.value)}
            placeholder="0"
          />
          <CountrySelect label="From" catalog={catalog} value={src.code} onChange={(c) => setCountry("src", c)} />
        </div>
        <div className="mt-1.5 flex items-center gap-1">
          {presets(ccy).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => onAmount(p)}
              className={cn("num rounded-md px-1.5 py-0.5 text-[11px] transition", amount === p ? "bg-hover text-text" : "text-faint hover:bg-hover hover:text-text")}
            >
              {Number(p).toLocaleString()}
            </button>
          ))}
          {problem && (
            <span role="alert" className="ml-auto text-[11.5px] text-down">
              {problem}
            </span>
          )}
        </div>
      </div>

      <div className="relative z-10 -my-3 flex justify-center">
        <button
          type="button"
          onClick={flip}
          aria-label="Swap direction"
          className="group flex h-9 w-9 items-center justify-center rounded-xl border-4 border-panel bg-hover text-muted transition hover:text-text"
        >
          <svg aria-hidden viewBox="0 0 16 16" className="h-4 w-4 transition group-hover:rotate-180" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
            <path d="M5 2.5v11M2.5 11 5 13.5 7.5 11M11 13.5v-11M8.5 5 11 2.5 13.5 5" />
          </svg>
        </button>
      </div>

      <div className="rounded-xl bg-panel-2 px-3.5 py-3">
        <span className="eyebrow">They receive · best</span>
        <div className="mt-1 flex items-center gap-3">
          <output aria-live="polite" aria-label="Best recipient amount" className={cn("num min-w-0 flex-1 truncate text-[30px] leading-10 font-medium tracking-tight", stale && "text-faint")}>
            <Tick value={recv}>{recv != null ? num(recv, dpOf(dst.currency)) : "—"}</Tick>
          </output>
          <CountrySelect label="To" catalog={catalog} value={dst.code} exclude={src.code} onChange={(c) => setCountry("dst", c)} />
        </div>
        <div className="mt-1.5 flex min-h-5 items-center gap-1.5 text-[11.5px] text-muted">
          {mid ? (
            <>
              <span className="num">
                1 {src.currency} = <Tick value={Number(mid.rate)}>{Number(mid.rate).toFixed(5)}</Tick> {dst.currency}
              </span>
              <span className="text-faint">mid-market</span>
            </>
          ) : (
            <span className="text-faint">—</span>
          )}
        </div>
      </div>

      <details className="group px-2 pt-2.5 pb-1">
        <summary className="flex items-center gap-1.5 text-[12px] text-muted hover:text-text">
          <svg aria-hidden viewBox="0 0 16 16" className="h-3 w-3 transition group-open:rotate-90" fill="none" stroke="currentColor" strokeWidth="1.8">
            <path d="M6 4l4 4-4 4" />
          </svg>
          Payment methods
          {(value.funding_method !== "any_bank" || value.payout_method !== "any_bank") && <span className="h-1.5 w-1.5 rounded-full bg-usdc" aria-label="filtered" />}
        </summary>
        <div className="mt-2 space-y-1.5 pb-1">
          <RailSelect label="Pay in" country={src} value={value.funding_method ?? "any_bank"} onChange={(funding_method) => onChange({ ...value, funding_method })} />
          <RailSelect label="Pay out" country={dst} value={value.payout_method ?? "any_bank"} onChange={(payout_method) => onChange({ ...value, payout_method })} />
        </div>
      </details>
    </section>
  );
}
