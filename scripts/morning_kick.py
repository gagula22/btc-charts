"""morning_kick.py — makes sure the morning stock scan and the morning e-mail really run (2026-12-22).

GitHub often skips cron runs of this repo (on 2026-12-22 it skipped both), so the always-running data loop (update-data.yml) calls this
every 15 minutes. It starts, with workflow_dispatch, whatever is still missing today (Israel time):
  05:00-11:59, Tuesday to Saturday: stock-scan.yml, if data/stockscan.json was not written since 04:00, or is only partial
  05:00-17:59, Tuesday to Saturday: stock-market.yml, if data/stockmarket.json is of an older session than the scan. Its workflow_run trigger
                                    does not fire when the scan itself was started from here (seen on 2026-12-23)
  06:15-17:59, every day: morning-sheet.yml, if today's e-mail was not sent; it waits for the scan until 07:00 at the latest
Up to 5 tries a day for each, at least 25 minutes apart. The crons stay; both workflows do nothing when the work is already done.
"""
import datetime as dt
import json
import os
import subprocess
import time
from zoneinfo import ZoneInfo

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TZ = ZoneInfo("Asia/Jerusalem")


def read(name):
    try:
        with open(os.path.join(ROOT, "data", name), encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return {}


def missing(now, scan_ts, mailed_day, scan_day="", market_day="", partial=False):
    """-> the workflows that should run now."""
    out, clock = [], (now.hour, now.minute)
    since = now.replace(hour=4, minute=0, second=0, microsecond=0).timestamp()
    need_scan = now.weekday() in (1, 2, 3, 4, 5) and scan_ts / 1000 < since
    partial = partial and now.weekday() in (1, 2, 3, 4, 5)
    if (need_scan or partial) and (5, 0) <= clock < (12, 0):
        out.append("stock-scan.yml")
    half = partial and clock < (7, 0)   # the mail and the market part give a partial report until 07:00 to become a full one
    if mailed_day != now.date().isoformat() and (6, 15) <= clock < (18, 0) and (not (need_scan or half) or clock >= (7, 0)):
        out.append("morning-sheet.yml")
    if now.weekday() in (1, 2, 3, 4, 5) and not need_scan and not half and market_day < scan_day and (5, 0) <= clock < (18, 0):
        out.append("stock-market.yml")
    return out


def may_try(name, now, folder="/tmp"):
    """At most 5 tries a day, 25 minutes apart; the marks live on the loop's own machine."""
    mark = os.path.join(folder, f"kick-{name}-{now:%F}")
    tries = [float(x) for x in open(mark, encoding="utf-8").read().split()] if os.path.exists(mark) else []
    if len(tries) >= 5 or (tries and now.timestamp() - tries[-1] < 25 * 60):
        return False
    with open(mark, "a", encoding="utf-8") as f:
        f.write(f"{now.timestamp()}\n")
    return True


def main():
    now = dt.datetime.fromtimestamp(time.time(), TZ)
    scan = read("stockscan.json")
    for name in missing(now, scan.get("ts", 0), read("morning/sheet.json").get("mailed_day"), scan.get("date", ""), read("stockmarket.json").get("date", ""), bool(scan.get("partial"))):
        if may_try(name, now):
            r = subprocess.run(["gh", "workflow", "run", name, "--ref", "main"], cwd=ROOT, capture_output=True, text=True)
            print("morning_kick:", name, "started" if r.returncode == 0 else r.stderr.strip()[:200])


if __name__ == "__main__":
    main()
