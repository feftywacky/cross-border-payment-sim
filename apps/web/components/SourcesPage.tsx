"use client";

import type { Catalog, ComparisonResponse } from "@sim/contracts";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";
import { ago, flag } from "@/lib/format";
import { queryToRequest, requestToQuery } from "@/lib/query";
import { GROUP_LABEL, sourcesOf, type Group } from "@/lib/sources";
import { ErrorNote, Skeleton } from "./ui/kit";

const ORDER: Group[] = ["rates", "quotes", "books", "chains", "fees"];

const METHOD: [string, string][] = [
  ["Same starting point", "Every option starts from the same amount leaving your bank and ends at money in the recipient's bank account. Nothing is moved or ordered."],
  ["Stablecoin routes", "Buy USDC on an exchange in your country, send native USDC on a chain both exchanges support, sell it on an exchange in theirs. Trades walk the live order book for your exact amount, so size and slippage count."],
  ["Fees", "Deposit, trading, withdrawal, network and payout fees come from each venue's published fee page. Banks' and apps' fees are inside their quotes."],
  ["Total cost", "What you lose versus the live mid-market rate: amount sent × mid rate − amount received. Negative means better than mid."],
  ["Timing", "Optimistic: each bank rail uses the fast end of its documented range (Interac e-Transfer and Faster Payments in minutes, same-day ACH/SEPA while banks are open), with weekends and banking hours applied. Wise uses its own live delivery estimate."],
  ["Not covered", "Account tiers and limits, first-transfer verification holds, public holidays, and your own bank's outgoing fees. These are estimates, not quotes."],
];

export function SourcesPage() {
  const q = useSearchParams();
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [data, setData] = useState<ComparisonResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .catalog()
      .then(async (c) => {
        setCatalog(c);
        setData(await api.compare(queryToRequest(c, new URLSearchParams(q.toString()))));
      })
      .catch((e) => setError(e.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const sources = useMemo(() => (data ? sourcesOf(data, catalog) : []), [data, catalog]);
  const r = data?.request;

  return (
    <div className="mx-auto max-w-[860px] space-y-6 pt-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold tracking-tight">Sources &amp; method</h1>
          {r && (
            <p className="mt-0.5 text-[12.5px] text-muted">
              Everything behind {flag(r.source_country)} {r.source_currency} → {flag(r.destination_country)} {r.destination_currency} {Number(r.send_amount).toLocaleString()}, fetched{" "}
              {ago(data!.snapshot.created_at)}.
            </p>
          )}
        </div>
        <Link href={r ? `/?${requestToQuery(r)}` : "/"} className="rounded-lg border border-line-2 px-2.5 py-1 text-[12px] text-muted transition hover:bg-hover hover:text-text">
          ← Back to live
        </Link>
      </div>

      {error && <ErrorNote title="Couldn't load sources.">{error}</ErrorNote>}
      {!data && !error && <Skeleton className="h-[420px] w-full rounded-2xl" />}

      {data && (
        <section aria-labelledby="src-h" className="rounded-2xl border border-line bg-panel">
          <h2 id="src-h" className="sr-only">
            Data sources
          </h2>
          {ORDER.map((g) => {
            const rows = sources.filter((s) => s.group === g);
            if (!rows.length) return null;
            return (
              <div key={g} className="border-b border-line last:border-0">
                <h3 className="eyebrow flex items-center justify-between px-4 pt-3.5 pb-1.5">
                  {GROUP_LABEL[g]} <span className="num">{rows.length}</span>
                </h3>
                <ul>
                  {rows.map((s) => (
                    <li key={s.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-2">
                      <div className="min-w-0">
                        <div className="truncate text-[13px] font-medium">{s.name}</div>
                        <div className="text-[11.5px] text-faint">
                          {s.detail}
                          {s.observedAt && <span className="num"> · {ago(s.observedAt)}</span>}
                        </div>
                      </div>
                      {s.url && (
                        <a
                          href={s.url}
                          target="_blank"
                          rel="noreferrer noopener"
                          className="shrink-0 rounded-md border border-line px-2 py-0.5 text-[11.5px] text-muted transition hover:border-line-2 hover:text-text"
                        >
                          {s.linkLabel} ↗
                        </a>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </section>
      )}

      <section aria-labelledby="method-h" id="method" className="rounded-2xl border border-line bg-panel px-4 py-4">
        <h2 id="method-h" className="text-[13px] font-semibold">
          Method
        </h2>
        <dl className="mt-3 space-y-3">
          {METHOD.map(([t, d]) => (
            <div key={t} className="grid gap-1 sm:grid-cols-[150px_minmax(0,1fr)] sm:gap-4">
              <dt className="text-[12.5px] font-medium">{t}</dt>
              <dd className="text-[12.5px] leading-5 text-muted">{d}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
