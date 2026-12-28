"""paper_watchdog.py — an independent inspector of the paper-trading bot (Moshe, 2026-12-16).

Runs on GitHub (cron), never on Moshe's computer, and reads only what the bot wrote (data/paper/*.json) plus the run list of the
data loop. It answers two questions: (1) is anything STUCK (no update, an order or position past its deadline, the data loop not
running)? (2) did the bot BREAK ITS OWN RULES (risk above 2%, leverage above the cap, a day trade without the daily + 4H + 1H
direction agreeing, wrong geometry of stop/entry/targets, reward/risk below the minimum, overlapping trades, money that does
not add up, changed fee/slippage/risk settings)? Problems -> one GitHub issue (GitHub e-mails the owner, @mention), comments on
changes, closed when healthy; and a stuck loop is restarted by dispatching update-data.yml. Never changes any trading data.
check(states, now_ms) is pure (tested in tools/paper_bot_test.py).
"""
import json
import os
import sys
import time
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PDIR = os.path.join(ROOT, "data", "paper")
HOUR = 3600 * 1000
ACCTS = ("btc", "btc-m30", "btc-m15")
DAY = ("btc-m30", "btc-m15")
LONG_EV, SHORT_EV = {"spring", "sos", "lps"}, {"ut", "sow", "lpsy"}
# the rules that must never drift without Moshe's say (CLAUDE.md §3): fee, slippage, risk, start, halt
PINNED = {"start": 100, "risk": 0.02, "fee": 0.0005, "slip": 0.0003, "halt_below": 10}
STALE_H = 3.0   # a "thin" account saves at least once an hour; 3 hours without a save = stuck


def check(states, now_ms, charts_dir=None):
    """states: {acct: state dict or None}. Returns a list of problem strings (Hebrew, plain)."""
    P = []
    for a in ACCTS:
        st = states.get(a)
        if not st:
            P.append(f"{a}: אין קובץ מצב (הבוט עוד לא רץ, או שהקובץ נמחק)")
            continue
        cfg = st.get("cfg", {})
        for k, v in PINNED.items():
            if cfg.get(k) is not None and abs(cfg[k] - v) > 1e-12:
                P.append(f"{a}: כלל הביצוע '{k}' שונה ל-{cfg[k]} (היה {v}) בלי אישור")
        age = (now_ms - st.get("updated", 0)) / HOUR
        if age > STALE_H:
            P.append(f"{a}: הקובץ לא התעדכן {age:.1f} שעות (נתקע?)")
        pos, od = st.get("pos"), st.get("order")
        if pos and pos.get("deadline") and now_ms - pos["deadline"] > 2 * HOUR:
            P.append(f"{a}: עסקה פתוחה עברה את מועד היציאה בזמן ב-{(now_ms - pos['deadline']) / HOUR:.1f} שעות (תקועה)")
        if od and od.get("exp") and now_ms - od["exp"] > 2 * HOUR:
            P.append(f"{a}: פקודה ממתינה עברה את תוקפה ב-{(now_ms - od['exp']) / HOUR:.1f} שעות (תקועה)")
        if pos and od:
            P.append(f"{a}: גם עסקה פתוחה וגם פקודה ממתינה (אסור יותר מעסקה אחת)")
        trades = st.get("trades", [])
        prev_out = 0
        for n, t in enumerate(trades, 1):
            w = f"{a} עסקה #{t.get('i')}"
            if t.get("i") != n:
                P.append(f"{w}: מספור לא רציף (צפוי {n})")
            if t["t_in"] < prev_out:
                P.append(f"{w}: נפתחה לפני שהקודמת נסגרה (חפיפה)")
            prev_out = t["t_out"]
            sd = t["side"]
            if not (sd * (t["tgt"] - t["entry"]) > 0 and sd * (t["entry"] - t["stop"]) > 0):
                P.append(f"{w}: סדר מחירים לא הגיוני (סטופ/כניסה/יעד)")
            if t.get("tp1") and not (sd * (t["tp1"] - t["entry"]) > 0 and sd * (t["tgt"] - t["tp1"]) >= -1e-9):
                P.append(f"{w}: יעד 1 לא בין הכניסה ליעד 2")
            risk_d = abs(t["entry"] - t["stop"])
            if risk_d and abs(t["tgt"] - t["entry"]) / risk_d < cfg.get("min_rr", 1.0) - 0.01:
                P.append(f"{w}: יחס סיכוי/סיכון קטן מ-{cfg.get('min_rr', 1.0)}")
            if t["entry"] and risk_d / t["entry"] < cfg.get("min_stop", 0.0) - 1e-9:
                P.append(f"{w}: סטופ צמוד מדי (מתחת למינימום)")
            eq_before = t["eq_after"] - t["pnl"]
            q0 = t.get("qty0") or t["qty"]
            if eq_before > 0 and q0 * risk_d > cfg.get("risk", 0.02) * eq_before * 1.03 + 0.01:
                P.append(f"{w}: הסיכון עבר את {cfg.get('risk', 0.02) * 100:.0f}% מההון")
            if t.get("lev", 0) > cfg.get("lev_cap", 3) + 0.01:
                P.append(f"{w}: מינוף {t['lev']:.1f}x מעל התקרה {cfg.get('lev_cap')}x")
            if a in DAY:
                d = t.get("dirs")
                if d is not None and not (len(d) == 3 and all(x == sd for x in d)):
                    P.append(f"{w}: נכנסה בלי הסכמה של יומי + 4 שעות + שעתי לכיוון העסקה")
                ev = t.get("ev")
                if ev and ev not in (LONG_EV if sd > 0 else SHORT_EV):
                    P.append(f"{w}: האירוע '{ev}' לא מתאים לכיוון העסקה")
            if charts_dir is not None and t.get("chart_out") and not os.path.exists(os.path.join(charts_dir, t["chart_out"])):
                P.append(f"{w}: קובץ הגרף חסר")
        if not pos:
            want = st["start_equity"] + sum(t["pnl"] for t in trades)
            if abs(st.get("cash", want) - want) > 0.05:
                P.append(f"{a}: היתרה {st['cash']:.2f} לא שווה להון ההתחלתי ועסקאות ({want:.2f})")
        if st.get("cash", 100) < cfg.get("halt_below", 10) and not st.get("halted") and not pos:
            P.append(f"{a}: ההון מתחת לרף העצירה והחשבון לא נעצר")
    return P


def load():
    out = {}
    for a in ACCTS:
        try:
            with open(os.path.join(PDIR, a + ".json"), encoding="utf-8") as f:
                out[a] = json.load(f)
        except (OSError, ValueError):
            out[a] = None
    return out


def api(method, path, body=None):
    req = urllib.request.Request("https://api.github.com/repos/" + os.environ["GITHUB_REPOSITORY"] + path, method=method,
                                 data=json.dumps(body).encode() if body is not None else None,
                                 headers={"Authorization": "Bearer " + os.environ["GITHUB_TOKEN"], "Accept": "application/vnd.github+json", "Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=30) as r:
        raw = r.read()
        return json.loads(raw) if raw else {}


def loop_problem(now_ms):
    """The data loop (update-data.yml) restarts itself; if no run is going and none finished lately, it is stuck."""
    j = api("GET", "/actions/workflows/update-data.yml/runs?per_page=10")
    runs = j.get("workflow_runs", [])
    for r in runs:
        if r["status"] in ("in_progress", "queued", "waiting", "pending"):
            return None
    for r in runs:
        t = time.mktime(time.strptime(r["updated_at"], "%Y-%m-%dT%H:%M:%SZ")) - time.timezone
        if now_ms - t * 1000 < 3 * HOUR:
            return None
    return "לולאת הנתונים (update-data) לא רצה בשלוש השעות האחרונות"


TITLE = "🛡 משגיח בוט הדמה: נמצאה בעיה"


def report(problems):
    me = os.environ.get("GITHUB_REPOSITORY_OWNER") or "gagula22"
    opened = api("GET", "/issues?state=open&labels=paper-watchdog&per_page=5")
    num = opened[0]["number"] if opened else None
    if problems:
        body = "## 🛡 המשגיח של בוט הדמה מצא:\n" + "\n".join("- " + p for p in problems) + "\n\n_הבוט מדמה בלבד, בלי כסף אמיתי. המשגיח לא משנה שום נתון._"
        if num:
            api("POST", f"/issues/{num}/comments", {"body": body})
        else:
            api("POST", "/issues", {"title": TITLE, "labels": ["paper-watchdog"], "body": body + f"\n\n<sub>@{me}</sub>"})
    elif num:
        api("POST", f"/issues/{num}/comments", {"body": "✅ הכול תקין שוב: הבוט רץ לפי התוכנית."})
        api("PATCH", f"/issues/{num}", {"state": "closed"})


def main():
    now_ms = int(time.time() * 1000)
    probs = check(load(), now_ms, os.path.join(PDIR))
    try:  # the breakout account on 55 coins has its own rules and its own checks (2026-12-28)
        import paper_sos
        import paper_bot
        probs += paper_sos.check(paper_bot.load("sos"), now_ms, PDIR)
    except Exception as e:  # noqa: BLE001
        probs.append(f"חשבון הפריצות: הבדיקה נכשלה ({e})")
    heal = False
    if os.environ.get("GITHUB_TOKEN") and os.environ.get("GITHUB_REPOSITORY"):  # only inside GitHub Actions
        try:
            lp = loop_problem(now_ms)
            if lp:
                probs.append(lp)
                heal = True
        except Exception as e:  # noqa: BLE001
            print(f"loop check failed: {e}", file=sys.stderr)
        if heal or any("נתקע" in p or "תקועה" in p for p in probs):
            try:
                api("POST", "/actions/workflows/update-data.yml/dispatches", {"ref": "main"})
                probs.append("הפעלתי מחדש את לולאת הנתונים אוטומטית")
            except Exception as e:  # noqa: BLE001
                print(f"restart failed: {e}", file=sys.stderr)
        try:
            report(probs)
        except Exception as e:  # noqa: BLE001
            print(f"report failed: {e}", file=sys.stderr)
    print("\n".join(probs) if probs else "OK — paper bot is healthy")
    return 1 if probs else 0


if __name__ == "__main__":
    sys.exit(main())
