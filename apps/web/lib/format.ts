const DP: Record<string, number> = { JPY: 0, USDC: 2 };
export const dpOf = (unit: string) => DP[unit] ?? 2;

/** Plain number with fixed decimals and grouping, no unit. */
export function num(v: string | number | null | undefined, dp = 2, sign = false) {
  if (v == null || v === "") return "—";
  const n = Number(v);
  return new Intl.NumberFormat(undefined, {
    minimumFractionDigits: dp,
    maximumFractionDigits: dp,
    signDisplay: sign ? "exceptZero" : "auto",
  }).format(Math.abs(n) < 0.5 * 10 ** -dp ? 0 : n); // no "-0.00"
}

export function money(amount: string | number | null | undefined, unit: string, sign = false) {
  if (amount == null) return "—";
  return `${num(amount, dpOf(unit), sign)} ${unit}`;
}

/** Short duration: 45m, 1h10, 24h, 2.1d. */
export function dur(m: number | null | undefined): string {
  if (m == null) return "—";
  if (m < 1) return "<1m";
  if (m < 60) return `${m}m`;
  if (m < 60 * 48) {
    const h = Math.floor(m / 60);
    const mm = m % 60;
    return mm ? `${h}h${String(mm).padStart(2, "0")}` : `${h}h`;
  }
  return `${(m / 1440).toFixed(1)}d`;
}

export function ago(iso: string | null | undefined) {
  if (!iso) return "—";
  const s = Math.round((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.round(s / 60)}m ago`;
  if (s < 86400) return `${Math.round(s / 3600)}h ago`;
  return `${Math.round(s / 86400)}d ago`;
}

/** Regional-indicator flag emoji for an ISO country code ("DE" → 🇩🇪). */
export function flag(code: string | null | undefined) {
  if (!code || code.length !== 2) return "";
  return String.fromCodePoint(...[...code.toUpperCase()].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));
}

export const CHAIN_SYMBOL: Record<string, string> = {
  ethereum: "ETH", base: "BASE", arbitrum: "ARB", optimism: "OP", polygon: "POL", avalanche: "AVAX", linea: "LINEA",
  solana: "SOL", stellar: "XLM", algorand: "ALGO", sui: "SUI", aptos: "APT", noble: "NOBLE",
};
export const chainSym = (id: string | null | undefined) => (id ? (CHAIN_SYMBOL[id] ?? id.slice(0, 4).toUpperCase()) : "—");

/** Two-letter monogram for a provider name: "Royal Bank of Canada" → "RB", "Wise" → "WI". */
export function monogram(name: string) {
  const words = name.replace(/[^A-Za-z ]/g, " ").split(/\s+/).filter((w) => w && !/^(of|the|and)$/i.test(w));
  if (words.length >= 2) return (words[0][0] + words[1][0]).toUpperCase();
  return (words[0] ?? name).slice(0, 2).toUpperCase();
}
