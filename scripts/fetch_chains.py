"""Chain activity for BTC / ETH / SOL / BNB from DefiLlama (free, no key), for the on-chain asset switch.

Writes data/oc_chains.json at most every 6 hours:
  {"updated": ..., "chains": {"BTC": {"tvl": [[t, v], ...], "fees": [...], "dex": [...], "stables": [...]}, ...}}
  tvl      total value locked in DeFi on the chain (USD)
  fees     fees paid to the chain itself per day (USD; the chain's own "protocol" on DefiLlama)
  dex      decentralised-exchange volume on the chain per day (USD)
  stables  stablecoins circulating on the chain (USD)
A failed piece keeps the previous values.
"""
import json
import os
import sys
import time
import urllib.request
from datetime import datetime, timezone

DATA = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data")
PATH = os.path.join(DATA, "oc_chains.json")
UA = "btc-charts (github.com/gagula22/btc-charts)"
# per asset: TVL / stablecoin chain name, fee protocol slugs (first that works), dex chain slug
CHAINS = {
    "BTC": ("Bitcoin", ["bitcoin"], "bitcoin"),
    "ETH": ("Ethereum", ["ethereum"], "ethereum"),
    "SOL": ("Solana", ["solana"], "solana"),
    "BNB": ("BSC", ["bsc", "bnb-chain", "binance-smart-chain"], "bsc"),
}


def _get(url):
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "application/json"})
    with urllib.request.urlopen(req, timeout=90) as r:
        return json.loads(r.read().decode("utf-8"))


def _day(t):
    return int(t) // 86400 * 86400


def _pairs(rows):
    out = {}
    for t, v in rows:
        try:
            v = float(v)
        except (TypeError, ValueError):
            continue
        if v == v:
            out[_day(t)] = v
    return [[t, round(out[t], 2)] for t in sorted(out)]


def tvl(name):
    return _pairs((r["date"], r["tvl"]) for r in _get(f"https://api.llama.fi/v2/historicalChainTvl/{name}"))


def fees(slugs):
    last = None
    for s in slugs:
        try:
            j = _get(f"https://api.llama.fi/summary/fees/{s}?dataType=dailyFees")
            rows = _pairs(j.get("totalDataChart") or [])
            if len(rows) > 30:
                return rows
        except Exception as e:  # noqa: BLE001
            last = e
    raise RuntimeError(f"no fee data ({last})")


def dex(slug):
    j = _get(f"https://api.llama.fi/overview/dexs/{slug}?excludeTotalDataChartBreakdown=true&excludeTotalDataChart=false")
    return _pairs(j.get("totalDataChart") or [])


def stables(name):
    rows = []
    for r in _get(f"https://stablecoins.llama.fi/stablecoincharts/{name}"):
        c = r.get("totalCirculatingUSD") or r.get("totalCirculating") or {}
        rows.append((r.get("date"), sum(float(v) for v in c.values() if isinstance(v, (int, float)))))
    return _pairs(rows)


def main(meta):
    st = meta.setdefault("sources", {}).setdefault("oc_chains", {"source": "DefiLlama"})
    if os.path.exists(PATH) and time.time() - st.get("fetched", 0) < 6 * 3600:
        return
    try:
        with open(PATH, encoding="utf-8") as f:
            out = json.load(f)
    except Exception:  # noqa: BLE001
        out = {"chains": {}}
    errors, good = [], 0
    for a, (name, fee_slugs, dex_slug) in CHAINS.items():
        c = out["chains"].setdefault(a, {})
        for k, fn in (("tvl", lambda: tvl(name)), ("fees", lambda: fees(fee_slugs)), ("dex", lambda: dex(dex_slug)), ("stables", lambda: stables(name))):
            try:
                rows = fn()
                if len(rows) < 30:
                    raise RuntimeError(f"too few points ({len(rows)})")
                c[k] = rows
                good += 1
            except Exception as e:  # noqa: BLE001
                errors.append(f"{a}.{k}: {e}"[:160])
            time.sleep(0.5)
    now = datetime.now(timezone.utc).isoformat(timespec="seconds")
    if good:
        out["updated"] = now
        out["source"] = "DefiLlama (api.llama.fi, stablecoins.llama.fi)"
        with open(PATH, "w", encoding="utf-8") as f:
            f.write("{\n" + ",\n".join(json.dumps(k) + ":" + json.dumps(v, separators=(",", ":")) for k, v in out.items()) + "\n}\n")
        st.update({"ok": True, "updated": now, "fetched": int(time.time()), "pieces": good, "last": max((r[-1][0] for c in out["chains"].values() for r in c.values() if r), default=None)})
        print(f"ok   oc_chains       {good}/16 pieces")
    st["error"] = " | ".join(errors)[:600] if errors else None
    if errors:
        print("oc_chains errors: " + " | ".join(errors), file=sys.stderr)


if __name__ == "__main__":
    m = {}
    main(m)
    print(json.dumps(m["sources"]["oc_chains"], indent=1))
