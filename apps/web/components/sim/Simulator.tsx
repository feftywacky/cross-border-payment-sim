"use client";

import type { Catalog, ComparisonRequest } from "@sim/contracts";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";
import { names as namesOf, optionsOf, type Option } from "@/lib/derive";
import { flag } from "@/lib/format";
import { queryToRequest, requestToQuery, type Sort } from "@/lib/query";
import { Dot, Drawer, ErrorNote, Seg, Skeleton, Spinner } from "../ui/kit";
import { Board } from "./Board";
import { Detail } from "./Detail";
import { Hero } from "./Hero";
import { SpeedValue } from "./SpeedValue";
import { amountProblem, SwapCard } from "./SwapCard";
import { useLive } from "./useLive";

type Rate = "1000" | "2000" | "3000" | "0";

function readRate(): Rate {
  try {
    const v = localStorage.getItem("strait.rate");
    if (v === "1000" || v === "2000" || v === "3000" || v === "0") return v;
  } catch {
    /* storage unavailable */
  }
  return "2000";
}

/** "Updated 1.2s ago", re-rendered on its own clock so the page doesn't. */
function Since({ at }: { at: number | null }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, []);
  if (at == null) return <span className="text-faint">connecting…</span>;
  const s = Math.max(0, (now - at) / 1000);
  return <span className="num text-faint">{s < 10 ? s.toFixed(1) : Math.round(s)}s ago</span>;
}

export function Simulator() {
  const q = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [req, setReq] = useState<ComparisonRequest | null>(null);
  const [bootError, setBootError] = useState<string | null>(null);
  const [rate, setRate] = useState<Rate>("2000");
  const [open, setOpen] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    queueMicrotask(() => setRate(readRate()));
    api
      .catalog()
      .then((c) => {
        setCatalog(c);
        setReq(queryToRequest(c, new URLSearchParams(q.toString())));
      })
      .catch((e) => setBootError(`Could not reach the API: ${e.message}`));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const valid = !!req && !!catalog && !amountProblem(req.send_amount, catalog.currencies.find((c) => c.code === req.source_currency));
  const live = useLive(req, valid, Number(rate));
  const names = useMemo(() => namesOf(catalog), [catalog]);
  const options = useMemo(() => (live.data ? optionsOf(live.data, names) : []), [live.data, names]);

  // Keep the URL shareable without re-rendering on every poll.
  const query = req ? requestToQuery(req).toString() : null;
  useEffect(() => {
    if (query) router.replace(`${pathname}?${query}`, { scroll: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  const changeRate = (r: Rate) => {
    setRate(r);
    try {
      localStorage.setItem("strait.rate", r);
    } catch {
      /* storage unavailable */
    }
  };

  if (!catalog || !req) {
    return <div className="pt-10">{bootError ? <ErrorNote title={bootError}>Start the API, then reload.</ErrorNote> : <Spinner label="Loading" />}</div>;
  }

  const src = catalog.countries.find((c) => c.code === req.source_country);
  const dst = catalog.countries.find((c) => c.code === req.destination_country);
  const openOpt: Option | undefined = options.find((o) => o.key === open);
  const paused = rate === "0";

  return (
    <>
      <div className="mt-5 mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="flex items-center gap-2 text-lg font-semibold tracking-tight">
          <span aria-hidden>{flag(src?.code)}</span>
          {src?.name}
          <span aria-hidden className="text-faint">→</span>
          <span aria-hidden>{flag(dst?.code)}</span>
          {dst?.name}
        </h1>
        <div className="flex flex-wrap items-center gap-3 text-[12px]">
          <span className="flex items-center gap-1.5" aria-live="off">
            <Dot tone={live.error ? "error" : paused ? "off" : "live"} pulse={!paused && !live.error} />
            <span className="font-medium">{live.error ? "Reconnecting" : paused ? "Paused" : "Live"}</span>
            <Since at={live.at} />
          </span>
          <Seg
            label="Refresh every"
            size="sm"
            value={rate}
            onChange={changeRate}
            options={[
              { value: "1000", label: "1s" },
              { value: "2000", label: "2s" },
              { value: "3000", label: "3s" },
              { value: "0", label: "❚❚", hint: "Pause" },
            ]}
          />
          <Link
            href={`/sources?${query ?? ""}`}
            className="rounded-lg border border-line-2 px-2.5 py-1 text-[12px] text-muted transition hover:bg-hover hover:text-text"
          >
            Sources
          </Link>
          <button
            type="button"
            onClick={() => navigator.clipboard?.writeText(window.location.href).then(() => (setCopied(true), setTimeout(() => setCopied(false), 1400)))}
            className="rounded-lg border border-line-2 px-2.5 py-1 text-[12px] text-muted transition hover:bg-hover hover:text-text"
          >
            {copied ? "Copied" : "Copy link"}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-3 lg:grid-cols-[360px_minmax(0,1fr)]">
        <aside className="lg:sticky lg:top-[60px]">
          <SwapCard catalog={catalog} value={req} onChange={setReq} data={live.data} stale={live.stale} />
        </aside>

        <div className="min-w-0 space-y-3">
          {live.error && !live.data && <ErrorNote title="Couldn't load prices.">{live.error}</ErrorNote>}
          {!live.data ? (
            !live.error && (
              <div className="space-y-3" aria-busy aria-label="Loading">
                <Skeleton className="h-[190px] w-full rounded-2xl" />
                <Skeleton className="h-[420px] w-full rounded-2xl" />
              </div>
            )
          ) : (
            <>
              <Hero data={live.data} options={options} names={names} history={live.history} stale={live.stale} onOpen={(o) => setOpen(o.key)} />
              <SpeedValue options={options} ccy={live.data.request.destination_currency} onOpen={(o) => setOpen(o.key)} stale={live.stale} />
              <Board
                data={live.data}
                options={options}
                sort={(req.objective as Sort) ?? "MOST_RECEIVED"}
                onSort={(objective) => setReq({ ...req, objective })}
                onOpen={(o) => setOpen(o.key)}
                stale={live.stale}
              />
            </>
          )}
        </div>
      </div>

      <Drawer open={!!openOpt} onClose={() => setOpen(null)} label="Details">
        {openOpt && live.data && <Detail o={openOpt} data={live.data} names={names} />}
      </Drawer>
    </>
  );
}
