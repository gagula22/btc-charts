"""track_record.py — how often the conclusion engine was right, measured honestly (Moshe, 2026-12-15).

Idea (from the Anthropic talks Moshe sent, 15.12): a system that checks its own output and corrects itself, instead of a
person re-reading every e-mail. Every daily conclusion is already logged in data/alerts/conclusions.json by
scripts/analyst.py (log_and_score). This module scores that log properly and feeds the result back into the engine:

  1. TRUE HORIZONS. The price after 6 hours / 1 day / 7 days / 30 days comes from Binance hourly candles
     (data-api.binance.vision, reachable from GitHub's runners), not from "the next e-mail", so a 6-hour call is really
     checked after 6 hours. Older than ~41 days: the daily close in data/price.json (CoinMetrics).
  2. A DEAD ZONE. A move smaller than the band of the layer (0.4% / 0.8% / 2% / 4%) is "flat": neither right nor wrong.
  3. A BASELINE. A hit rate means nothing alone: if the market went up 60% of the time, "always up" is right 60% of the
     time. For every call we take the share of logged periods that moved in the call's direction; edge = hit rate − that.
  4. GO PLANS. When the 4-hour verdict was GO the plan (entry / stop / target) is logged; we walk the hourly candles for
     up to 10 days: target first = win, stop first = loss (both inside one candle = loss, the conservative choice).
  5. FEEDBACK. A layer with at least 20 scored calls and an edge of −5 points or worse is "weak": the engine lowers the
     daily confidence by one step and says so in the e-mail (see analyst.conclusion). A hit rate of 40% or less over
     20+ calls is also "weak" (the wrong side of the market). +5 points or better = "strong".

Outputs: data/alerts/track.json (the summary) and alerts/accuracy.html (the page, linked from the archive and the e-mails).
Not investment advice.
"""
import datetime as dt
import html
import json
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = "https://gagula22.github.io/btc-charts/"
HOUR = 3600000
DAY = 86400000
# layer key in conclusions.json -> (hours until checked, flat band, Hebrew name, what the layer is for)
LAYERS = {
    "h": (6, 0.004, "שעתי", "נבדק אחרי 6 שעות"),
    "s": (24, 0.008, "4 שעות", "נבדק אחרי יום"),
    "m": (24 * 7, 0.02, "יומי", "נבדק אחרי 7 ימים"),
    "l": (24 * 30, 0.04, "מחזור", "נבדק אחרי 30 יום (צבירה = למעלה, מימוש = למטה)"),
}
MIN_N, EDGE, WEAK_HIT = 20, 0.05, 0.40
GO_DAYS = 10
_cache = {}


# ---------------------------------------------------------------- prices
def hourly():
    """Binance hourly candles, oldest first: [(open ms, high, low, close)]. Empty when Binance cannot be reached."""
    if "h" not in _cache:
        try:
            import market_py
            _cache["h"] = [(int(k["t"] * 1000), k["h"], k["l"], k["c"]) for k in market_py.kl("1h", 1000)]
        except Exception:  # noqa: BLE001
            _cache["h"] = []
    return _cache["h"]


def daily():
    """Daily closes from data/price.json: [(day start ms, close)]."""
    if "d" not in _cache:
        try:
            with open(os.path.join(ROOT, "data", "price.json"), encoding="utf-8") as f:
                _cache["d"] = [(int(t * 1000), float(p)) for t, p in json.load(f).get("series", [])]
        except Exception:  # noqa: BLE001
            _cache["d"] = []
    return _cache["d"]


def price_at(ms, clog):
    """The price at time ms: the close of the hourly candle that contains it; else the daily close; else the first logged
    price at or after ms (the old method). None when that moment has not been reached yet."""
    H = hourly()
    if H and H[0][0] <= ms <= H[-1][0] + HOUR:
        c = next((x for x in H if x[0] <= ms < x[0] + HOUR), None)
        if c and c[0] + HOUR <= (H[-1][0] + HOUR):
            return c[3]
    D = daily()
    if D and D[0][0] <= ms < D[-1][0] + DAY:
        c = next((x for x in reversed(D) if x[0] <= ms), None)
        if c:
            return c[1]
    later = next((x for x in clog if x["t"] >= ms), None)
    return later["p"] if later else None


# ---------------------------------------------------------------- scoring
def sgn(v):
    return (v > 0) - (v < 0)


def go_outcome(c, now_ms):
    """win / loss / open / expired / unknown for a GO plan logged in c["plan"]."""
    pl = c.get("plan") or {}
    side, stop, tgt = pl.get("side"), pl.get("stop"), pl.get("tgt")
    if not side or not stop or not tgt:
        return "unknown"
    H = [x for x in hourly() if c["t"] <= x[0] < c["t"] + GO_DAYS * DAY]
    if not H:
        return "open" if now_ms < c["t"] + GO_DAYS * DAY else "unknown"
    for _, hi, lo, _ in H:
        hit_stop = lo <= stop if side > 0 else hi >= stop
        hit_tgt = hi >= tgt if side > 0 else lo <= tgt
        if hit_stop:
            return "loss"
        if hit_tgt:
            return "win"
    return "open" if now_ms < c["t"] + GO_DAYS * DAY else "expired"


def evaluate(clog, now_ms):
    """Score every logged conclusion. Returns the summary dict saved to data/alerts/track.json."""
    clog = sorted((c for c in clog if c.get("p")), key=lambda c: c["t"])
    out = {"updated": now_ms, "count": len(clog), "layers": {}, "go": {}, "recent": [],
           "source": "Binance hourly" if hourly() else "daily closes"}
    rows = {c["t"]: {"t": c["t"], "p": c["p"], "r": {}} for c in clog}
    for k, (hrs, band, name, note) in LAYERS.items():
        moves = []  # (entry, move) for every matured entry, whatever its call — used for the baseline
        for c in clog:
            due = c["t"] + hrs * HOUR
            if due > now_ms:
                continue
            p2 = price_at(due, clog)
            if not p2:
                continue
            moves.append((c, p2 / c["p"] - 1))
        live = [m for _, m in moves if abs(m) >= band]
        up_share = sum(1 for m in live if m > 0) / len(live) if live else 0.5
        ok = n = flat = 0
        ret, base, last = [], [], []
        by_conf = {}
        for c, m in moves:
            d = c.get(k) or 0
            if not d:
                continue
            if abs(m) < band:
                flat += 1
                rows[c["t"]]["r"][k] = {"d": d, "m": round(m * 100, 2), "res": "flat"}
                continue
            n += 1
            hit = sgn(m) == d
            ok += hit
            ret.append(d * m)
            base.append(up_share if d > 0 else 1 - up_share)
            last.append(1 if hit else 0)
            rows[c["t"]]["r"][k] = {"d": d, "m": round(m * 100, 2), "res": "ok" if hit else "bad"}
            cf = c.get("c" + k)
            if cf is not None:
                b = by_conf.setdefault(str(cf), [0, 0])
                b[0] += hit
                b[1] += 1
        hit_rate = ok / n if n else None
        base_rate = sum(base) / len(base) if base else None
        edge = hit_rate - base_rate if n else None
        # weak = worse than random calls in the same direction (edge), OR right 40% or less overall: a layer that keeps
        # calling "down" in a rising market can match its own small baseline and still be the wrong side of the market
        status = ("few" if n < MIN_N else "weak" if edge <= -EDGE or hit_rate <= WEAK_HIT else "strong" if edge >= EDGE else "neutral")
        out["layers"][k] = {"name": name, "note": note, "n": n, "ok": ok, "flat": flat, "hit": hit_rate,
                            "base": base_rate, "edge": edge, "avg": (sum(ret) / len(ret) * 100) if ret else None,
                            "last20": (sum(last[-20:]) / len(last[-20:])) if last else None, "status": status,
                            "conf": by_conf, "pending": sum(1 for c in clog if c.get(k) and c["t"] + hrs * HOUR > now_ms)}
    g = {"win": 0, "loss": 0, "open": 0, "expired": 0, "unknown": 0}
    for c in clog:
        if (c.get("v") or "").startswith("GO"):
            o = go_outcome(c, now_ms)
            g[o] += 1
            rows[c["t"]]["go"] = o
    out["go"] = g
    for c in clog:
        rows[c["t"]].update({k: c.get(k, 0) for k in LAYERS}, v=c.get("v"), cm=c.get("cm"))
    out["recent"] = [rows[c["t"]] for c in clog[-60:]][::-1]
    return out


def weak(summary, k):
    return ((summary or {}).get("layers", {}).get(k) or {}).get("status") == "weak"


def save(summary):
    with open(os.path.join(ROOT, "data", "alerts", "track.json"), "w", encoding="utf-8") as f:
        json.dump(summary, f, ensure_ascii=False, separators=(",", ":"))


# ---------------------------------------------------------------- text for the e-mail
def pc(x):
    return "—" if x is None else f"{x * 100:.0f}%"


def pts(x):
    return "—" if x is None else f"{x * 100:+.0f} נק'"


STATUS = {"few": "עוד מעט נתונים", "weak": "⚠️ חלש — בלי יתרון כרגע", "strong": "✅ יש יתרון", "neutral": "בערך כמו הבסיס"}


def lines(summary):
    """Markdown lines for the e-mail: one row per layer with hit rate, baseline and edge, plus the GO plans."""
    L = ["**📈 כמה המסקנות צדקו עד עכשיו** (מול \"בסיס\" — כמה פעמים השוק בכלל זז לאותו כיוון):", ""]
    for k, x in summary["layers"].items():
        if not x["n"]:
            L.append(f"- {x['name']} ({x['note']}): עוד אין מספיק היסטוריה" + (f" — {x['pending']} מסקנות מחכות לבדיקה." if x["pending"] else "."))
            continue
        L.append(f"- {x['name']}: צדק {x['ok']} מתוך {x['n']} ({pc(x['hit'])}), בסיס {pc(x['base'])}, יתרון {pts(x['edge'])} — {STATUS[x['status']]}."
                 + (f" ({x['flat']} מסקנות נגמרו בלי תזוזה ולא נספרו.)" if x["flat"] else ""))
    g = summary["go"]
    if any(g.values()):
        L.append(f"- תוכניות GO: {g['win']} הגיעו ליעד, {g['loss']} לסטופ, {g['open']} עדיין פתוחות.")
    L += ["", f"_[הפירוט המלא: כל מסקנה, מה קרה אחריה והאם צדקה ›]({SITE}alerts/accuracy.html)_", ""]
    return L


def weak_note(summary, k):
    x = summary["layers"][k]
    why = (f"מול בסיס של {pc(x['base'])}" if x["edge"] is not None and x["edge"] <= -EDGE
           else "פחות מהטלת מטבע — המסקנה הייתה בצד הלא נכון של השוק")
    return (f"**⚠️ תיקון עצמי:** ב-{x['n']} המסקנות האחרונות שנבדקו, הכיוון ה{x['name']} צדק ב-{pc(x['hit'])} בלבד, {why}. "
            "לכן רמת הביטחון הורדה בדרגה אחת עד שהיתרון יחזור. כדאי להתייחס לכיוון הזה כהקשר ולא כאות.")


# ---------------------------------------------------------------- the page alerts/accuracy.html
def page(summary, now):
    esc = html.escape
    ISO = lambda s: f'<bdi dir="ltr">{s}</bdi>'  # noqa: E731  numbers inside Hebrew text stay in place (works in every browser)
    DIR = {1: "▲ למעלה", -1: "▼ למטה", 0: "↔ בלי כיוון"}
    RES = {"ok": "<span class='ok'>✓ צדק</span>", "bad": "<span class='bad'>✗ טעה</span>", "flat": "<span class='fl'>• בלי תזוזה</span>"}
    GO = {"win": "<span class='ok'>🎯 יעד</span>", "loss": "<span class='bad'>🛑 סטופ</span>", "open": "פתוחה", "expired": "פג תוקף", "unknown": "—"}
    cards = []
    for k, x in summary["layers"].items():
        cls = {"weak": "weak", "strong": "strong"}.get(x["status"], "")
        bar = "" if x["hit"] is None else (f"<div class='bar'><i style='width:{x['hit'] * 100:.0f}%'></i>"
                                           f"<u style='right:{x['base'] * 100:.0f}%' title='בסיס'></u></div>")
        conf = ""
        if x["conf"]:
            CN = {"2": "גבוה", "1": "בינוני", "0": "נמוך"}
            conf = "<p class='m'>לפי רמת ביטחון: " + " · ".join(f"{CN.get(c, c)} {ISO(f'{v[0]}/{v[1]}')}" for c, v in sorted(x["conf"].items(), reverse=True)) + "</p>"
        avg = "—" if x["avg"] is None else f"{x['avg']:+.2f}%"
        edg = "—" if x["edge"] is None else f"{x['edge'] * 100:+.0f}"
        body = (f"<b class='big'>{ISO(pc(x['hit']))}</b><span>צדק {ISO(x['ok'])} מתוך {ISO(x['n'])}</span>{bar}"
                f"<span>בסיס: {ISO(pc(x['base']))} · יתרון: <b>{ISO(edg)} נקודות</b></span>"
                f"<span>תשואה ממוצעת למי שהלך עם המסקנה: {ISO(avg)}</span>"
                f"<span>ב-20 האחרונות: {ISO(pc(x['last20']))}</span>{conf}") if x["n"] else \
            f"<b class='big'>—</b><span>עוד אין מסקנות שהגיע זמן הבדיקה שלהן ({ISO(x['pending'])} מחכות).</span>"
        cards.append(f"<div class='card {cls}'><span class='k'>{esc(x['name'])} · {esc(x['note'])}</span>{body}"
                     f"<span class='st'>{STATUS[x['status']]}</span></div>")
    g = summary["go"]
    rows = []
    for r in summary["recent"]:
        d = dt.datetime.fromtimestamp(r["t"] / 1000, dt.timezone(dt.timedelta(hours=2)))
        cells = []
        for k in LAYERS:
            rr = r["r"].get(k)
            if not r.get(k):
                cells.append("<td class='m'>—</td>")
            elif rr:
                mv = f"{rr['m']:+.1f}%"
                cells.append(f"<td>{DIR[r[k]]}<br>{RES[rr['res']]} <small>{ISO(mv)}</small></td>")
            else:
                cells.append(f"<td>{DIR[r[k]]}<br><small class='m'>מחכה לבדיקה</small></td>")
        rows.append(f"<tr><td><b>{ISO(d.strftime('%d.%m'))}</b><br><small>{ISO('$' + format(round(r['p']), ','))}</small></td>{''.join(cells)}"
                    f"<td>{esc((r.get('v') or '—'))}{'<br>' + GO.get(r.get('go'), '') if r.get('go') else ''}</td></tr>")
    upd = now.strftime("%d.%m.%Y %H:%M")
    return f"""<!DOCTYPE html><html lang="he" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>כמה המנוע צדק</title>
<style>body{{font-family:"Rubik","Segoe UI",Arial,sans-serif;background:#f3f4f6;margin:0;color:#1f2937;line-height:1.6}}main{{max-width:1080px;margin:24px auto;padding:0 14px}}
.top a{{background:#fff;border:1px solid #e5e7eb;border-radius:8px;padding:5px 12px;text-decoration:none;color:#9a3412;margin-left:8px}}h1{{margin:18px 0 4px}}h2{{margin:26px 0 8px;font-size:20px}}
.cards{{display:grid;grid-template-columns:repeat(4,1fr);gap:12px}}@media(max-width:900px){{.cards{{grid-template-columns:1fr 1fr}}}}@media(max-width:520px){{.cards{{grid-template-columns:1fr}}}}
.card{{display:flex;flex-direction:column;gap:3px;background:#fff;border-radius:14px;padding:14px 16px;box-shadow:0 1px 6px rgba(0,0,0,.07);border-right:6px solid #9ca3af}}
.card.strong{{border-right-color:#15803d}}.card.weak{{border-right-color:#b91c1c;background:#fff7f7}}.card .k{{font-size:13px;color:#6b7280}}.big{{font-size:30px;color:#9a3412}}.st{{margin-top:6px;font-weight:600}}
.bar{{position:relative;height:9px;background:#e5e7eb;border-radius:5px;margin:4px 0}}.bar i{{position:absolute;right:0;top:0;bottom:0;background:#9a3412;border-radius:5px}}.bar u{{position:absolute;top:-3px;bottom:-3px;width:2px;background:#111}}
table{{width:100%;border-collapse:collapse;background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 1px 6px rgba(0,0,0,.06);font-size:14px}}th,td{{border:1px solid #e5e7eb;padding:6px 8px;text-align:center;vertical-align:top}}th{{background:#f9fafb}}
.ok{{color:#15803d;font-weight:600}}.bad{{color:#b91c1c;font-weight:600}}.fl{{color:#6b7280}}.m{{color:#6b7280;font-size:13px}}.box{{background:#fff;border-radius:12px;padding:12px 16px;box-shadow:0 1px 6px rgba(0,0,0,.06)}}
details summary{{cursor:pointer;font-weight:600}}bdi{{display:inline-block;direction:ltr}}</style></head>
<body><main><div class="top"><a href="../index.html">ראשי</a><a href="../snapshot.html#cowen">תמונת מצב</a><a href="index.html">🔔 ארכיון ההתראות</a></div>
<h1>📈 כמה מנוע המסקנות צדק</h1>
<p class="m">עודכן {ISO(upd)} שעון ישראל · {ISO(summary['count'])} מסקנות יומיות בלוג · המחירים לבדיקה: {esc('נרות שעתיים של Binance' if summary['source'].startswith('Binance') else 'מחירי סגירה יומיים')}</p>
<div class="cards">{''.join(cards)}</div>
<h2>🎯 תוכניות GO (כניסה, סטופ ויעד)</h2>
<div class="box">הגיעו ליעד: <b class="ok">{ISO(g.get('win', 0))}</b> · נעצרו בסטופ: <b class="bad">{ISO(g.get('loss', 0))}</b> · עדיין פתוחות: {ISO(g.get('open', 0))} · פג תוקף בלי לגעת באף אחד (10 ימים): {ISO(g.get('expired', 0))}</div>
<h2>📋 המסקנות האחרונות ומה קרה אחריהן</h2>
<table><tr><th>תאריך ומחיר</th><th>שעתי<br><small>אחרי 6 שעות</small></th><th>4 שעות<br><small>אחרי יום</small></th><th>יומי<br><small>אחרי 7 ימים</small></th><th>מחזור<br><small>אחרי 30 יום</small></th><th>פסיקת 4 שעות</th></tr>{''.join(rows) or '<tr><td colspan=6>עוד אין מסקנות.</td></tr>'}</table>
<h2>📖 איך קוראים את הדף</h2>
<details class="box"><summary>פתיחה</summary>
<p><b>צדק / טעה:</b> כל מסקנה יומית נשמרת עם המחיר באותו רגע. כשמגיע זמן הבדיקה של השכבה (6 שעות, יום, 7 ימים או 30 יום) בודקים את המחיר האמיתי באותה שעה. אם הוא זז לכיוון שהמסקנה אמרה, היא צדקה.</p>
<p><b>בלי תזוזה:</b> תזוזה קטנה מאוד (פחות מ-{ISO('0.4%')} בשעתי, {ISO('0.8%')} ב-4 שעות, {ISO('2%')} ביומי ו-{ISO('4%')} במחזור) לא נחשבת הצלחה ולא כישלון. כך רעש קטן לא מנפח את הציון.</p>
<p><b>בסיס:</b> כמה פעמים השוק בכלל זז לאותו כיוון בתקופה הזו. אם השוק עלה ב-{ISO('60%')} מהזמן, מי שאומר תמיד "למעלה" יצדק ב-{ISO('60%')} בלי שום ניתוח. <b>יתרון</b> הוא ההפרש בין אחוז ההצלחה לבסיס, וזה המספר החשוב.</p>
<p><b>תיקון עצמי:</b> כשיש לפחות {ISO(MIN_N)} מסקנות שנבדקו בשכבה, ויתרון של {ISO('−5')} נקודות או פחות, או שהיא צדקה ב-{ISO('40%')} מהפעמים או פחות, השכבה מסומנת "חלש". במקרה כזה המנוע מוריד בדרגה את רמת הביטחון של הכיוון היומי, וכותב את זה במייל עד שהיתרון חוזר. יתרון של {ISO('+5')} נקודות ומעלה מסומן "יש יתרון".</p>
<p><b>תוכניות GO:</b> כשפסיקת 4 השעות היא GO נשמרת התוכנית (כניסה, סטופ ויעד). בודקים נר-נר בגרף השעתי עד 10 ימים: אם היעד הגיע קודם זה "יעד", ואם הסטופ הגיע קודם זה "סטופ". אם שניהם באותו נר, נחשב סטופ (ההנחה הזהירה).</p>
<p class="m">מתחת ל-{ISO(MIN_N)} מסקנות שנבדקו, האחוזים הם בעיקר מזל. המספרים נעשים אמינים אחרי כמה שבועות. לא ייעוץ השקעות.</p></details>
</main></body></html>"""
