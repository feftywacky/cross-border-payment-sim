"use client";

import type { ComparisonResponse, LegResult } from "@sim/contracts";
import { FAMILY_LABEL, type Names, type Option } from "@/lib/derive";
import { ago, chainSym, dpOf, dur, money, num } from "@/lib/format";
import { FamilyMark, Tag } from "../ui/kit";

const KIND: Record<string, string> = {
  funding: "Pay in",
  trade: "Trade",
  withdrawal: "Withdraw",
  network: "On-chain",
  deposit: "Deposit",
  hold: "Hold",
  conversion: "Convert",
  payout: "Pay out",
};

function Leg({ l }: { l: LegResult }) {
  const fee = Number(l.fee);
  return (
    <li className="grid grid-cols-[64px_minmax(0,1fr)_auto] items-baseline gap-3 border-b border-line py-2.5 last:border-0">
      <span className="eyebrow">{KIND[l.kind] ?? l.kind}</span>
      <span className="min-w-0">
        <span className="block truncate text-[13px]" title={l.label}>
          {l.label}
        </span>
        <span className="num text-[11.5px] text-faint">
          {money(l.amount_out, l.unit_out)}
          {fee !== 0 && <span className="text-down"> · fee {money(l.fee, l.fee_unit)}</span>}
        </span>
      </span>
      <span className="num text-[12px] text-muted">
        {!l.duration.known ? "?" : l.schedule?.startsWith("business_days") ? `${l.duration.typical} bus. day${l.duration.typical === 1 ? "" : "s"}` : dur(l.duration.typical)}
      </span>
    </li>
  );
}

export function Detail({ o, data, names }: { o: Option; data: ComparisonResponse; names: Names }) {
  const r = o.best;
  const ccy = r.recipient_currency;
  const src = data.request.source_currency;
  const quoteAt = r.legs.find((l) => l.kind === "conversion" && l.observed_at)?.observed_at;
  const isMarket = r.source_ids.some((id) => id.startsWith("market:"));
  const variants = [...o.variants].sort((a, b) => Number(b.recipient_amount) - Number(a.recipient_amount));

  return (
    <div className="space-y-5 px-5 py-5">
      <header>
        <div className="eyebrow flex items-center gap-1.5">
          <FamilyMark family={o.family} /> {FAMILY_LABEL[o.family]}
          {!o.live && <Tag tone="warn">estimate</Tag>}
        </div>
        <h2 className="mt-1.5 text-[17px] font-semibold">{o.title}</h2>
        <div className="num mt-3 text-[30px] leading-9 font-semibold tracking-tight">
          {num(r.recipient_amount, dpOf(ccy))} <span className="text-base font-medium text-muted">{ccy}</span>
        </div>
        <dl className="mt-3 grid grid-cols-3 gap-3 text-[12.5px]">
          <div>
            <dt className="eyebrow">Total cost</dt>
            <dd className="num mt-0.5">
              {num(r.all_in_cost_pct, 2)}% <span className="text-faint">· {money(r.total_cost_source, src)}</span>
            </dd>
          </div>
          <div>
            <dt className="eyebrow">Rate</dt>
            <dd className="num mt-0.5">{Number(r.effective_rate ?? 0).toFixed(5)}</dd>
          </div>
          <div>
            <dt className="eyebrow">Time</dt>
            <dd className="num mt-0.5">{r.duration.known ? `${dur(r.duration.min)}–${dur(r.duration.max)}` : "—"}</dd>
          </div>
        </dl>
        {isMarket && quoteAt && <p className="mt-3 text-[11.5px] text-faint">Quote collected {ago(quoteAt)} via Wise&apos;s public comparison feed.</p>}
      </header>

      <section>
        <h3 className="eyebrow mb-1">Steps</h3>
        <ol>
          {r.legs.map((l) => (
            <Leg key={l.index} l={l} />
          ))}
        </ol>
      </section>

      {variants.length > 1 && (
        <section>
          <h3 className="eyebrow mb-1">By chain</h3>
          <ul>
            {variants.map((v) => (
              <li key={v.id} className="flex items-center justify-between border-b border-line py-2 text-[12.5px] last:border-0">
                <span className="flex items-center gap-2">
                  <span className="num w-12 rounded bg-usdc-soft px-1 text-center text-[10px] text-usdc-ink">{chainSym(v.network)}</span>
                  {names.net(v.network)}
                </span>
                <span className="num">
                  {num(v.recipient_amount, dpOf(ccy))} <span className="text-faint">· {v.duration.known ? dur(v.duration.typical) : "—"}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {!!r.risks.length && (
        <section>
          <h3 className="eyebrow mb-1">Watch out</h3>
          <ul className="space-y-1 text-[12.5px] text-muted">
            {r.risks.map((x) => (
              <li key={x}>· {x}</li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
