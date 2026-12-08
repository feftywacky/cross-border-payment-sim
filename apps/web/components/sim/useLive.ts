"use client";

import type { ComparisonRequest, ComparisonResponse } from "@sim/contracts";
import { useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { bestBy } from "@/lib/derive";

export interface Point {
  t: number;
  usdc: number | null;
  conv: number | null;
  mid: number | null;
}

const MAX_POINTS = 180;

/** Identity of the inputs that change the answer (ignores server-filled fields like start_time). */
export const sigOf = (r: ComparisonRequest) =>
  JSON.stringify([r.source_country, r.destination_country, r.send_amount, r.funding_method, r.payout_method, r.objective]);

function pointOf(d: ComparisonResponse): Point {
  const usdc = bestBy(d, (r) => r.type === "usdc");
  const conv = bestBy(d, (r) => r.type !== "usdc");
  return {
    t: Date.now(),
    usdc: usdc ? Number(usdc.recipient_amount) : null,
    conv: conv ? Number(conv.recipient_amount) : null,
    mid: d.reference_fx ? Number(d.reference_fx.rate) : null,
  };
}

interface LiveState {
  data: ComparisonResponse | null;
  error: string | null;
  at: number | null;
  history: Point[];
  sig: string;
}

/**
 * Polls the comparison every `interval` ms (0 = paused; still fetches once when inputs change).
 * The next poll is scheduled only after the previous one lands, so slow upstreams never stack requests,
 * and polling idles while the tab is hidden.
 */
export function useLive(req: ComparisonRequest | null, enabled: boolean, interval: number) {
  const [s, setS] = useState<LiveState>({ data: null, error: null, at: null, history: [], sig: "" });
  const key = req ? sigOf(req) : "";

  useEffect(() => {
    if (!req || !enabled) return;
    let alive = true;
    let timer: ReturnType<typeof setTimeout>;
    let ctrl: AbortController | null = null;
    const tick = async () => {
      if (document.hidden) {
        timer = setTimeout(tick, 1000);
        return;
      }
      ctrl = new AbortController();
      try {
        const d = await api.compare(req, ctrl.signal);
        if (!alive) return;
        setS((p) => ({ data: d, error: null, at: Date.now(), sig: key, history: [...(p.sig === key ? p.history.slice(-(MAX_POINTS - 1)) : []), pointOf(d)] }));
      } catch (e) {
        if (!alive || (e as Error).name === "AbortError") return;
        const msg = e instanceof ApiError && e.status === 429 ? "Rate limited — slowing down" : (e as Error).message;
        setS((p) => ({ ...p, error: msg }));
      }
      if (alive && interval > 0) timer = setTimeout(tick, interval);
    };
    timer = setTimeout(tick, 250);
    return () => {
      alive = false;
      clearTimeout(timer);
      ctrl?.abort();
    };
    // `key` captures every input of `req` that matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, enabled, interval]);

  return { ...s, stale: s.sig !== key };
}
