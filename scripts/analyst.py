"""analyst.py — the conclusion engine of the daily and weekly e-mails (Moshe, 2026-12-09).

It works like an analyst who combines three schools, each on the horizon where it has shown value:
  1. CYCLE & VALUE (Benjamin Cowen): where we are in the cycle and how cheap or expensive bitcoin is. Decides WHAT to do
     with long-term money (how much to accumulate or trim), not the next move. Inputs: risk metric, realized / balanced price,
     Cowen's bottom conditions (each counted once), weekly regime (Bull Market Support Band, 200-week MA), sentiment, funding.
  2. STRUCTURE (Wyckoff, daily chart): the range, the phase and the latest event; it sets the direction of the coming weeks
     and the levels that invalidate it. The weekly regime has a veto (top-down / Elder: the higher timeframe leads).
  3. EXECUTION (4-hour chart + derivatives): only for timing. A 4H setup counts only when it agrees with the daily view;
     otherwise it is a counter-trend move. Verdict GO / WAIT / NO-GO like the Wyckoff analyzer.
Alerts are mapped to the layer they belong to; critical alerts weigh double; they show what changed and whether it agrees.
Macro events (CPI, FOMC, jobs) are only NOTED: expect volatility, the direction is not predictable from them.
Every daily conclusion is logged (data/alerts/conclusions.json) and scored later (1 day for 4H, 7 days for daily, 30 days
for the cycle view), and the weekly e-mail shows how the engine did. Not investment advice.
"""
import re

import track_record as TR

TFN = {"h4": "4 שעות", "d1": "יומי", "w1": "שבועי"}
DIRN = {1: "למעלה ↗", -1: "למטה ↘", 0: "ללא כיוון ברור ↔"}
CONFN = {2: "גבוה", 1: "בינוני", 0: "נמוך"}


def usd(v):
    try:
        return f"${float(v):,.0f}"
    except (TypeError, ValueError):
        return "—"


def pct(a, b):
    try:
        return f"{(float(a) / float(b) - 1) * 100:+.1f}%"
    except (TypeError, ValueError, ZeroDivisionError):
        return "—"


def T(S, k):
    return next((t for t in (S or {}).get("tfx", []) if t.get("tf") == k), None)


def sig(t, i):
    return next((x for x in (t or {}).get("sigs", []) if x.get("id") == i), None)


def sgn(v):
    return 1 if v > 0 else -1 if v < 0 else 0


# ---------------------------------------------------------------- 1. cycle & value (Cowen)
def cycle_view(S):
    p, rs, rp, bal = S.get("p", 0), S.get("rs", 0.5), S.get("rp", 0), S.get("bal", 0)
    w = T(S, "w1") or {}
    rows = {r["id"]: r for r in S.get("rows", [])}
    hz = {c["id"]: c.get("hz") for c in S.get("cw", [])}
    # Cowen's DCA tiers on the risk metric (he buys more the lower the risk, nothing between 0.4/0.5 and 0.6, trims above 0.6)
    tiers = [(0.1, 5, "קנייה כבדה (פי 5 מהסכום הרגיל)"), (0.2, 4, "קנייה מוגברת (פי 4)"), (0.3, 3, "קנייה מוגברת (פי 3)"),
             (0.4, 2, "קנייה רגילה-פלוס (פי 2)"), (0.5, 1, "קנייה קטנה (פי 1)"), (0.7, 0, "לא קונים ולא מוכרים (אזור אפור)"),
             (0.8, -1, "מימוש קטן והדרגתי (אם בכלל)")]
    # calibrated 2026-12-10 by tools/backtest_engine.py: 0.6-0.7 was neutral (365d median -1%), 0.8+ was clearly bad (-38%)
    dca = next(((n, t) for lim, n, t in tiers if rs < lim), (-1, "מימוש הדרגתי של רווחים"))
    # weekly regime from the weekly signals: Bull Market Support Band + 200-week MA
    bm, w200 = sig(w, "bmsb"), sig(w, "wma200")
    above = [x for x in (bm, w200) if x and x.get("s", 0) > 0]
    below = [x for x in (bm, w200) if x and x.get("s", 0) < 0]
    reg = "שורי" if len(above) == 2 else "דובי" if len(below) == 2 else "מעבר"
    regd = 1 if reg == "שורי" else -1 if reg == "דובי" else 0
    # Cowen's conditions, each counted once; ETF flows shown but not weighted (they follow price, research: DWF Labs 2026)
    used = [r for r in S.get("rows", []) if r.get("met") is not None and r["id"] != "etf"]
    met = [r for r in used if r["met"]]
    longm = sum(1 for r in met if hz.get(r["id"]) == "long")
    fng = rows.get("fng", {}).get("now", "")
    try:
        fv = int(re.findall(r"\d+", str(fng))[0])
    except (IndexError, ValueError):
        fv = None
    f7 = sig(T(S, "d1"), "fund7")
    L = []
    L.append(f"**שלב המחזור והערך:** המחיר {usd(p)}. מדד הסיכון של כהן {rs:.2f} (0 = זול היסטורית, 1 = יקר היסטורית). "
             + (f"המחיר {pct(p, rp)} מהמחיר הממומש ({usd(rp)} — העלות הממוצעת של כל המחזיקים) ו-{pct(p, bal)} מהמחיר המאוזן ({usd(bal)})." if rp else ""))
    mv = p / rp if rp else None
    floor = ("המחיר יותר מ-10% מתחת למחיר הממומש. בבדיקה לאחור (2013–2026) זה היה האזור הטוב ביותר לקנייה: אחרי 30 יום המחיר היה גבוה יותר ב-73% מהמקרים, ואחרי שנה — בכל המקרים."
             if mv and mv < 0.9 else
             "המחיר רק 0–10% מתחת למחיר הממומש. בבדיקה לאחור זה דווקא היה אזור חלש לחודשים הקרובים: אחרי 30 יום המחיר היה גבוה יותר רק ב-42% מהמקרים, ואחרי 90 יום החציון היה −9% — המחיר נטה להמשיך לרדת עמוק יותר (בתחתיות עבר: 12%–44% מתחת לממומש). אחרי שנה הוא היה גבוה יותר ב-97% מהמקרים. לכן: לצבור בהדרגה ולהשאיר כסף לירידה נוספת."
             if mv and mv < 1 else "המחיר מעל המחיר הממומש — עוד לא באזור התחתיות ההיסטורי." if rp else "")
    if bal and p < bal:
        floor = "המחיר מתחת למחיר המאוזן — אזור קיצוני שהיה כמעט תמיד קרוב מאוד לתחתית המחזור."
    if floor:
        L.append(floor)
    L.append(f"**המגמה השבועית (משטר השוק):** {reg}. "
             + " · ".join(f"{x['name']}: {x.get('val', '')}" for x in (bm, w200) if x)
             + ". לפי כהן: שתי סגירות שבועיות מעל ממוצע 20 השבועות = אופטימי; סגירה שבועית מתחת לממוצע 21 השבועות = סיכון לשפל חדש."
             + (f" **איצ'ימוקו שבועי:** {sig(w, 'ichi').get('txt', '')}" if sig(w, "ichi") else ""))
    L.append(f"**תנאי התחתית של כהן:** {len(met)} מתוך {len(used)} מתקיימים ({longm} מהם בטווח הארוך). "
             + "תנועות קרנות ה-ETF מוצגות אבל לא נספרות: מחקר מראה שהן מגיבות למחיר ולא מקדימות אותו.")
    sent = []
    if fv is not None:
        sent.append(f"מדד פחד ותאוות בצע {fv}" + (" — פחד קיצוני. בבדיקה לאחור (2018–2026) זה סימן להקפצה קצרה: אחרי 30 יום המחיר היה גבוה יותר ב-66% מהמקרים, אבל אחרי 90 יום ושנה — כמעט כמו הטלת מטבע. כלומר טוב לטווח הקצר, לא סימן לתחתית." if fv <= 15 else " — פחד." if fv < 30 else " — חמדנות קיצונית, היסטורית אזור זהירות." if fv >= 80 else "."))
    if f7:
        sent.append(f"מימון ממוצע 7 ימים בחוזים: {f7.get('val', '')}" + (" — שלילי: השורטיסטים משלמים. מימון שלילי מתמשך היה ברוב המקרים סימן טוב לטווח של חודשים." if f7.get("s", 0) > 0 else " — חיובי גבוה: הלונגים צפופים, סיכון לניעור." if f7.get("s", 0) < 0 else "."))
    if sent:
        L.append("**סנטימנט ומינוף:** " + " ".join(sent))
    verdict = (f"**מה עושים עם כסף לטווח ארוך:** {dca[1]} — לפי שיטת הקנייה ההדרגתית של כהן במדרגות מדד הסיכון. "
               + ("המגמה השבועית דובית — אבל בבדיקה לאחור, מדד סיכון מתחת ל-0.2 בזמן מגמה שבועית דובית היה דווקא המצב הטוב ביותר (חציון +35% אחרי 90 יום, חיובי אחרי שנה בכל המקרים). הפיזור לאורך שבועות הוא בגלל הסיכון לעוד ירידה בדרך, לא בגלל המגמה." if regd < 0 and dca[0] > 0
                  else "המגמה השבועית שורית ומדד הסיכון נמוך — השילוב הטוב ביותר לצבירה." if regd > 0 and dca[0] > 0
                  else "המגמה השבועית במעבר: לצבור בהדרגה ולחכות לאישור סגירה שבועית מעל רצועת התמיכה." if dca[0] > 0
                  else "מדד הסיכון לא נמוך: לא להגדיל חשיפה ארוכה עכשיו."))
    L.append(verdict)
    bml = [v for v in (bm or {}).get("lv") or [] if isinstance(v, (int, float))]
    trig = []
    if bml:
        trig.append(f"סגירה שבועית מעל {usd(max(bml))} (רצועת התמיכה) תהפוך את המגמה השבועית לחיובית")
    if bal:
        trig.append(f"ירידה מתחת למחיר המאוזן {usd(bal)} = אזור קיצוני (בעבר קרוב לתחתית)")
    if trig:
        L.append("**מה ישנה את התמונה:** " + "; ".join(trig) + ".")
    return {"lines": L, "regime": regd, "dca": dca[0], "rs": rs, "verdict": verdict}


EXT = ("obv", "adx", "sqz", "st", "ichi", "ms")  # the TradingView-style indicators of flow.html (assets/indcalc.js), low weight


def ext_line(t):
    xs = [x for x in (t or {}).get("sigs", []) if x.get("id") in EXT]
    if not xs:
        return ""
    tf = (t or {}).get("tf")
    note = ("בבדיקה לאחור על נרות 4 שעות מ-2017 אף אחד מהם לא נתן יתרון (כ-50%), ולכן הם רק הקשר" if tf == "h4" else
            "בבדיקה לאחור על נרות יומיים מ-2017: סחיטה, איצ'ימוקו ו-OBV הראו יתרון קטן רק כשהם מצביעים למעלה (55%–56% מול בסיס 51.5%); כשהם מצביעים למטה — בלי יתרון. לכן משקל נמוך")
    return f"**אינדיקטורים טכניים נוספים ({note}):** " + " · ".join(
        f"{'▲' if x['s'] > 0 else '▼' if x['s'] < 0 else '•'} {x['name']} ({x.get('val', '')})" for x in xs) + "\n\n" + " ".join(
        x.get("txt", "") for x in xs if x.get("id") in ("sqz", "ms", "adx") and x.get("txt"))



# ---------------------------------------------------------------- 2. structure (Wyckoff, daily) with weekly veto
def wy_line(t, lbl):
    wy = (t or {}).get("wy")
    if not wy:
        return ""
    ps = wy.get("pos") or 0
    return (f"**וויקוף ({lbl}):** {wy.get('kind', '')} · שלב {wy.get('phase', '')} · {wy.get('name', '')}. טווח המסחר {usd(wy.get('sup'))}–{usd(wy.get('res'))}, "
            + (f"המחיר ב-{round(ps * 100)}% מגובה הטווח" if 0 <= ps <= 1 else f"המחיר {'מתחת לתחתית' if ps < 0 else 'מעל ראש'} הטווח ב-{abs(round((ps if ps < 0 else ps - 1) * 100))}% מגובהו") + f". {wy.get('txt', '')}")


def daily_view(S, regime):
    t = T(S, "d1") or {}
    b, c = t.get("bias", 0), t.get("conf", 0)
    d = sgn(b) if c > 0 or abs(b) == 2 else 0
    lv = t.get("lv") or {}
    veto = ""
    if d and regime and d != regime:  # calibrated 2026-12-10: no confidence cut — in the back-test such calls were not worse
        veto = ("הגרף השבועי בכיוון ההפוך. בבדיקה לאחור זה לא החליש את הכיוון היומי (עליות יומיות בתוך מגמה שבועית דובית צדקו אפילו יותר), "
                "ולכן זה מידע ולא ביטול — אבל כדאי לצאת חלקית ברמות ולא לצפות למהלך ארוך.")
    L = [f"### 📅 הטווח היומי (השבועות הקרובים): {DIRN[d]} · ביטחון {CONFN[c]}", ""]
    if d:  # measured hit rate of the technical part (tools/backtest_engine.py, 2013-2026, 7 days)
        L += [("_בבדיקה לאחור: כיוון יומי שורי צדק ב-58%–61% מהמקרים (בסיס: 54%). " if d > 0 else "_בבדיקה לאחור: כיוון יומי דובי צדק רק ב-49%–51% מהמקרים (בסיס: 46%) — יתרון קטן מאוד, ולכן כיוון דובי ביומי הוא אזהרה ולא תחזית. ")
              + "הבדיקה כוללת רק את החלק הטכני (ממוצעים, RSI, MACD) בלי וויקוף ובלי און-צ'יין._", ""]
    L.append(f"**מה רואים:** תמונת המצב של הגרף היומי = {['דובי', 'נוטה לדובי', 'ניטרלי', 'נוטה לשורי', 'שורי'][b + 2]} (ציון {t.get('score', 0) * 100:+.0f} מתוך ±100). "
             f"{t.get('pos', 0)} סימנים לעלייה, {t.get('neg', 0)} לירידה, {t.get('neu', 0)} ניטרליים; {round(t.get('agree', 0) * 100)}% מהסימנים הפעילים מסכימים עם הכיוון.")
    w = wy_line(t, "יומי")
    if w:
        L += ["", w]
    top = sorted([x for x in t.get("sigs", []) if x.get("s")], key=lambda x: -abs(x["s"] * x.get("w", 1)))[:4]
    if top:
        L += ["", "**הסימנים החזקים ביותר:** " + " · ".join(f"{'▲' if x['s'] > 0 else '▼'} {x['name']} ({x.get('val', '')})" for x in top)]
    xl = ext_line(t)
    if xl:
        L += ["", xl]
    if veto:
        L += ["", "**הגרף השבועי:** " + veto]
    if lv:
        L += ["", f"**רמות:** תמיכה {usd(lv.get('sup'))}" + (f" ואחריה {usd(lv.get('sup2'))}" if lv.get("sup2") else "") + f" · התנגדות {usd(lv.get('res'))}" + (f" ואחריה {usd(lv.get('res2'))}" if lv.get("res2") else "") + "."]
        L += ["", "**מה מבטל את המסקנה:** " + (f"סגירה יומית מעל {usd(lv.get('res'))}." if d < 0 else f"סגירה יומית מתחת ל-{usd(lv.get('sup'))}." if d > 0 else f"פריצה בסגירה יומית של {usd(lv.get('sup'))} או {usd(lv.get('res'))} תקבע את הכיוון.")]
    wy = t.get("wy") or {}
    scen = ""
    if wy.get("phase") == "B":
        scen = f"המחיר בתוך הטווח (שלב B): לא לרדוף. התרחיש השורי — Spring: שבירה רגעית של {usd(wy.get('sup'))} וחזרה פנימה, ואז Test בנפח נמוך. התרחיש הדובי — Upthrust: פריצת שווא מעל {usd(wy.get('res'))} וחזרה מתחת."
    elif wy.get("ev") in ("spring", "sos", "lps"):
        scen = "האירוע האחרון שורי לפי וויקוף. הכניסה הקלאסית היא בתיקון (Test/LPS) שמחזיק מעל השפל או מעל נקודת הפריצה."
    elif wy.get("ev") in ("ut", "sow", "lpsy"):
        scen = "האירוע האחרון דובי לפי וויקוף. עליות חזרה לנקודת השבירה (LPSY) הן לרוב הזדמנות מכירה, לא קנייה."
    if scen:
        L += ["", "**התרחיש לפי וויקוף:** " + scen]
    wb = 1 if wy.get("ev") in ("spring", "sos", "lps") else -1 if wy.get("ev") in ("ut", "sow", "lpsy") else 0
    if wb and d and wb != d:
        L += ["", "**⚠ סתירה:** וויקוף מראה אירוע " + ("שורי" if wb > 0 else "דובי") + " בזמן שרוב הסימנים " + ("דוביים" if d < 0 else "שוריים")
              + ". וויקוף מקדים את הממוצעים, ולכן זה רגע לשים לב: " + (f"אם ה-Test יחזיק מעל {usd(wy.get('sup'))}, הכיוון היומי צפוי להתהפך לעלייה; שבירה מתחת לשפל מבטלת את ה-Spring." if wb > 0 else f"אם המחיר ייכשל שוב מתחת ל-{usd(wy.get('res'))}, הכיוון היומי צפוי להתהפך לירידה.")]
    L.append("")
    return {"lines": L, "dir": d, "conf": c, "lv": lv}


# ---------------------------------------------------------------- 3. execution (4H) with daily veto, GO / WAIT / NO-GO
DERIV = ("fund", "oi", "taker", "lsr", "liq", "netflow")


def h4_view(S, dd):
    t = T(S, "h4") or {}
    b, c = t.get("bias", 0), t.get("conf", 0)
    d = sgn(b) if c > 0 or abs(b) == 2 else 0
    lv, wy = t.get("lv") or {}, t.get("wy") or {}
    aligned = d != 0 and d == dd
    against = d != 0 and dd != 0 and d != dd
    ev = wy.get("ev")
    sq, ms, ad = sig(t, "sqz"), sig(t, "ms"), sig(t, "adx")
    # extra triggers (2026-12-10): a squeeze that fired in the daily direction, or a fresh BOS / CHoCH in that direction
    trig_up = bool(sq and sq.get("val") == "FIRED" and sq.get("s", 0) > 0) or bool(ms and ms.get("s", 0) >= 2)
    trig_dn = bool(sq and sq.get("val") == "FIRED" and sq.get("s", 0) < 0) or bool(ms and ms.get("s", 0) <= -2)
    try:
        ranging = ad is not None and float(ad.get("val")) < 20
    except (TypeError, ValueError):
        ranging = False
    # back-test 2026-12-10 (tools/backtest_ind_report.txt): on 4H a fired squeeze, a CHoCH and the ADX had NO edge (≈50%),
    # so they are shown as context only and do not turn a verdict into GO or WAIT
    trig_up = trig_dn = ranging = False
    setup_long = aligned and d > 0 and (ev in ("spring", "sos", "lps") or wy.get("phase") in ("C", "D"))
    setup_short = aligned and d < 0 and (ev in ("ut", "sow", "lpsy") or wy.get("phase") in ("C", "D"))
    if (setup_long or setup_short) and ranging and not (trig_up or trig_dn):
        setup_long = setup_short = False
        verdict = "WAIT — יש הסכמה עם היומי, אבל ADX מתחת ל-20 (דשדוש): פריצות נוטות להיכשל, מחכים לשבירת מבנה או לשחרור סחיטה"
    elif setup_long or setup_short:
        verdict = "GO — יש הסכמה בין 4 השעות ליומי ואירוע שתומך (וויקוף" + (", סחיטה שהשתחררה" if (sq and sq.get("val") == "FIRED") else "") + (", שבירת מבנה" if ms and abs(ms.get("s", 0)) >= 2 else "") + ")"
    elif aligned:
        verdict = "WAIT — הכיוון מסכים עם היומי, אבל אין עדיין אירוע כניסה (Spring/LPS או UT/LPSY)"
    else:
        verdict = "NO-GO — אין הסכמה בין 4 השעות ליומי" if against else "NO-GO — אין כיוון ברור ב-4 שעות"
    L = [f"### ⏱ 4 שעות (הימים הקרובים, לתזמון בלבד): {DIRN[d] if not against else 'תיקון נגד היומי'} · ביטחון {CONFN[c]}", ""]
    L.append(f"**מה רואים:** תמונת 4 השעות = {['דובי', 'נוטה לדובי', 'ניטרלי', 'נוטה לשורי', 'שורי'][b + 2]} (ציון {t.get('score', 0) * 100:+.0f}), "
             f"{t.get('pos', 0)} סימנים לעלייה, {t.get('neg', 0)} לירידה.")
    w = wy_line(t, "4 שעות")
    if w:
        L += ["", w]
    der = [x for x in t.get("sigs", []) if x.get("id", "").startswith(DERIV)]
    if der:
        L += ["", "**חוזים ומינוף (Binance, או Gate.io כש-Binance חסום בהרצה האוטומטית):** " + " · ".join(f"{'▲' if x['s'] > 0 else '▼' if x['s'] < 0 else '•'} {x['name']}: {x.get('val', '')}" for x in der)]
    xl = ext_line(t)
    if xl:
        L += ["", xl]
    if against:
        L += ["", f"**היחס ליומי:** 4 השעות {('עולה' if d > 0 else 'יורד')} בזמן שהיומי {('יורד' if dd < 0 else 'עולה')}. "
              + ("זה תיקון בתוך מגמת ירידה: מקום שבו מוכרים נוטים לחזור, בדרך כלל ליד ההתנגדות " + usd(lv.get('res')) + "." if dd < 0 else "זו ירידה בתוך מגמת עלייה: לרוב מחפשים קנייה ליד התמיכה " + usd(lv.get('sup')) + ".")]
    L += ["", f"**פסיקה: {verdict}.**"]
    plan = None
    if setup_long or setup_short:
        a = lv.get("atr") or 0
        if setup_long:
            stop, entry, tgt = (wy.get("sup") or lv.get("sup", 0)) - 0.5 * a, lv.get("sup"), lv.get("res")
        else:
            stop, entry, tgt = (wy.get("res") or lv.get("res", 0)) + 0.5 * a, lv.get("res"), lv.get("sup")
        plan = {"side": 1 if setup_long else -1, "entry": entry, "stop": stop, "tgt": tgt}  # scored by track_record.go_outcome
        L += ["", f"**תוכנית לדוגמה:** אזור כניסה ליד {usd(entry)}, סטופ מעבר לקצה הטווח ב-{usd(stop)}, יעד ראשון {usd(tgt)}. "
              "גודל פוזיציה כך שההפסד בסטופ יהיה עד 1% מהתיק."]
    elif lv:
        L += ["", f"**הרמות של 4 השעות:** תמיכה {usd(lv.get('sup'))} · התנגדות {usd(lv.get('res'))}. "
              + ("מה יהפוך את זה ל-GO: " + ("Spring או Test מעל " + usd(lv.get('sup')) + " עם CVD עולה." if dd > 0 else "Upthrust או LPSY מתחת ל-" + usd(lv.get('res')) + " עם CVD יורד." if dd < 0 else "קודם שהיומי יבחר כיוון."))]
    L += ["", "_תזכורת: בבדיקה לאחור, הכיוון של 4 השעות לבדו לא נתן יתרון — לכן הוא משמש רק לתזמון בתוך הכיוון היומי._", ""]
    return {"lines": L, "dir": d if not against else 0, "verdict": verdict, "conf": c, "plan": plan}


# ---------------------------------------------------------------- alerts: map to layer, weigh, detect direction
LONG_ITEMS = {"risk", "floors", "ronchain", "risksum", "cycle", "nupl", "mvrv", "puell", "hash", "capvol", "rloss", "etf", "dom", "wclose", "liq", "m2", "dxy", "stables", "btcgold"}


RANK = {"דובי": -2, "נוטה לדובי": -1, "ניטרלי": 0, "נוטה לשורי": 1, "שורי": 2}


def alert_dir(t):
    m2 = re.search(r'מ"([^"]+)" ל"([^"]+)"', t)  # a state change: direction = improving or worsening
    if m2 and m2.group(1) in RANK and m2.group(2) in RANK:
        return sgn(RANK[m2.group(2)] - RANK[m2.group(1)])
    m = re.search(r'ל"([^"]+)"\s*$', t)
    w = m.group(1) if m else t
    if re.search(r"שורי|↑|⬆|עלייה|חזר מעל|פרץ מעל|מעל", w):
        return 1
    if re.search(r"דובי|↓|⬇|ירידה|ירד מתחת|נשבר|מתחת", w):
        return -1
    return 0


def alerts_view(al, TIER, layers):
    rows = {"short": [], "mid": [], "long": [], "macro": []}
    for q in al:
        t, it = q.get("title", ""), q.get("item", "")
        if it == "macrocal":
            rows["macro"].append(q)
            continue
        if t and not t.startswith(("BTC", "⭐", "סיכון ביטקוין", "המחיר", "ביטקוין")) and re.match(r"^[A-Z]{2,6} ·", t):
            continue  # another coin
        lay = "short" if it == "bias4h" or "4 שעות" in t else "mid" if it == "biasd" and "יומי" in t else "long"
        rows[lay].append(q)
    L = []
    for k, name in (("long", "מחזור וערך"), ("mid", "יומי"), ("short", "4 שעות")):
        if not rows[k]:
            continue
        sc = sum(alert_dir(q.get("title", "")) * (2 if TIER.get(q.get("item"), 2) == 1 else 1) for q in rows[k])
        cur = layers.get(k, 0)
        agree = "מסכימות עם המסקנה" if sgn(sc) == cur and sc else "סותרות את המסקנה — שים לב" if sc and cur and sgn(sc) != cur else "מעורבות"
        L.append(f"- **{name}:** {len(rows[k])} התראות ({agree}). " + " · ".join(("⭐ " if TIER.get(q.get('item'), 2) == 1 else "") + ("▲ " if alert_dir(q.get('title', '')) > 0 else "▼ " if alert_dir(q.get('title', '')) < 0 else "• ") + q.get("title", "") for q in rows[k][-4:]))
    return L, rows["macro"]


def macro_view(mac, now_ms=None):
    """Macro events to keep in mind: from the official calendar (data/macro_calendar.json, Fed + BLS) for the next 2 days and
    the last day, plus the macro alerts of the period (which carry the published value). Only NOTED — they do not change
    the conclusion (volatility rises, direction is not predictable)."""
    import datetime as _dt
    import json as _json
    import os as _os
    NM = {"cpi": "מדד המחירים לצרכן בארה\"ב (CPI)", "fomc": "החלטת הריבית של הפד (FOMC)", "jobs": "דוח התעסוקה בארה\"ב"}
    rows = []
    try:
        cal = _json.load(open(_os.path.join(_os.path.dirname(_os.path.dirname(_os.path.abspath(__file__))), "data", "macro_calendar.json"), encoding="utf-8"))
        now = _dt.datetime.fromtimestamp((now_ms or 0) / 1000, _dt.timezone.utc) if now_ms else _dt.datetime.now(_dt.timezone.utc)
        from zoneinfo import ZoneInfo
        il = ZoneInfo("Asia/Jerusalem")
        for e in cal.get("events", []):
            at = _dt.datetime.fromisoformat(e["at"].replace("Z", "+00:00"))
            h = (at - now).total_seconds() / 3600
            if -24 <= h <= 48:
                when = at.astimezone(il).strftime("%d.%m %H:%M")
                rows.append(f"- {NM.get(e['type'], e['type'])} — {when} (שעון ישראל)" + (" — **היום**" if 0 <= h <= 18 else " — כבר פורסם; הנתון בדף תמונת המצב" if h < 0 else ""))
    except Exception:  # noqa: BLE001
        pass
    for q in (mac or [])[-3:]:
        t = q.get("title", "")
        if not any(x in t for x in ("פורסם", "הנתון", "%")):
            continue
        rows.append(f"- {t} — {q.get('body', '').splitlines()[0] if q.get('body') else ''}")
    if not rows:
        return []
    return (["**📆 אירועי מאקרו להתחשבות:**"] + rows +
            ["ביום פרסום של CPI, החלטת ריבית או דוח תעסוקה צפויה תנודתיות חדה. המחקר מראה שהכיוון של התגובה לא צפוי מראש, ולכן זה לא משנה את המסקנה — רק מומלץ להקטין סיכון בעסקאות קצרות סביב שעת הפרסום, ולבדוק אחריו אם המחיר פרץ רמה מהרמות שלמעלה.", ""])


def funding_view(fd):
    """Funding across the exchanges that answer GitHub (scripts/market_py.funding_py). Noted only. Moshe 2026-12-10."""
    if not fd or not fd.get("rows") or fd.get("avg") is None:
        return []
    a = fd["avg"]
    f = lambda v: f"{v:+.4f}%"  # noqa: E731
    return ["**💰 מימון (Funding) בבורסות — להתחשבות:** " + " · ".join(f"{r['ex']} {f(r['r8'])}" for r in sorted(fd["rows"], key=lambda r: -r["oi"]))
            + f" — משוקלל לפי Open Interest: **{f(a)} ל-8 שעות** ({a * 3 * 365:+.1f}% בשנה). "
            + ("השורטים משלמים ללונגים — צפיפות בשורט, דלק לסחיטה אם המחיר מפסיק לרדת." if a < 0 else "הלונגים משלמים הרבה — שוק מחומם, סיכון לניעור לונגים." if a > 0.03 else "מימון נמוך מהרגיל — השוק זהיר." if a < 0.005 else "בטווח הרגיל (כ-+0.01%).")
            + " _(Binance, Bybit ו-OKX חסומים בהרצה האוטומטית; התמונה המלאה, כולל הסוחרים הגדולים מול הקהל: [באתר](https://gagula22.github.io/btc-charts/liq.html#funding))_", ""]


def odds_view(od):
    """Polymarket odds (scripts/market_py.polymarket_py): central-bank decisions and Bitcoin's monthly ladder. Noted only —
    a crowd forecast with real money, not a signal of ours. Moshe 2026-12-10."""
    import datetime as _dt
    import re as _re
    if not od or (not od.get("banks") and not od.get("btc")):
        return []
    from zoneinfo import ZoneInfo
    il = ZoneInfo("Asia/Jerusalem")
    def lab(g):
        m = _re.match(r"^(\d+)(\+?) bps (decrease|increase)$", g, _re.I)
        if m:
            return ("הורדה של " if m.group(3).lower() == "decrease" else "העלאה של ") + f"{int(m.group(1)) / 100:g}%" + (" ומעלה" if m.group(2) else "")
        return "ללא שינוי" if g.lower() == "no change" else g
    L = ["**🎲 סיכויי השוק (Polymarket) — להתחשבות:**"]
    for b in od.get("banks", []):
        L.append(f"- החלטת הריבית של {b['bank']} ({_dt.datetime.fromtimestamp(b['end'] / 1000, il).strftime('%d.%m')}): הסבירה ביותר — **{lab(b['top'])}** ({b['p'] * 100:.0f}%).")
    c = od.get("btc")
    if c:
        per = {"January": "ינואר", "February": "פברואר", "March": "מרץ", "April": "אפריל", "May": "מאי", "June": "יוני", "July": "יולי", "August": "אוגוסט", "September": "ספטמבר", "October": "אוקטובר", "November": "נובמבר", "December": "דצמבר"}.get(c["title"].split()[-1].rstrip("?"), "")
        parts = []
        if c.get("u1"):
            parts.append(f"לגעת ב-${c['u1'][0]:,.0f} למעלה: {c['u1'][1] * 100:.0f}%")
        if c.get("d1"):
            parts.append(f"לרדת ל-${c['d1'][0]:,.0f}: {c['d1'][1] * 100:.0f}%")
        rng = " וגם ".join(x for x in [f"ירידה עד ${c['dn50']:,.0f}" if c.get("dn50") else "", f"עלייה עד ${c['up50']:,.0f}" if c.get("up50") else ""] if x)
        L.append(f"- ביטקוין בחודש {per}: " + "; ".join(parts) + "." + (f" לפי השוק סביר (מעל 50%) שנראה {rng} לפחות לרגע." if rng else ""))
    L.append("הסיכויים הם הימורים של כסף אמיתי ומגיבים מהר לחדשות, אבל גם הם טועים; מה שמזיז שוק הוא הפתעה מול הסיכוי. זה לא משנה את המסקנה. [כל הסיכויים באתר](https://gagula22.github.io/btc-charts/odds.html)")
    return L + [""]


def options_view(opt, now_ms=None):
    """Deribit options (scripts/market_py.deribit_options): the biggest and the next expiry, Max Pain, the walls, put/call
    and DVOL. Only NOTED like the macro events: Max Pain is a tendency before a big expiry, not a signal; it is not in the
    back-tests. Moshe 2026-12-10."""
    import datetime as _dt
    if not opt or not opt.get("big"):
        return []
    from zoneinfo import ZoneInfo
    il = ZoneInfo("Asia/Jerusalem")
    now = (now_ms or _dt.datetime.now(_dt.timezone.utc).timestamp() * 1000)
    P = opt["price"]
    usd = lambda v: f"${v / 1e9:.2f}B" if v >= 1e9 else f"${v / 1e6:.0f}M"  # noqa: E731
    px = lambda v: f"${v:,.0f}"  # noqa: E731
    pc = lambda v: f"{(v / P - 1) * 100:+.1f}%"  # noqa: E731
    day = lambda t: _dt.datetime.fromtimestamp(t / 1000, il).strftime("%d.%m %H:%M")  # noqa: E731
    left = lambda t: (f"בעוד {round((t - now) / 3600e3)} שעות" if t - now < 172800e3 else f"בעוד {round((t - now) / 864e5)} ימים")  # noqa: E731
    b, n, dv = opt["big"], opt["next"], opt.get("dvol")
    days = (b["t"] - now) / 864e5
    L = ["**🎯 אופציות (Deribit) — להתחשבות:**",
         f"- הפקיעה הגדולה: **{day(b['t'])}** ({left(b['t'])}) — {usd(b['usd'])} מתוך {usd(opt['total'])} פתוחים. **Max Pain {px(b['mp'])}** ({pc(b['mp'])} מהמחיר), יחס Put/Call {b['pc']:.2f}.",
         "- הקירות שלה (עד 35% מהמחיר): הימורים על ירידה (Put) ב-" + (" וב-".join(f"{px(k)} ({usd(v)})" for k, v in b["puts"]) or "—") + "; על עלייה (Call) ב-" + (" וב-".join(f"{px(k)} ({usd(v)})" for k, v in b["calls"]) or "—") + "."]
    if n and n["t"] != b["t"]:
        L.append(f"- הפקיעה הקרובה: {day(n['t'])} ({left(n['t'])}), {usd(n['usd'])}, Max Pain {px(n['mp'])}.")
    if dv:
        rel = dv["now"] / dv["avg"] if dv["avg"] else 1
        L.append(f"- DVOL (מדד הפחד): {dv['now']:.1f} — תנועה יומית צפויה של כ-{dv['now'] / 365 ** 0.5:.1f}%; " + ("גבוה מהממוצע החודשי — פחד ומרוץ לביטוח." if rel > 1.15 else "נמוך מהממוצע החודשי — שקט שלעיתים מקדים תנועה גדולה." if rel < 0.87 else "קרוב לממוצע החודשי."))
    L.append("לפני פקיעה גדולה המחיר נוטה (לא תמיד) להימשך ל-Max Pain ולהיות \"דביק\" בין הקירות, ואחריה לזוז בחדות. " + ("הפקיעה קרובה — הנטייה חזקה יותר עכשיו." if days <= 10 else "הפקיעה עוד רחוקה — כרגע זו בעיקר מפה של רמות.") + " זה לא משנה את המסקנה. [הגרף המלא באתר](https://gagula22.github.io/btc-charts/liq.html#options)")
    return L + [""]


# ---------------------------------------------------------------- track record of the engine itself
def log_and_score(clog, now_ms, p, short, mid, longd, hour=0, extra=None):
    # extra (2026-12-15): confidence per layer (cm, cs), the 4H verdict word (v), the GO plan and the cycle tier — used by
    # scripts/track_record.py to score the engine against real prices and a baseline
    clog.append({"t": now_ms, "p": p, "s": short, "m": mid, "l": longd, "h": hour, **(extra or {})})
    del clog[:-400]
    res = {}
    for k, days in (("h", 0.25), ("s", 1), ("m", 7), ("l", 30)):
        ok = n = 0
        for i, c in enumerate(clog):
            if not c.get(k):
                continue
            later = next((x for x in clog[i + 1:] if x["t"] >= c["t"] + days * 86400000), None)
            if not later:
                continue
            n += 1
            ok += 1 if sgn(later["p"] - c["p"]) == c[k] else 0
        res[k] = (ok, n)
    return res


def track_lines(res):
    nm = {"h": "שעתי (נבדק אחרי 6 שעות)", "s": "4 שעות (נבדק אחרי יום)", "m": "יומי (נבדק אחרי 7 ימים)", "l": "מחזור (נבדק אחרי 30 יום)"}
    parts = [f"{nm[k]}: {ok}/{n} ({ok / n * 100:.0f}%)" if n else f"{nm[k]}: עוד אין מספיק היסטוריה" for k, (ok, n) in res.items()]
    return ["**📈 כמה המסקנות צדקו עד עכשיו:** " + " · ".join(parts) + ". (מסקנות \"ללא כיוון\" לא נספרות.)", ""]


# ---------------------------------------------------------------- footprint of the last closed candle + the 1-hour layer
FP_HELP = ("_מה זה פוטפרינט: הנר האחרון שנסגר מפורק לרמות מחיר, ובכל רמה רואים כמה נקנה \"בשוק\" (קונים שלחצו קנה עכשיו) וכמה נמכר בשוק, "
           "מנתוני שנייה-שנייה של Binance. מזה רואים מי שלט בנר (דלתא), איפה נסחר הכי הרבה כסף (POC), איפה צד אחד \"דרס\" את השני (חוסר איזון פי 3), "
           "ואם הקרב בקצוות הוכרע. כל סיבה מקבלת ניקוד ▲/▼; הסכום קובע את הכיוון (מעל +1.5 שורי, +0.5 עד +1.5 נוטה לשורי, בין −0.5 ל-+0.5 ניטרלי, "
           "וכן הלאה למטה). הפוטפרינט מספר מה קרה בנר האחרון — הוא כלי תזמון לשעות הקרובות, לא תחזית לשבועות._")


def fp_lines(fp, tf):
    """The footprint of the last closed candle of one timeframe, with its reasons, what to expect and how it was scored."""
    r = (fp or {}).get(tf)
    if not r:
        return []
    import datetime as _dt
    from zoneinfo import ZoneInfo
    k = r["k"]
    t0 = _dt.datetime.fromtimestamp(k["t"], ZoneInfo("Asia/Jerusalem"))
    span = {"1h": "%d.%m %H:%M", "4h": "%d.%m %H:%M", "1d": "%d.%m"}[tf]
    arrow = "▲" if r["dir"] > 0 else "▼" if r["dir"] < 0 else "↔"
    L = [f"**👣 פוטפרינט של {r.get('label', 'הנר')} האחרון שנסגר ({t0.strftime(span)}): {arrow} {r['name']}** (ניקוד {r['score']:+.2f})", ""]
    L += [f"- {x}" for x in r["R"]]
    L += ["", f"**מה לצפות מהפוטפרינט:** {r['next']}", ""]
    return L


def hourly_view(h1, fp, d4, dd):
    if not h1:
        return ["### 🕐 שעתי (השעות הקרובות)", "", "_לא התקבלו נתוני הגרף השעתי מ-Binance בהרצה הזו._", ""], 0
    b, c = h1["bias"], h1["conf"]
    d = sgn(b) if c > 0 or abs(b) == 2 else 0
    up_name = ["דובי", "נוטה לדובי", "ניטרלי", "נוטה לשורי", "שורי"][b + 2]
    V = h1["votes"]
    nm = {"ma": "ממוצעים 20/50/200", "rsi": "RSI", "macd": "MACD", "obv": "OBV+CMF", "adx": "ADX", "sqz": "סחיטה", "st": "Supertrend", "ms": "מבנה שוק"}
    L = [f"### 🕐 שעתי (השעות הקרובות, לתזמון כניסה): {DIRN[d]} · ביטחון {CONFN[c]}", ""]
    L.append(f"**מה רואים:** הגרף השעתי = {up_name} (ציון {h1['score'] * 100:+.0f} מתוך ±100). המחיר {usd(h1['p'])}, "
             f"מעל {h1['ma']} מתוך 3 הממוצעים (EMA20 {usd(h1['e20'])}, EMA50 {usd(h1['e50'])}, EMA200 {usd(h1['e200'])}), RSI {h1['rsi']:.0f}. "
             f"טווח 24 השעות האחרונות: {usd(h1['lo24'])}–{usd(h1['hi24'])}.")
    L += ["", "**הסימנים:** " + " · ".join(f"{'▲' if v > 0 else '▼' if v < 0 else '•'} {nm[k]}" for k, v in V.items())]
    if h1.get("ev"):
        kind, u, ago = h1["ev"]
        L += ["", f"**מבנה שוק שעתי:** {kind} {'לעלייה' if u > 0 else 'לירידה'} לפני {ago} שעות."]
    rel = ("מסכים עם 4 השעות ועם היומי — התזמון בכיוון הגדול." if d and d == d4 == dd else
           "נגד הכיוון היומי — מהלך שעתי נגד המגמה; לרוב תיקון קצר, לא סיבה להיכנס נגד היומי." if d and dd and d != dd else
           "מסכים עם היומי אבל לא עם 4 השעות — לחכות שגם 4 השעות יתיישרו." if d and d == dd else
           "אין כיוון שעתי ברור — אין תזמון כרגע.")
    L += ["", f"**היחס לטווחים הגדולים:** {rel}"]
    L += [""] + fp_lines(fp, "1h")
    f1 = (fp or {}).get("1h") or {}
    fd1 = f1.get("dir", 0)
    why = [] if not d else (["השעתי נגד היומי"] if dd and d != dd else []) + (["הפוטפרינט של הנר השעתי האחרון בכיוון ההפוך (" + f1.get("name", "") + ")"] if fd1 and fd1 * d < 0 else []) + (["4 השעות עדיין בלי כיוון"] if not d4 else [])
    concl = ("השעתי, היומי והפוטפרינט השעתי מסכימים — אפשר לחפש כניסה בכיוון הזה ליד הרמות, עם סטופ מעבר לטווח 24 השעות" if d and d == dd and fd1 * d > 0 and d4 == d else
             "יש הסכמה חלקית: " + ", ".join(why) + ". לחכות שגם זה יתיישר לפני כניסה" if d and d == dd and why else
             "השעתי והיומי מסכימים והפוטפרינט לא סותר — כניסה רק באישור של נר שעתי נוסף בכיוון" if d and d == dd else
             "לא לפעול על השעתי לבד: " + (", ".join(why) or "הוא לא מסכים עם התמונה הגדולה") if d else
             "לחכות: אין כיוון שעתי, והתזמון יבוא משבירה של טווח 24 השעות " + f"({usd(h1['lo24'])}–{usd(h1['hi24'])}) עם פוטפרינט באותו כיוון")
    L += [f"**🧭 המסקנה לשעתי:** {concl}.", "", "_הגרף השעתי לא נבדק לאחור בנפרד; בבדיקה של 4 שעות לאינדיקטורים לא היה יתרון — לכן הוא כלי תזמון בלבד._", ""]
    return L, d


# ---------------------------------------------------------------- the whole conclusion
def conclusion(kind, al, S, TIER, clog, now_ms, mk=None):
    if not S or not S.get("tfx"):
        return ["## 🧭 המסקנה", "", "לא התקבלו נתונים מלאים מהאתר בהרצה הזו — המסקנה לא חושבה.", ""], None
    cy = cycle_view(S)
    dv = daily_view(S, cy["regime"])
    hv = h4_view(S, dv["dir"])
    longd = 1 if cy["dca"] >= 2 else -1 if cy["dca"] < 0 else 0
    al_lines, mac = alerts_view(al, TIER, {"long": longd, "mid": dv["dir"], "short": hv["dir"]})
    mk = mk or {}
    fp, h1 = mk.get("fp") or {}, mk.get("h1")
    t4 = T(S, "h4") or {}
    hl, hd = hourly_view(h1, fp, sgn(t4.get("bias", 0)) if t4.get("conf", 0) or abs(t4.get("bias", 0)) == 2 else 0, dv["dir"])
    # self-correction (Moshe 2026-12-15): the engine's own track record, scored against real prices and a baseline
    # (scripts/track_record.py). A layer with >= 20 scored calls and no edge lowers the daily confidence one step.
    try:
        tr = TR.evaluate(clog, now_ms)
    except Exception:  # noqa: BLE001  the track record must never stop the e-mail
        tr = None
    if tr and TR.weak(tr, "m") and dv["dir"]:
        dv["conf"] = max(0, dv["conf"] - 1)
        dv["lines"] = dv["lines"] + [TR.weak_note(tr, "m"), ""]
    if tr and TR.weak(tr, "s") and hv["dir"]:
        hv["lines"] = hv["lines"] + [TR.weak_note(tr, "s").replace("לכן רמת הביטחון הורדה בדרגה אחת עד שהיתרון יחזור. ", ""), ""]
    # per-term conclusion lines (Moshe 2026-12-10: a conclusion for every trading timeframe)
    f4, fd = fp.get("4h") or {}, fp.get("1d") or {}
    hv["lines"] = hv["lines"] + fp_lines(fp, "4h") + [f"**🧭 המסקנה ל-4 שעות:** {hv['verdict']}" + (f"; הפוטפרינט של הנר האחרון {f4['name']}" if f4 else "") + ".", ""]
    dv["lines"] = dv["lines"] + fp_lines(fp, "1d") + [f"**🧭 המסקנה ליומי:** {DIRN[dv['dir']]} לשבועות הקרובים (ביטחון {CONFN[dv['conf']]})" + (f"; הנר היומי האחרון בפוטפרינט: {fd['name']}" + (" — מסכים" if fd.get('dir', 0) * dv['dir'] > 0 else " — לא מסכים, לשים לב" if fd.get('dir', 0) and dv['dir'] else "") if fd else "") + ".", ""]
    extra = {"cm": dv["conf"], "cs": hv.get("conf"), "v": hv["verdict"].split(" ")[0], "dca": cy["dca"]}
    if hv.get("plan"):
        extra["plan"] = {k: round(v, 2) if isinstance(v, float) else v for k, v in hv["plan"].items()}
    res = log_and_score(clog, now_ms, S.get("p"), hv["dir"], dv["dir"], longd, hd, extra) if kind == "daily" else log_and_score(clog[:], now_ms, S.get("p"), 0, 0, 0, 0)
    try:
        tr = TR.evaluate(clog, now_ms)  # again, now including today's entry (pending) for the page
    except Exception:  # noqa: BLE001
        pass
    head = "המסקנה של היום" if kind == "daily" else "המסקנה של השבוע"
    one = (f"**בשורה אחת:** מחזור — {['מימוש הדרגתי', 'אזור אפור', 'צבירה קטנה', 'צבירה', 'צבירה מוגברת', 'צבירה מוגברת', 'צבירה כבדה'][cy['dca'] + 1]}; "
           f"יומי — {DIRN[dv['dir']]} (ביטחון {CONFN[dv['conf']]}); 4 שעות — {hv['verdict'].split(' ')[0]}" + (f"; שעתי — {DIRN[hd]}" if mk and mk.get('h1') else "") + ".")
    L = [f"## 🧭 {head}", "", one, "",
         "_איך מגיעים למסקנה: המחזור והערך (שיטת כהן) קובעים מה עושים עם כסף לטווח ארוך; המבנה היומי (וויקוף) קובע את הכיוון לשבועות; 4 השעות רק מתזמנות. כל הכללים נבדקו לאחור על 2013–2026 (ראה ANALYST.md)._", ""]
    if kind == "weekly":
        L += ["### 🌍 מחזור וערך (החודשים הקרובים)", ""] + sum(([x, ""] for x in cy["lines"]), []) + [f"**🧭 המסקנה למחזור:** {cy['verdict'].split('**', 2)[-1].strip()}", ""] + dv["lines"] + hv["lines"]
    else:
        L += hl + hv["lines"] + dv["lines"] + ["### 🌍 מחזור וערך (בקצרה)", "", cy["verdict"], ""]
    if al_lines:
        L += ["### 🔔 מה ההתראות אומרות" + (" היום" if kind == "daily" else " השבוע"), ""] + al_lines + [""]
    L += macro_view(mac, now_ms)
    L += options_view(mk.get("opt"), now_ms)
    L += funding_view(mk.get("fund"))
    L += odds_view(mk.get("odds"))
    if fp:
        L += [FP_HELP, ""]
    elif kind == "daily":
        L += ["_הפוטפרינט לא חושב בהרצה הזו (Binance לא ענה)._", ""]
    L += TR.lines(tr) if tr else track_lines(res)
    L += ["_המסקנה מחושבת אוטומטית מהנתונים באתר בזמן אמת (און-צ'יין, חוזים, מבנה המחיר והתראות). זה כלי עזר ולא ייעוץ השקעות._", ""]
    return L, tr or res
