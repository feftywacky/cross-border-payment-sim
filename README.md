# Strait — live cross-border rates (CSI4900)

Answers one question, live: **if I send this much abroad right now, which option lands the most money — a native-USDC
route through crypto exchanges, Wise, a transfer app, or a bank?**

Prices refresh every 1, 2 or 3 seconds (or pause) from live public order books, Wise's live quote and mid-market
rate, and real bank / transfer-app quotes from Wise's public comparison feed. It never moves money, places orders,
or creates accounts. Every figure is an **estimate, not a payment quote**.

## What's covered

| | |
|---|---|
| Fiat / countries | CAD (CA), USD (US), EUR (DE, FR, NL, ES), GBP (GB), JPY (JP) |
| Exchanges (live public books, dynamic symbol discovery) | **Kraken Pro, Coinbase Advanced, Bitstamp, Binance, OKX, Bybit EU** — incl. inverse books (Binance `EUR/USDC`) and Coinbase's 1:1 USD↔USDC conversion |
| Native-USDC networks | **Ethereum, Base, Arbitrum One, OP Mainnet, Polygon PoS, Avalanche C-Chain, Linea, Solana, Stellar, Algorand, Sui, Aptos, Noble** |
| Explicitly excluded networks | TRON (native USDC discontinued), BNB Smart Chain (bridged, not native) |
| Conventional comparators (live, no credentials) | **Wise** live quote (`/v3/quotes`); **banks and transfer apps** — e.g. RBC, TD, BMO, Chase, Wells Fargo, Barclays, HSBC, BNP, Deutsche Bank, Remitly, Western Union, PayPal, OFX, Xoom, Instarem, MoneyGram — from Wise's public comparison feed (`/v4/comparisons`; quotes older than 7 days are dropped). The assumed SWIFT-wire model is used only when no live bank quote exists. |
| Reference FX | Wise live mid-market rate (primary, seconds old); ECB euro reference rates and Bank of Canada Valet as fallback / cross-check |
| Chain conditions | EVM `eth_feeHistory`, Solana prioritization fees, Stellar Horizon fee stats; gas-token prices from Kraken |

The router searches every **sender venue × recipient venue × shared native network × funding/payout rail**
(e.g. *Kraken (Interac) → USDC on Solana → Bybit EU (SEPA)*), about 140 priced routes for CAD→EUR. Each route has
machine-readable exclusion reasons when it doesn't apply. Routes report end-to-end time split into bank rails
(pay-in, holds, payout) and conversion (trade, withdrawal, on-chain, exchange credit); *Fastest* and *Within deadline*
can rank on either basis (`time_basis`: `END_TO_END` or `CONVERSION`). No USDC/JPY book exists at any catalogued venue, so JPY
corridors show conventional routes and explain why the USDC legs are missing.

## Run locally

```bash
# API (Python 3.12+)
cd services/api
python3 -m venv .venv && .venv/bin/pip install -r requirements-dev.txt
.venv/bin/uvicorn app.main:app --port 8000          # DATA_MODE=fixture for offline recorded data
```

```bash
# Web (Node 20.9+), from repo root
npm install
npm run dev:web                                       # http://localhost:3000 (proxies /api/v1 to :8000)
```

```bash
# Or everything incl. PostgreSQL
docker compose -f infra/docker-compose.yml up --build
```

## Tests and checks

```bash
cd services/api && .venv/bin/python -m pytest -q     # unit + fixture-backed API tests (no network)
npm run contracts:check                              # generated TS types match the FastAPI OpenAPI
npm run typecheck && (cd apps/web && npx eslint .)
cd apps/web && npx playwright test                   # end-to-end happy path on fixed data
```

## Repository

```
apps/web            Next.js (App Router) + Tailwind. Live page: send/receive card, best-option hero ("vs Wise / vs your bank",
                    stablecoin-edge sparkline), speed-vs-value scatter, ranked board, details drawer. /sources: every
                    endpoint behind the current corridor (links open the real URL) + a short method section
services/api        FastAPI, Pydantic, httpx, SQLAlchemy; Decimal pricing engine
  app/adapters      ecb/boc (fx.py), exchanges.py, network.py, wise.py, http.py (cache, breaker, record/replay)
  app/catalog       versioned tariffs, rails, venues, networks, capabilities (seed.py)
  app/pricing       order-book traversal, calendar-aware timing
  app/routing       route graph + leg pricing (engine.py), objectives/Pareto (rank.py)
  app/sensitivity   amount sweeps, crossovers, stress heatmap
  app/provenance    snapshot builder (parallel fetch, content-addressed IDs)
  app/service.py    comparison orchestration; app/export.py CSV/JSON export
  fixtures/http     recorded real upstream payloads (python -m scripts.record_fixtures)
packages/contracts  TypeScript types generated from OpenAPI (npm run contracts)
infra               Docker Compose
docs                architecture, sources & credentials, tariff review
```

## Docs

- [Architecture](docs/architecture.md)
- [Sources & credentials setup](docs/sources-and-credentials.md)
- [Tariff review procedure](docs/tariff-review.md)
- [Spec](Stablecoin_Cross_Border_Simulator_Spec.md) (original brief; README/architecture reflect current state)
- Methodology and known data gaps: the in-app **Methodology** page (`/methodology`); OpenAPI at `http://localhost:8000/docs`.

## Important limitations

- Tariff and capability seeds are compiled from provider docs and secondary sources. Until a human reviews each one
  (see the tariff review procedure), every recommendation is labelled a **research scenario**, not a current real-world route.
- Bank / transfer-app quotes are collected periodically by Wise (each shows its age); delivery times for those
  providers are typical estimates unless the feed includes one.
- Public holidays (weekends and bank business hours are modelled), per-user tiers/limits and first-transfer
  verification holds are not modelled.
- Not financial advice.
