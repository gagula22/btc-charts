"""On-chain cohort data from the free BGeometrics API (bitcoin-data.com, no key).

Free plan: about 10 requests/hour and 15/day, and only the last 4 years of history. So this module:
  * runs at most once per UTC day once the data is current (3 attempts a day at most if it keeps failing),
  * asks only for the days it is missing (?startday=<last stored day>), 4 requests per run,
  * keeps every day it ever stored in data/oc_bg.json, so the history grows past 4 years over time.

Stored series (columnar, one row per day):
  t   unix seconds (UTC midnight)
  sp  % of the supply in profit (profit-loss ratio r -> r / (1 + r))
  cdd coin days destroyed
  hw  HODL waves by supply: 13 age-band shares (sum ~ 1)
  sopr      spent output profit ratio (all coins)
  sthsopr   SOPR of short-term holders (coins held < 155 days)
  sthrp     short-term holder realized price (average cost of coins < 155 days old)
  lthrp     long-term holder realized price
  term      terminal price (transfer price x 21);  inv  investor price;  tmm  true market mean
  (realized-cap-hodl-waves is not fetched: on the free plan it returns the same shares as hodl-waves-supply)
"""
import json
import os
import sys
import time
import urllib.request
from datetime import datetime, timezone, timedelta

DATA = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data")
PATH = os.path.join(DATA, "oc_bg.json")
BASE = "https://bitcoin-data.com/v1/"
COLS = ["sp", "cdd", "hw", "sopr", "sthsopr", "sthrp", "lthrp", "term", "inv", "tmm", "rl", "etff", "etft"]
BANDS = ["age_0d_1d", "age_1d_1w", "age_1w_1m", "age_1m_3m", "age_3m_6m", "age_6m_1y", "age_1y_2y",
         "age_2y_3y", "age_3y_4y", "age_4y_5y", "age_5y_7y", "age_7y_10y", "age_10y"]


def _get(path):
    req = urllib.request.Request(BASE + path, headers={"User-Agent": "btc-charts (github.com/gagula22/btc-charts)", "Accept": "application/json"})
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.loads(r.read().decode("utf-8"))


def _day(row):
    d = row.get("d")
    if d:
        return int(datetime.strptime(d[:10], "%Y-%m-%d").replace(tzinfo=timezone.utc).timestamp())
    return int(float(row["unixTs"]))


def _rows(payload):
    if isinstance(payload, dict):
        payload = payload.get("data", [payload]) if "d" not in payload else [payload]
    return payload if isinstance(payload, list) else []


def _num(v):
    try:
        x = float(v)
        return x if x == x else None
    except (TypeError, ValueError):
        return None


def load():
    try:
        with open(PATH, encoding="utf-8") as f:
            j = json.load(f)
        return {int(t): {k: (j.get(k) or [None] * len(j["t"]))[i] for k in COLS} for i, t in enumerate(j["t"])}
    except Exception:  # noqa: BLE001
        return {}


def save(rows):
    ts = sorted(rows)
    out = {"source": "BGeometrics (bitcoin-data.com, free plan)", "updated": datetime.now(timezone.utc).isoformat(timespec="seconds"),
           "bands": BANDS, "t": ts}
    out.update({k: [] for k in COLS})
    for t in ts:
        r = rows[t]
        for k in COLS:
            out[k].append(r.get(k))
    # one key per line keeps git diffs readable
    with open(PATH, "w", encoding="utf-8") as f:
        f.write("{\n" + ",\n".join(json.dumps(k) + ":" + json.dumps(v, separators=(",", ":")) for k, v in out.items()) + "\n}\n")


def _single(r):
    """The one numeric value of a row (field names differ per endpoint)."""
    for k, v in r.items():
        if k in ("d", "unixTs"):
            continue
        x = _num(v)
        if x is not None:
            return x
    return None


# endpoint -> (column, row parser)
METRICS = [
    ("profit-loss", "sp", lambda r: (lambda x: None if x is None else round(100 * x / (1 + x), 3))(_num(r.get("profitLoss")))),
    ("cdd", "cdd", lambda r: _num(r.get("cdd"))),
    ("hodl-waves-supply", "hw", "bands"),
    ("sopr", "sopr", _single),
    ("sth-sopr", "sthsopr", _single),
    ("sth-realized-price", "sthrp", _single),
    ("lth-realized-price", "lthrp", _single),
    # Cowen's price floors / ceilings (2026-12-08): terminal price (= 21 x transfer price; balanced = realized - transfer),
    # investor price and true market mean
    ("terminal-price", "term", _single),
    ("investor-price", "inv", _single),
    ("true-market-mean", "tmm", _single),
    # 2026-12-08 (Moshe's list): realized loss (USD per day), spot-ETF daily flow and total holdings (BTC)
    ("realized-loss", "rl", _single),
    ("etf-flow-btc", "etff", _single),
    ("etf-btc-total", "etft", _single),
]
PER_RUN = 9  # the free plan allows ~10 requests an hour: the rest waits for the next try (3 h later)


def main(meta):
    now = datetime.now(timezone.utc)
    today = int(now.replace(hour=0, minute=0, second=0, microsecond=0).timestamp())
    st = meta.setdefault("sources", {}).setdefault("oc_bg", {"source": "BGeometrics"})
    rows = load()
    # the last stored day per column: each endpoint asks only for what it is missing (a new column gets full history)
    lastk = {col: max((t for t, r in rows.items() if r.get(col) is not None), default=0) for _, col, _ in METRICS}
    need = [m for m in METRICS if lastk[m[1]] < today - 86400]
    if not need:
        return
    day_key = now.strftime("%Y-%m-%d")
    new_col = any(lastk[m[1]] == 0 for m in need)   # a newly added column is fetched right away
    if st.get("try_day") == day_key and not new_col and (st.get("tries", 0) >= 3 or time.time() - st.get("try_at", 0) < 3 * 3600):
        return
    if st.get("try_day") == day_key and st.get("tries", 0) >= 5:
        return
    st["tries"] = (st.get("tries", 0) if st.get("try_day") == day_key else 0) + 1
    st["try_day"] = day_key
    st["try_at"] = int(time.time())
    got, errors = 0, []
    need.sort(key=lambda m: lastk[m[1]] != 0)  # new columns first
    for path, col, fn in need[:PER_RUN]:
        q = "?startday=" + datetime.fromtimestamp(lastk[col], timezone.utc).strftime("%Y-%m-%d") if lastk[col] else ""
        try:
            data = _rows(_get(path + q))
        except Exception as e:  # noqa: BLE001
            errors.append(f"{path}: {e}"[:200])
            continue
        for r in data:
            try:
                t = _day(r)
            except Exception:  # noqa: BLE001
                continue
            row = rows.setdefault(t, {k: None for k in COLS})
            if fn == "bands":
                vals = [_num(r.get(b)) for b in BANDS]
                if all(v is not None for v in vals) and sum(vals) > 0:
                    row[col] = [round(v / sum(vals), 5) for v in vals]
            else:
                v = fn(r)
                if v is not None:
                    row[col] = round(v, 5) if abs(v) < 100 else round(v, 2)
            got += 1
        time.sleep(2)
    if got:
        save(rows)
        st.update({"ok": True, "updated": now.isoformat(timespec="seconds"), "points": len(rows), "last": max(t for t, r in rows.items() if r.get("sp") is not None)})
        print(f"ok   oc_bg           {len(rows)} days ({got} rows fetched, {len(need)} endpoints)")
    st["error"] = " | ".join(errors)[:400] if errors else None
    if errors:
        if not got:
            st["ok"] = False
        print("oc_bg errors: " + " | ".join(errors), file=sys.stderr)


if __name__ == "__main__":
    m = {}
    main(m)
    print(json.dumps(m.get("sources", {}).get("oc_bg"), indent=1))
