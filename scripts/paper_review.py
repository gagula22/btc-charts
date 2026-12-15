"""paper_review.py — the learning loop of the paper bot (Moshe, 2026-12-16).

(1) why(): the short "why I entered" text written when an order is placed: the direction of the market (daily / 4H / 1H), the Wyckoff
    setup (event + phase + range) and why the entry / stop / targets sit where they do, per the practical Wyckoff method of the site.
(2) review(): after every 10 closed trades of an account, a rule-based check of those 10 trades: was everything according to the plan,
    what worked, what did not and WHY, lessons, and suggestions for next time. Plain code, no language model: the same trades always
    give the same review.
(3) update(): writes the reviews into data/paper/reviews.json (newest first on the page, by date). Suggestions are ONLY suggestions:
    the bot never changes its own execution rules (fee, slippage, risk, stop-first, event-once) — Moshe decides, and the decision and
    its result are recorded by hand in docs/BOT-IMPROVEMENT.md, which every session must read before touching the bot.
"""
import json
import os
import time

BATCH = 10
LONG_EV, SHORT_EV = {"spring", "sos", "lps"}, {"ut", "sow", "lpsy"}
DIRN = {1: "עולה", -1: "יורד", 0: "לא ברור"}
TF_MIN = {"btc": 240, "btc-m30": 30, "btc-m15": 15}
# what each Wyckoff setup is and why the plan puts entry / stop / target where it does (the site's practical method)
SETUP = {
    "spring": ("Spring", "ירידה קצרה מתחת לתמיכת הטווח שנחזרה מיד למעלה (ניעור של ידיים חלשות)", "כניסה בתמיכה, סטופ מתחת לשפל ה-Spring, יעד בהתנגדות הטווח"),
    "sos": ("SOS", "פריצה חזקה מעל התנגדות הטווח בנפח גבוה (סימן כוח)", "כניסה בבדיקה מחדש של ההתנגדות, סטופ ATR אחד מתחתיה, יעד חצי מגובה הטווח מעליה"),
    "lps": ("LPS", "נסיגה רדודה אחרי הפריצה: הביקוש מחזיק מעל ההתנגדות הישנה", "כניסה במחיר הנוכחי, סטופ ATR אחד מתחת להתנגדות, יעד חצי מגובה הטווח"),
    "ut": ("UT", "עלייה קצרה מעל התנגדות הטווח שנחזרה מיד למטה (פח)", "כניסה בהתנגדות, סטופ מעל שיא ה-UT, יעד בתמיכת הטווח"),
    "sow": ("SOW", "שבירה חזקה מתחת לתמיכת הטווח בנפח גבוה (סימן חולשה)", "כניסה בבדיקה מחדש של התמיכה, סטופ ATR אחד מעליה, יעד חצי מגובה הטווח מתחתיה"),
    "lpsy": ("LPSY", "קפיצה חלשה אחרי השבירה: ההיצע מחזיק מתחת לתמיכה הישנה", "כניסה במחיר הנוכחי, סטופ ATR אחד מעל התמיכה, יעד חצי מגובה הטווח"),
}
HERE = os.path.dirname(os.path.abspath(__file__))
RPATH = os.path.join(os.path.dirname(HERE), "data", "paper", "reviews.json")


def fp(x):
    return f"{x:,.0f}"


def why(st, sig, side, entry, stop, tgt, tp1, rng, capped):
    """Lines (Hebrew) explaining why the bot entered. sig: the signal dict that allowed the order."""
    ev = sig.get("ev")
    nm, what, how = SETUP.get(ev, (ev or "תוכנית המנוע", "תוכנית הכניסה של המנוע ב-4 שעות", "הרמות לפי התוכנית של המנוע"))
    L = []
    dirs = sig.get("dirs")
    if dirs:
        L.append(f"כיוון השוק: יומי {DIRN.get(dirs[0])}, 4 שעות {DIRN.get(dirs[1])}, שעתי {DIRN.get(dirs[2])}. שלושתם מסכימים עם ה{'לונג' if side > 0 else 'שורט'}, וזה תנאי חובה לעסקה יומית.")
    else:
        L.append(f"כיוון השוק: היומי {DIRN.get(sig.get('dir'), 'לא ברור')}, והמנוע נתן פסיקת GO ב-4 שעות עם תוכנית כניסה.")
    ph = f", שלב {sig['phase']}" if sig.get("phase") else ""
    L.append(f"הסטאפ של וויקוף: {nm}{ph}. {what}.")
    if rng:
        L.append(f"טווח המסחר: תמיכה {fp(rng[0])}, התנגדות {fp(rng[1])}.")
    L.append(f"התוכנית: {how}. כניסה {fp(entry)}, סטופ {fp(stop)}, יעד 1 {fp(tp1) if tp1 else '—'}, יעד 2 {fp(tgt)}.")
    risk = abs(entry - stop) or 1.0
    L.append(f"יחס סיכוי/סיכון עד יעד 2: {abs(tgt - entry) / risk:.1f} ל-1. הסיכון בעסקה {st['cfg']['risk'] * 100:.0f}% מההון" + (", והמינוף הוגבל לתקרה." if capped else "."))
    return L


def check_trade(acct, cfg, t):
    """The plan-conformance checks of one trade -> (list of failed checks, list of notes)."""
    bad, notes = [], []
    sd = t["side"]
    if not (sd * (t["tgt"] - t["entry"]) > 0 and sd * (t["entry"] - t["stop"]) > 0):
        bad.append("סדר המחירים (סטופ / כניסה / יעד) לא הגיוני")
    rd = abs(t["entry"] - t["stop"]) or 1e-9
    if abs(t["tgt"] - t["entry"]) / rd < cfg.get("min_rr", 1.0) - 0.01:
        bad.append("יחס סיכוי/סיכון מתחת למינימום")
    eq0 = t["eq_after"] - t["pnl"]
    if eq0 > 0 and (t.get("qty0") or t["qty"]) * rd > cfg["risk"] * eq0 * 1.03 + 0.01:
        bad.append("הסיכון עבר את המותר")
    if acct != "btc":
        d = t.get("dirs")
        if d is not None and not (len(d) == 3 and all(x == sd for x in d)):
            bad.append("נכנסה בלי הסכמה של יומי, 4 שעות ושעתי")
        if t.get("ev") and t["ev"] not in (LONG_EV if sd > 0 else SHORT_EV):
            bad.append("האירוע לא מתאים לכיוון")
    if t.get("capped"):
        notes.append("המינוף הוגבל: הסיכון בפועל קטן מ-2%")
    return bad, notes


def classify(acct, t):
    """-> (verdict word, why-text). verdicts: הצליחה / חלקית / נכשלה / ניטרלית."""
    tf = TF_MIN.get(acct, 15)
    held = t["hold_h"] * 60 / tf
    fee_share = t["fees"] / (abs(t["pnl"]) + t["fees"]) if (abs(t["pnl"]) + t["fees"]) else 0
    r = t["reason"]
    if r == "target":
        return "הצליחה", "הגיעה ליעד 2: התוכנית עבדה עד הסוף."
    if r == "be":
        return "חלקית", "יעד 1 הושג וחצי נסגר ברווח, אחר כך המחיר חזר לכניסה והשאר נסגר בלי הפסד. יעד 2 היה רחוק מדי לטווח הזה."
    if r == "stop":
        if held <= 3:
            return "נכשלה", f"הסטופ נפגע תוך {held:.1f} נרות מהכניסה: הכניסה הייתה מוקדמת או שהסטופ צמוד מדי לתנודתיות."
        return "נכשלה", "הסטופ נפגע אחרי זמן: הסטאפ נשבר ולא החזיק, כלומר הכיוון לא התממש."
    if r == "time":
        if t["pnl"] > 0:
            return "חלקית", "נסגרה בזמן ברווח קטן: המחיר לא הגיע ליעד 2 במסגרת זמן ההחזקה."
        return ("נכשלה" if t["pnl"] < 0 else "ניטרלית"), "נסגרה בזמן בלי להגיע לסטופ או ליעד: המחיר נע הצידה." + (" העמלות הפכו אותה להפסד." if fee_share > 0.5 and t["pnl"] < 0 else "")
    return "ניטרלית", "סיבת יציאה לא מוכרת."


def review(acct, name, cfg, trades, n):
    tf = TF_MIN.get(acct, 15)
    rows, wins, tp1n, fees, gross = [], 0, 0, 0.0, 0.0
    by_ev, by_side = {}, {}
    quick, timeouts, be_n, viol = 0, 0, 0, 0
    for t in trades:
        bad, notes = check_trade(acct, cfg, t)
        v, why_t = classify(acct, t)
        viol += bool(bad)
        wins += t["pnl"] > 0
        tp1n += bool(t.get("tp1_hit"))
        fees += t["fees"]
        gross += max(0.0, t["pnl"] + t["fees"])
        quick += t["reason"] == "stop" and t["hold_h"] * 60 / tf <= 3
        timeouts += t["reason"] == "time"
        be_n += t["reason"] == "be"
        e = by_ev.setdefault(t.get("ev") or "?", [0, 0, 0.0])
        e[0] += 1
        e[1] += t["pnl"] > 0
        e[2] += t["r"]
        s = by_side.setdefault("long" if t["side"] > 0 else "short", [0, 0, 0.0])
        s[0] += 1
        s[1] += t["pnl"] > 0
        s[2] += t["r"]
        rows.append({"i": t["i"], "side": t["side"], "ev": t.get("ev"), "pnl": round(t["pnl"], 2), "r": round(t["r"], 2), "reason": t["reason"], "verdict": v, "why": why_t,
                     "plan_ok": not bad, "violations": bad, "notes": notes})
    n_t = len(trades)
    pnl = sum(t["pnl"] for t in trades)
    avg_r = sum(t["r"] for t in trades) / n_t
    lessons, recs = [], []
    if viol:
        lessons.append(f"{viol} מתוך {n_t} עסקאות חרגו מהכללים של התוכנית. זו תקלה בבוט, לא בשוק: לבדוק לפני כל דבר אחר.")
        recs.append("לתקן קודם את החריגה מהכללים (ראה עסקאות מסומנות), ורק אחר כך לנתח ביצועים.")
    else:
        lessons.append(f"כל {n_t} העסקאות עמדו בכללי התוכנית: כיוון מוסכם, אירוע מתאים, סטופ ויעדים הגיוניים, סיכון עד 2%.")
    for k, (c, w, r) in sorted(by_ev.items()):
        nm = SETUP.get(k, (k,))[0]
        if c >= 3 and w == 0:
            lessons.append(f"האירוע {nm} נכשל בכל {c} הפעמים.")
            recs.append(f"להקפיא או לבדוק מחדש את הכניסה על {nm} (0 הצלחות מתוך {c}), ולהשוות לסטאפ בגרף האמיתי.")
        elif c >= 3 and w / c >= 0.6 and r > 0:
            lessons.append(f"האירוע {nm} עבד: {w} הצלחות מתוך {c}, ממוצע {r / c:+.2f}R.")
    for k, (c, w, r) in by_side.items():
        if c >= 4 and w / c <= 0.25:
            lessons.append(f"{'לונגים' if k == 'long' else 'שורטים'}: רק {w} מתוך {c} הצליחו.")
            recs.append(f"לבדוק האם הכיוון {'לונג' if k == 'long' else 'שורט'} מתנגש עם משטר השוק בתקופה הזו (ביטחון היומי של המנוע).")
    stops = sum(1 for t in trades if t["reason"] == "stop")
    if stops and quick / stops >= 0.5 and quick >= 2:
        lessons.append(f"{quick} מתוך {stops} הסטופים נפגעו תוך 3 נרות: כניסות מוקדמות או סטופ צמוד.")
        recs.append("לבדוק רחבת סטופ מול ATR (למשל מינימום 1.2 ATR) או להמתין לנר אישור אחרי האירוע. לא לשנות בלי אישור של משה.")
    if tp1n and be_n / tp1n >= 0.4 and be_n >= 2:
        lessons.append(f"{be_n} מתוך {tp1n} עסקאות שהגיעו ליעד 1 חזרו לכניסה: יעד 2 רחוק מדי.")
        recs.append("לשקול יעד 2 קרוב יותר (למשל 0.75 מהמרחק) או סטופ נגרר אחרי יעד 1.")
    if timeouts / n_t >= 0.3:
        lessons.append(f"{timeouts} מתוך {n_t} עסקאות נסגרו בזמן: הכניסות מגיעות לטווח צדדי.")
        recs.append("לבדוק זמן החזקה קצר יותר או סינון: כניסה רק כשהנפח באירוע גבוה מהממוצע.")
    if gross > 0 and fees / gross > 0.25:
        lessons.append(f"עמלות והחלקה אכלו {fees / gross * 100:.0f}% מהרווח הגולמי.")
        recs.append("סטופים צמודים מעלים את חלק העמלות: לשקול יחס סיכוי/סיכון מינימלי גבוה יותר או סינון עסקאות עם סטופ מתחת ל-0.2%.")
    if not recs:
        recs.append("אין שינוי מוצע: להמשיך לצבור עסקאות ולהשוות לניתוח הבא.")
    return {"id": f"{acct}-{n}", "acct": acct, "name": name, "n": n, "ts": int(time.time() * 1000), "first": trades[0]["i"], "last": trades[-1]["i"],
            "t_from": trades[0]["t_in"], "t_to": trades[-1]["t_out"], "count": n_t, "wins": int(wins), "win_rate": wins / n_t, "pnl": round(pnl, 2), "avg_r": round(avg_r, 2),
            "tp1_rate": tp1n / n_t, "fees": round(fees, 2), "plan_violations": viol, "rows": rows, "lessons": lessons, "recs": [{"text": x, "status": "הצעה"} for x in recs]}


def load():
    try:
        with open(RPATH, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return {"v": 1, "reviews": []}


def update(states, save_state, path=None):
    """states: {acct: state}. For every account with 10 new closed trades, adds a review. Returns the number of new reviews."""
    path = path or RPATH
    doc = load() if path == RPATH else (json.load(open(path, encoding="utf-8")) if os.path.exists(path) else {"v": 1, "reviews": []})
    new = 0
    for a, st in states.items():
        if not st:
            continue
        done = st.get("reviewed", 0)
        while len(st["trades"]) >= BATCH * (done + 1):
            batch = st["trades"][BATCH * done: BATCH * (done + 1)]
            doc["reviews"].insert(0, review(a, st["name"], st["cfg"], batch, done + 1))
            done += 1
            new += 1
        if done != st.get("reviewed", 0):
            st["reviewed"] = done
            save_state(st)
    if new:
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, "w", encoding="utf-8") as f:
            json.dump(doc, f, ensure_ascii=False, indent=1)
    return new
