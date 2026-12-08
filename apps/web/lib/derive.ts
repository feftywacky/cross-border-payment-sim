/* Pure derivations over API responses. Nothing here invents data: every figure is read from the response. */
import type { Catalog, ComparisonResponse, RouteResult } from "@sim/contracts";
import { chainSym } from "./format";

export type Family = "usdc" | "app" | "bank";

export const familyOf = (r: Pick<RouteResult, "type">): Family => (r.type === "usdc" ? "usdc" : r.type === "bank_wire" ? "bank" : "app");

export const FAMILY_LABEL: Record<Family, string> = { usdc: "Stablecoin", app: "Transfer app", bank: "Bank" };

export const received = (r: RouteResult) => (r.recipient_amount == null ? null : Number(r.recipient_amount));

export function names(catalog: Catalog | null | undefined) {
  const venues = new Map(catalog?.venues.map((v) => [v.id, v.name.replace(/ (Advanced|Pro|EU)$/, "")]) ?? []);
  const nets = new Map(catalog?.networks.map((n) => [n.id, n.name]) ?? []);
  const rails = new Map(catalog?.countries.flatMap((c) => c.rails.map((r) => [r.id, r.name] as const)) ?? []);
  return {
    venue: (id?: string | null) => (id ? (venues.get(id) ?? id) : "—"),
    net: (id?: string | null) => (id ? (nets.get(id) ?? id) : "—"),
    rail: (id?: string | null) => (id ? (rails.get(id) ?? id.replace(/_/g, " ")) : "—"),
  };
}
export type Names = ReturnType<typeof names>;

/** One row on the board. USDC routes that differ only by chain collapse into one option. */
export interface Option {
  key: string;
  family: Family;
  best: RouteResult;
  variants: RouteResult[];
  title: string;
  sub: string;
  live: boolean;
}

export function displayName(r: RouteResult, n: Names) {
  if (r.type === "usdc") return `${n.venue(r.source_venue)} → ${n.venue(r.destination_venue)}`;
  if (r.id === "conv:wise") return "Wise";
  if (r.id === "conv:bank_swift") return "Bank wire (estimate)";
  return r.label;
}

export function optionsOf(data: ComparisonResponse, n: Names): Option[] {
  const map = new Map<string, Option>();
  for (const r of data.routes) {
    if (!r.eligible || r.recipient_amount == null) continue;
    const key = r.type === "usdc" ? `${r.source_venue}|${r.funding_method}|${r.destination_venue}|${r.payout_method}` : r.id;
    const o = map.get(key);
    if (o) {
      o.variants.push(r);
      if ((received(r) ?? 0) > (received(o.best) ?? 0)) o.best = r;
      continue;
    }
    const fam = familyOf(r);
    map.set(key, {
      key,
      family: fam,
      best: r,
      variants: [r],
      title: displayName(r, n),
      sub: fam === "usdc" ? `${n.rail(r.funding_method)} → ${n.rail(r.payout_method)}` : FAMILY_LABEL[fam],
      live: r.input_quality !== "assumed",
    });
  }
  return [...map.values()];
}

export const chainsOf = (o: Option) => [...new Set(o.variants.map((v) => v.network).filter(Boolean))].map((c) => chainSym(c));

/** Best conventional (non-USDC) and the best of each family, for headline comparisons. */
export function bestBy(data: ComparisonResponse, pred: (r: RouteResult) => boolean) {
  return data.routes.filter((r) => r.eligible && r.recipient_amount != null && pred(r)).sort((a, b) => received(b)! - received(a)!)[0];
}
