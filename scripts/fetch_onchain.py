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
  rw  HODL waves by realized cap: 13 age-band shares (the base of our RHODL ratio)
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
        return {int(t): {"sp": j["sp"][i], "cdd": j["cdd"][i], "hw": j["hw"][i], "rw": j["rw"][i]} for i, t in enumerate(j["t"])}
    except Exception:  # noqa: BLE001
        return {}


def save(rows):
    ts = sorted(rows)
    out = {"source": "BGeometrics (bitcoin-data.com, free plan)", "updated": datetime.now(timezone.utc).isoformat(timespec="seconds"),
           "bands": BANDS, "t": ts, "sp": [], "cdd": [], "hw": [], "rw": []}
    for t in ts:
        r = rows[t]
        for k in ("sp", "cdd", "hw", "rw"):
            out[k].append(r.get(k))
    # one key per line keeps git diffs readable
    with open(PATH, "w", encoding="utf-8") as f:
        f.write("{\n" + ",\n".join(json.dumps(k) + ":" + json.dumps(v, separators=(",", ":")) for k, v in out.items()) + "\n}\n")


def main(meta):
    now = datetime.now(timezone.utc)
    today = int(now.replace(hour=0, minute=0, second=0, microsecond=0).timestamp())
    st = meta.setdefault("sources", {}).setdefault("oc_bg", {"source": "BGeometrics"})
    rows = load()
    last = max(rows) if rows else 0
    # the source publishes yesterday's values; nothing to do when we already have them
    if rows and last >= today - 86400 and os.path.exists(PATH):
        return
    day_key = now.strftime("%Y-%m-%d")
    if st.get("try_day") == day_key and st.get("tries", 0) >= 3:
        return
    if st.get("try_day") == day_key and time.time() - st.get("try_at", 0) < 3 * 3600:
        return
    st["tries"] = (st.get("tries", 0) if st.get("try_day") == day_key else 0) + 1
    st["try_day"] = day_key
    st["try_at"] = int(time.time())

    q = "?startday=" + datetime.fromtimestamp(last, timezone.utc).strftime("%Y-%m-%d") if rows else ""
    got = 0
    errors = []
    for path, fn in (("profit-loss", lambda r: {"sp": (lambda x: None if x is None else round(100 * x / (1 + x), 3))(_num(r.get("profitLoss")))}),
                     ("cdd", lambda r: {"cdd": _num(r.get("cdd"))}),
                     ("hodl-waves-supply", "hw"),
                     ("realized-cap-hodl-waves", "rw")):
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
            row = rows.setdefault(t, {"sp": None, "cdd": None, "hw": None, "rw": None})
            if isinstance(fn, str):
                vals = [_num(r.get(b)) for b in BANDS]
                if all(v is not None for v in vals):
                    s = sum(vals)
                    if s > 0:
                        row[fn] = [round(v / s, 5) for v in vals]
            else:
                row.update({k: v for k, v in fn(r).items() if v is not None})
            got += 1
        time.sleep(2)
    if got:
        save(rows)
        st.update({"ok": True, "updated": now.isoformat(timespec="seconds"), "points": len(rows), "last": max(rows)})
        print(f"ok   oc_bg           {len(rows)} days ({got} rows fetched)")
    if errors:
        st.update({"error": " | ".join(errors)[:400], "failed_at": now.isoformat(timespec="seconds")})
        if not got:
            st["ok"] = False
        print("oc_bg errors: " + " | ".join(errors), file=sys.stderr)


if __name__ == "__main__":
    m = {}
    main(m)
    print(json.dumps(m.get("sources", {}).get("oc_bg"), indent=1))
