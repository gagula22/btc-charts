"""paper_intraday.py — advances the two day-trading paper accounts (30m, 15m) once; called every 15 minutes by the data loop
(.github/workflows/update-data.yml). Reads the higher-timeframe direction from data/alerts/meta.json (written hourly by the alerts
run), the candles from Binance, and lets scripts/paper_bot.py walk them. Never raises: a failure only skips this quarter hour."""
import json
import os
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import intraday_wy as IW  # noqa: E402
import paper_bot as PB  # noqa: E402


def closed_candles(iv, now_ms, limit=300):
    import market_py
    rows = market_py._get(f"symbol=BTCUSDT&interval={iv}&limit={limit}")
    return [{"t": x[0] / 1000, "o": float(x[1]), "h": float(x[2]), "l": float(x[3]), "c": float(x[4]), "v": float(x[5])} for x in rows if int(x[6]) < now_ms]


def main(now_ms=None):
    now_ms = now_ms or int(time.time() * 1000)
    try:
        with open(os.path.join(PB.ROOT, "data", "alerts", "meta.json"), encoding="utf-8") as f:
            S = json.load(f).get("summary")
        d = IW.htf_dir(S)
    except Exception as e:  # noqa: BLE001
        print(f"paper intraday: no higher-timeframe direction ({e})", file=sys.stderr)
        d = 0
    for acct, iv in (("btc-m30", "30m"), ("btc-m15", "15m")):
        try:
            c = closed_candles(iv, now_ms)
            PB.step(None, now_ms, acct, sig_fn=lambda c=c: IW.signal(c, d))
        except Exception as e:  # noqa: BLE001
            print(f"paper intraday {acct}: {e}", file=sys.stderr)
    return 0


if __name__ == "__main__":
    sys.exit(main())
