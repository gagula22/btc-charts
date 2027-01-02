#!/usr/bin/env python3
"""
Packs the history files of the charts page (the KEYS list in assets/boot.js) into two files, so that a page can
load 2 files instead of 105:

  data/bundle/history-<id>.json  everything before the 1st of last month. Written about once a month.
  data/bundle/recent.json        the newest points. Written every cycle (15 minutes).

The regular data/<key>.json files stay the source of truth and the fallback: this script only reads them.
A failure here never touches them, and leaves the previous bundle in place.

Rules:
  * exact values, no rounding. The files are read back from disk and compared with the regular files before they are published.
  * recent.json names the history file it belongs to and, for every series, how many of its points to keep.
    When a source corrects an old value, that series' recent part simply starts at the corrected point.
  * a series that is rewritten from the start almost every cycle (SEPARATE), is unreadable or has a correction too far back is
    left out of recent.json: a reader must load its regular file.
  * new files are written next to the old ones and then renamed, history first, so a half-written file is never published.

Format of one series: t = [first time, step, count, step, count, ...] and v = [value, ...] (a list where a point has more than one value).
  history: {"id", "cut", "made", "s": {key: [t, v]}}     recent: {"history", "built", "s": {key: [keep, t, v]}, "separate": [key, ...]}
"""
import hashlib
import json
import os
import re
import sys
import time
from datetime import datetime, timedelta, timezone

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "data")
# Yahoo re-adjusts the whole history of these on most fetches (55 of 56 cycles checked on 2027-01-02)
# mx_nfci is re-estimated from the start every week, mx_hy is a moving 3-year window, retarget is a moving window of 15-minute points
SEPARATE = {"tlt", "aapl", "nvda", "msft", "googl", "meta_stock", "mx_nfci", "mx_hy", "retarget"}
MAX_EXTRA = 400          # corrected old points a series may carry in recent.json
REMAKE_DAYS = 7          # a series was left out because of an old correction: make a new history file, at most this often
REMAKE_MANY = 5          # this many left out (a code change, new series): at most once a day instead
NAME = re.compile(r"history-[0-9a-f]{12}\.json")


def keys():
    with open(os.path.join(ROOT, "assets", "boot.js"), encoding="utf-8") as f:
        m = re.search(r"const KEYS = \[(.*?)\]", f.read(), re.S)
    out = re.findall(r"'([a-z0-9_]+)'", m.group(1)) if m else []
    if len(out) < 50:
        raise RuntimeError("could not read KEYS from assets/boot.js")
    return out


def _bad_number(name):
    raise ValueError(f"{name} is not valid JSON for a browser")


def read(path):
    with open(path, encoding="utf-8") as f:
        return json.load(f, parse_constant=_bad_number)


def dumps(o):
    return json.dumps(o, separators=(",", ":"), ensure_ascii=False, allow_nan=False)


def encode(rows):
    t, prev = [], None
    for r in rows:
        if prev is None:
            t.append(r[0])
        elif len(t) > 1 and t[-2] == r[0] - prev:
            t[-1] += 1
        else:
            t += [r[0] - prev, 1]
        prev = r[0]
    return [t, [r[1] if len(r) == 2 else r[1:] for r in rows]]


def decode(t, v):
    times = t[:1]
    for i in range(1, len(t), 2):
        for _ in range(t[i + 1]):
            times.append(times[-1] + t[i])
    if len(times) != len(v):
        raise ValueError("times and values do not match")
    return [[a, *b] if isinstance(b, list) else [a, b] for a, b in zip(times, v)]


def unpack(hist, recent):
    """What a reader does: {key: series} for every key in the bundle."""
    if recent["history"] != f"history-{hist['id']}.json":
        raise ValueError("history and recent do not belong together")
    return {k: (decode(*hist["s"][k])[:keep] if keep else []) + decode(t, v) for k, (keep, t, v) in recent["s"].items()}


def load_sources(data):
    """{key: series} of the regular files. A missing or broken file is skipped: the reader then uses the regular file, as today."""
    out, bad = {}, []
    for k in keys():
        path = os.path.join(data, f"{k}.json")
        if not os.path.exists(path):
            continue
        try:
            s = read(path)["series"]
            if not s or not all(isinstance(p, list) and len(p) >= 2 and type(p[0]) is int for p in s):
                raise ValueError("unexpected shape")
            out[k] = s
        except Exception as e:  # noqa: BLE001
            bad.append(k)
            print(f"bundle: {k} left out: {e}", file=sys.stderr)
    return out, bad


def month_cut(now):
    """The 1st of last month, 00:00 UTC."""
    first = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    return int((first - timedelta(days=1)).replace(day=1).timestamp())


def make_history(src, cut, now):
    s = {}
    for k, rows in src.items():
        n = next((i for i, r in enumerate(rows) if r[0] >= cut), len(rows))
        if k not in SEPARATE and n:
            s[k] = encode(rows[:n])
    return {"id": hashlib.sha256(dumps(s).encode()).hexdigest()[:12], "cut": cut, "made": int(now.timestamp()), "s": s}


def make_recent(src, hist, now):
    s, separate = {}, []
    for k, rows in src.items():
        old = decode(*hist["s"][k]) if k in hist["s"] else []
        keep = next((i for i, (a, b) in enumerate(zip(old, rows)) if a != b), min(len(old), len(rows)))
        if k in SEPARATE or len(old) - keep > MAX_EXTRA or len(rows) - max(keep, len(old)) > MAX_EXTRA:
            separate.append(k)
        else:
            s[k] = [keep, *encode(rows[keep:])]
    return {"history": f"history-{hist['id']}.json", "built": int(now.timestamp()), "s": s, "separate": separate}


def current_history(out):
    try:
        name = read(os.path.join(out, "recent.json"))["history"]
        h = read(os.path.join(out, name)) if NAME.fullmatch(name) else None
        # a damaged file must not be reused
        return h if h and hashlib.sha256(dumps(h["s"]).encode()).hexdigest()[:12] == h["id"] and name == f"history-{h['id']}.json" else None
    except Exception:  # noqa: BLE001
        return None


def write_temp(path, obj):
    with open(path, "w", encoding="utf-8") as f:
        f.write(dumps(obj) + "\n")      # one line: when two runs collide, git takes one whole file and never mixes them
    return read(path)


def build(data=DATA, now=None):
    now = now or datetime.now(timezone.utc)
    out = os.path.join(data, "bundle")
    os.makedirs(out, exist_ok=True)
    src, bad = load_sources(data)
    if len(src) < 50:
        raise RuntimeError(f"only {len(src)} readable series")
    cut, old = month_cut(now), current_history(out)
    hist, recent = old, None
    if hist and hist["cut"] == cut:
        recent = make_recent(src, hist, now)
        extra = len(set(recent["separate"]) - SEPARATE)
        if extra and now.timestamp() - hist["made"] > 86400 * (1 if extra >= REMAKE_MANY else REMAKE_DAYS):
            recent = None
    if recent is None:
        hist = make_history(src, cut, now)
        recent = make_recent(src, hist, now)
    recent["separate"] += bad
    h_path, r_path = os.path.join(out, f"history-{hist['id']}.json"), os.path.join(out, "recent.json")
    # temporary files are outside data/, so that a run killed here cannot get them committed
    h_tmp, r_tmp = (os.path.join(os.path.dirname(os.path.abspath(data)), f".bundle-{n}.tmp") for n in ("history", "recent"))
    fresh = hist is not old
    try:
        got = unpack(write_temp(h_tmp, hist) if fresh else hist, write_temp(r_tmp, recent))
        wrong = [k for k in src if k not in recent["separate"] and got.get(k) != src[k]]
        if wrong or set(got) | set(recent["separate"]) != set(src) | set(bad):
            raise RuntimeError(f"bundle differs from the regular files: {wrong[:5]}")
        if fresh:
            os.replace(h_tmp, h_path)
        os.replace(r_tmp, r_path)
    finally:
        for p in (h_tmp, r_tmp):
            if os.path.exists(p):
                os.remove(p)
    # keep the previous history file as well: a visitor may still hold the recent.json that names it
    if fresh:
        keep = {os.path.basename(h_path)} | ({f"history-{old['id']}.json"} if old else set())
        for n in os.listdir(out):
            if NAME.fullmatch(n) and n not in keep:
                os.remove(os.path.join(out, n))
    return {"series": len(got), "separate": recent["separate"], "new_history": fresh, "recent_bytes": os.path.getsize(r_path)}


def main():
    """Never raises: the data update must go on whatever happens here."""
    t = time.time()
    try:
        r = build()
        print(f"ok   bundle          {r['series']} series, {r['recent_bytes'] // 1024} KB recent, separate: {','.join(r['separate'])}"
              f"{', new history file' if r['new_history'] else ''} ({time.time() - t:.1f}s)")
        return 0
    except Exception as e:  # noqa: BLE001
        print(f"FAIL bundle          {e} (the previous bundle stays)", file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
