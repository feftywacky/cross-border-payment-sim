"""Wise public endpoints (no credentials required).

* quote(): Wise's own live quote (POST /v3/quotes; unauthenticated works, a partner token is used if set).
* live_mid(): Wise's live mid-market rate (wise.com/rates/live), refreshed every few seconds.
* market(): Wise's comparison feed (/v4/comparisons): real quotes Wise collects from banks and other transfer
  services (RBC, TD, Chase, Barclays, Remitly, Western Union, PayPal, OFX...). Each carries its collection time."""

from __future__ import annotations

from datetime import UTC, datetime, timedelta

from app.adapters.http import HTTP, SourceUnavailable
from app.config import settings
from app.schemas import Observation

DOC = "https://docs.wise.com/guides/product/send-money/quotes/unauthenticated-quote"
MID_URL = "https://wise.com/rates/live"
CMP_URL = "https://api.wise.com/v4/comparisons/"
CMP_DOC = "https://wise.com/gb/compare/"
MAX_MARKET_AGE = timedelta(days=7)


def configured() -> bool:
    return bool(settings.wise_api_token)


def _ts(epoch: float) -> datetime:
    return datetime.fromtimestamp(epoch, UTC)


async def quote(src: str, dst: str, amount: str) -> Observation:
    headers = {"Authorization": f"Bearer {settings.wise_api_token}"} if configured() else None
    payload, fetched = await HTTP.request_json(
        "wise", "POST", f"{settings.wise_api_base}/v3/quotes",
        json_body={"sourceCurrency": src, "targetCurrency": dst, "sourceAmount": float(amount)},
        headers=headers, ttl=settings.quote_ttl_s, record_name="wise-quote")
    try:
        option = next(o for o in payload["paymentOptions"]
                      if o.get("payIn") == "BANK_TRANSFER" and o.get("payOut") == "BANK_TRANSFER"
                      and not o.get("disabled"))
    except (KeyError, StopIteration) as exc:
        raise SourceUnavailable("wise", "no bank-transfer option in quote") from exc
    fetched_at = _ts(fetched)
    rate = payload.get("rate")
    if rate is None:  # unauthenticated quotes omit the top-level rate: derive it from the amounts
        conv = option.get("price", {}).get("calculatedOn", {}).get("unroundedAmountToConvert", {}).get("amount")
        rate = float(option["targetAmount"]) / float(conv) if conv else None
    return Observation(
        source_id="wise:quote", value=str(option["targetAmount"]), unit=dst, observed_at=fetched_at,
        fetched_at=fetched_at, expires_at=fetched_at + timedelta(minutes=5),
        status="provider_estimate", provenance_url=DOC, scope=f"Wise quote {src}->{dst}",
        methodology_version="wise-quote/2",
        data={"rate": str(rate), "fee_total": str(option["fee"]["total"]),
              "source_amount": str(option["sourceAmount"]), "estimated_delivery": option.get("estimatedDelivery")},
    )


async def live_mid(src: str, dst: str) -> Observation:
    payload, fetched = await HTTP.request_json(
        "wise-mid", "GET", MID_URL, params={"source": src, "target": dst}, ttl=settings.mid_ttl_s,
        record_name="wise-mid")
    try:
        value = float(payload["value"])
        observed = datetime.fromtimestamp(payload["time"] / 1000, UTC)
    except (KeyError, TypeError, ValueError) as exc:
        raise SourceUnavailable("wise-mid", f"unexpected payload: {type(exc).__name__}") from exc
    return Observation(
        source_id=f"mid:{src}{dst}", value=str(value), unit=f"{dst} per {src}", observed_at=observed,
        fetched_at=_ts(fetched), expires_at=observed + timedelta(minutes=10), status="live_api",
        provenance_url="https://wise.com/currency-converter/", scope="live_mid_market",
        methodology_version="mid/1", data={"base": src, "quote": dst},
    )


async def market(src: str, dst: str, amount: str) -> list[Observation]:
    payload, fetched = await HTTP.request_json(
        "wise-compare", "GET", CMP_URL,
        params={"sourceCurrency": src, "targetCurrency": dst, "sendAmount": amount},
        ttl=settings.market_ttl_s, record_name="wise-compare")
    out: list[Observation] = []
    now = datetime.now(UTC)
    for p in payload.get("providers", []):
        if p.get("alias") == "wise" or not p.get("quotes"):
            continue
        q = p["quotes"][0]
        try:
            collected = datetime.fromisoformat(q["dateCollected"].replace("Z", "+00:00"))
            received = float(q["receivedAmount"])
        except (KeyError, TypeError, ValueError):
            continue
        if now - collected > MAX_MARKET_AGE or received <= 0:
            continue
        dur = (q.get("deliveryEstimation") or {}).get("duration") or {}
        out.append(Observation(
            source_id=f"market:{p['alias']}", value=str(q["receivedAmount"]), unit=dst, observed_at=collected,
            fetched_at=_ts(fetched), expires_at=collected + MAX_MARKET_AGE, status="provider_estimate",
            provenance_url=CMP_DOC, scope=f"{p['name']} quote {src}->{dst}", methodology_version="wise-compare/1",
            data={"name": p["name"], "alias": p["alias"], "kind": p.get("type"), "rate": str(q.get("rate")),
                  "fee": str(q.get("fee") or 0), "markup_pct": str(q.get("markup")),
                  "logo": ((p.get("logos") or {}).get("normal") or {}).get("svgUrl"),
                  "duration_min": dur.get("min"), "duration_max": dur.get("max")},
        ))
    return out
