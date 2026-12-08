"use client";

import type { ComparisonResponse } from "@sim/contracts";
import { useState } from "react";
import { chainsOf, type Family, type Option } from "@/lib/derive";
import { dpOf, dur, monogram, num } from "@/lib/format";
import type { Sort } from "@/lib/query";
import { Avatar, cn, Seg, Tag, Tick } from "../ui/kit";

type Filter = "all" | Family;
const LIMIT = 10;
const USDC_IN_ALL = 3; // in "All", show the best few stablecoin routes so apps and banks stay visible

export function Board({
  data,
  options,
  sort,
  onSort,
  onOpen,
  stale,
}: {
  data: ComparisonResponse;
  options: Option[];
  sort: Sort;
  onSort: (s: Sort) => void;
  onOpen: (o: Option) => void;
  stale: boolean;
}) {
  const [filter, setFilter] = useState<Filter>("all");
  const [all, setAll] = useState(false);
  const ccy = data.request.destination_currency;
  const dp = dpOf(ccy);
  const amt = (o: Option) => Number(o.best.recipient_amount);
  const top = Math.max(...options.map(amt));

  const counts = { usdc: 0, app: 0, bank: 0 } as Record<Family, number>;
  for (const o of options) counts[o.family]++;
  const sorted = options
    .filter((o) => filter === "all" || o.family === filter)
    .sort((a, b) => (sort === "FASTEST" ? (a.best.duration.typical ?? 1e12) - (b.best.duration.typical ?? 1e12) : amt(b) - amt(a)));
  let seen = 0;
  const rows = filter === "all" ? sorted.filter((o) => o.family !== "usdc" || ++seen <= USDC_IN_ALL) : sorted;
  const hiddenUsdc = filter === "all" ? counts.usdc - Math.min(counts.usdc, USDC_IN_ALL) : 0;
  const shown = all ? rows : rows.slice(0, LIMIT);

  return (
    <section aria-labelledby="board-h" className={cn("rounded-2xl border border-line bg-panel transition-opacity", stale && "opacity-60")}>
      <header className="flex flex-wrap items-center justify-between gap-2 px-4 pt-3.5 pb-3">
        <h2 id="board-h" className="text-[13px] font-semibold">
          All options <span className="num font-normal text-faint">{options.length}</span>
        </h2>
        <div className="flex flex-wrap items-center gap-2">
          <Seg
            label="Show"
            size="sm"
            value={filter}
            onChange={setFilter}
            options={[
              { value: "all", label: "All" },
              { value: "usdc", label: `Stablecoin ${counts.usdc}` },
              { value: "app", label: `Apps ${counts.app}` },
              { value: "bank", label: `Banks ${counts.bank}` },
            ]}
          />
          <Seg
            label="Sort by"
            size="sm"
            value={sort}
            onChange={onSort}
            options={[
              { value: "MOST_RECEIVED", label: "Most received" },
              { value: "FASTEST", label: "Fastest" },
            ]}
          />
        </div>
      </header>

      <div className="grid grid-cols-[minmax(0,1fr)_auto_64px] items-center gap-x-4 border-b border-line px-4 pb-2 sm:grid-cols-[minmax(0,1fr)_auto_64px_64px_64px]">
        <span className="eyebrow">Option</span>
        <span className="eyebrow text-right">They get</span>
        <span className="eyebrow text-right">vs best</span>
        <span className="eyebrow hidden text-right sm:block">Cost</span>
        <span className="eyebrow hidden text-right sm:block">Time</span>
      </div>
      <ol>
        {shown.map((o) => {
          const v = amt(o);
          const d = v - top;
          const chains = o.family === "usdc" ? chainsOf(o) : [];
          return (
            <li key={o.key}>
              <button
                type="button"
                onClick={() => onOpen(o)}
                className="grid w-full grid-cols-[minmax(0,1fr)_auto_64px] items-center gap-x-4 border-b border-line px-4 py-2.5 text-left transition last:border-0 hover:bg-hover sm:grid-cols-[minmax(0,1fr)_auto_64px_64px_64px]"
              >
                <span className="flex min-w-0 items-center gap-3">
                  <Avatar family={o.family} text={o.family === "usdc" ? "$" : monogram(o.title)} />
                  <span className="min-w-0">
                    <span className="flex items-center gap-1.5">
                      <span className="truncate text-[13px] font-medium">{o.title}</span>
                      {!o.live && <Tag tone="warn" title="Modelled from published fees, not a live quote">est.</Tag>}
                    </span>
                    <span className="flex min-w-0 items-center gap-1 text-[11.5px] text-faint">
                      <span className="truncate">{o.sub}</span>
                      {chains.slice(0, 3).map((c) => (
                        <span key={c} className="num shrink-0 rounded bg-usdc-soft px-1 text-[9.5px] leading-[14px] text-usdc-ink">
                          {c}
                        </span>
                      ))}
                      {chains.length > 3 && <span className="num shrink-0 text-[10px]">+{chains.length - 3}</span>}
                    </span>
                  </span>
                </span>
                <span className="num text-right text-[13.5px] font-medium">
                  <Tick value={v}>{num(v, dp)}</Tick>
                </span>
                <span className={cn("num text-right text-[12px]", d === 0 ? "text-up" : "text-down")}>{d === 0 ? "best" : `−${num(Math.abs(d), dp)}`}</span>
                <span className="num hidden text-right text-[12px] text-muted sm:block">{num(o.best.all_in_cost_pct, 2)}%</span>
                <span className="num hidden text-right text-[12px] text-muted sm:block">{o.best.duration.known ? dur(o.best.duration.typical) : "—"}</span>
              </button>
            </li>
          );
        })}
        {!shown.length && <li className="px-4 py-8 text-center text-[13px] text-muted">Nothing in this group for this corridor.</li>}
      </ol>
      {(rows.length > LIMIT || hiddenUsdc > 0) && (
        <div className="flex gap-4 border-t border-line px-4 py-2 text-xs text-muted">
          {rows.length > LIMIT && (
            <button type="button" onClick={() => setAll((x) => !x)} className="hover:text-text">
              {all ? "Show fewer" : `Show all ${rows.length}`}
            </button>
          )}
          {hiddenUsdc > 0 && (
            <button type="button" onClick={() => setFilter("usdc")} className="hover:text-text">
              +{hiddenUsdc} more stablecoin routes →
            </button>
          )}
        </div>
      )}
    </section>
  );
}
