/* Where every number on the page comes from: the source ids a live comparison actually used, mapped to the
   public endpoint (or document) behind each one. URL templates mirror services/api/app/adapters. */
import type { Catalog, ComparisonResponse } from "@sim/contracts";

export type Group = "rates" | "quotes" | "books" | "chains" | "fees";

export interface Source {
  id: string;
  group: Group;
  name: string;
  detail: string;
  url: string | null;
  linkLabel: string;
  observedAt: string | null;
}

export const GROUP_LABEL: Record<Group, string> = {
  rates: "Exchange rates",
  quotes: "Provider quotes",
  books: "Exchange order books",
  chains: "Blockchains",
  fees: "Published fees",
};

const VENUE = { kraken: "Kraken", coinbase: "Coinbase", bitstamp: "Bitstamp", binance: "Binance", okx: "OKX", bybit: "Bybit" } as Record<string, string>;

const BOOK_URL: Record<string, (s: string) => string> = {
  kraken: (s) => `https://api.kraken.com/0/public/Depth?pair=${s}&count=500`,
  coinbase: (s) => `https://api.exchange.coinbase.com/products/${s}/book?level=2`,
  bitstamp: (s) => `https://www.bitstamp.net/api/v2/order_book/${s}/`,
  binance: (s) => `https://api.binance.com/api/v3/depth?symbol=${s}&limit=500`,
  okx: (s) => `https://www.okx.com/api/v5/market/books?instId=${s}&sz=400`,
  bybit: (s) => `https://api.bybit.com/v5/market/orderbook?category=spot&symbol=${s}&limit=200`,
};

const ECB_URL = "https://data-api.ecb.europa.eu/service/data/EXR/D.CAD+GBP+JPY+USD.EUR.SP00.A?lastNObservations=1&format=jsondata";
const BOC_URL = "https://www.bankofcanada.ca/valet/observations/FXUSDCAD,FXEURCAD,FXGBPCAD,FXJPYCAD/json?recent=1";
const CIRCLE = "https://developers.circle.com/stablecoins/usdc-contract-addresses";

export function sourcesOf(data: ComparisonResponse, catalog: Catalog | null): Source[] {
  const req = data.request;
  const seenAt = new Map<string, string>();
  const ids = new Set<string>(data.reference_fx?.source_ids ?? []);
  for (const r of data.routes) {
    for (const id of r.source_ids) ids.add(id);
    for (const l of r.legs) for (const id of l.source_ids) if (l.observed_at && !seenAt.has(id)) seenAt.set(id, l.observed_at);
  }
  const tariffs = new Map(catalog?.tariffs.map((t) => [t.id, t]) ?? []);
  const nets = new Map(catalog?.networks.map((n) => [n.id, n.name]) ?? []);
  const cmpUrl = `https://api.wise.com/v4/comparisons/?sourceCurrency=${req.source_currency}&targetCurrency=${req.destination_currency}&sendAmount=${req.send_amount}`;
  const out: Source[] = [];
  let marketSeen = false;
  const chains: string[] = [];

  for (const id of [...ids].sort()) {
    const [kind, ...rest] = id.split(":");
    const key = rest.join(":");
    const at = seenAt.get(id) ?? null;
    if (kind === "mid") {
      out.push({ id, group: "rates", name: "Wise mid-market rate", detail: `${key.slice(0, 3)}→${key.slice(3)} · live, the reference every cost is measured against`, url: `https://wise.com/rates/live?source=${key.slice(0, 3)}&target=${key.slice(3)}`, linkLabel: "endpoint", observedAt: data.reference_fx?.observed_at ?? null });
    } else if (kind === "ecb") {
      out.push({ id, group: "rates", name: "ECB reference rates", detail: "Daily euro reference · fallback when the live rate is unavailable", url: ECB_URL, linkLabel: "endpoint", observedAt: at });
    } else if (kind === "wise") {
      out.push({ id, group: "quotes", name: "Wise quote", detail: "Live price and delivery estimate (POST /v3/quotes, no account needed)", url: "https://docs.wise.com/guides/product/send-money/quotes/unauthenticated-quote", linkLabel: "API docs", observedAt: at });
    } else if (kind === "market") {
      if (!marketSeen) {
        marketSeen = true;
        out.push({ id: "market", group: "quotes", name: "Banks & transfer apps", detail: "Quotes Wise collects from banks and other providers; each row in the board shows its own age", url: cmpUrl, linkLabel: "endpoint", observedAt: null });
      }
    } else if (kind === "book") {
      const [venue, sym] = key.split(":");
      out.push({ id, group: "books", name: `${VENUE[venue] ?? venue} ${sym}`, detail: "Public order book walked level by level for the exact amount", url: BOOK_URL[venue]?.(sym) ?? null, linkLabel: "endpoint", observedAt: at });
    } else if (kind === "network") {
      chains.push(nets.get(key) ?? key);
    } else if (kind === "tariff") {
      const t = tariffs.get(key);
      if (!t?.source_url) continue;
      out.push({ id, group: "fees", name: `${t.provider} · ${t.description}`, detail: t.basis === "user_assumption" ? "Estimate" : "Published fee schedule", url: t.source_url, linkLabel: "fee page", observedAt: null });
    }
  }
  if (chains.length)
    out.push({ id: "chains", group: "chains", name: `${chains.length} native-USDC networks`, detail: `${chains.join(", ")} · live fee conditions via public RPCs`, url: CIRCLE, linkLabel: "USDC contracts", observedAt: null });
  const cc = data.reference_fx?.cross_check as { source?: string } | null | undefined;
  if (cc?.source?.startsWith("Bank of Canada")) out.push({ id: "boc", group: "rates", name: "Bank of Canada Valet", detail: "Daily cross-check of the reference rate", url: BOC_URL, linkLabel: "endpoint", observedAt: null });
  if (cc?.source?.startsWith("ECB") && !out.some((s) => s.id.startsWith("ecb"))) out.push({ id: "ecb", group: "rates", name: "ECB reference rates", detail: "Daily cross-check of the live mid-market rate", url: ECB_URL, linkLabel: "endpoint", observedAt: null });

  // Fee pages repeat per route; keep one row per URL.
  const seenUrl = new Set<string>();
  return out.filter((s) => s.group !== "fees" || (s.url && !seenUrl.has(s.url) && seenUrl.add(s.url)));
}
