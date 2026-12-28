"""paper_chart.py — the chart of a paper trade, drawn from REAL Binance candles (Moshe, 2026-12-16).

One SVG per picture, in the look of Binance's light chart: white background, green #0ecb81 / red #f6465d candles, volume bars under
the price, price axis on the right with the last-price tag, an O/H/L/C header. On top of it the trade, like TradingView's long/short tool:
green profit zone (entry to target 2), red risk zone (entry to stop), lines for entry / stop / target 1 / target 2, the Wyckoff trading
range (dashed grey box with its support and resistance), the event marker, the fills and the exits. Two kinds:
  "plan"  at the moment the order is placed (the plan, drawn into the free space on the right of the last candle);
  "out"   when the trade closed (the whole story: entry, target 1, the exit, and the result).
The numbers (candles) are exactly Binance's; the picture is drawn here, it is not a screenshot of binance.com (which cannot be
captured automatically: the site blocks automated browsers and has no long/short tool).
Pure function: render(info, candles, iv_ms, iv_label) -> svg text. candles: dicts t (ms), o, h, l, c, v.
Other coins and other target names (the breakout account, 2026-12-28): info["sym"], ["src"], ["lab_tp1"], ["lab_tgt"], ["leg_names"].
"""
import datetime as dt
import math
import zoneinfo

UP, DN, INK, MUT, GRID, BLUE = "#0ecb81", "#f6465d", "#1e2329", "#707a8a", "#eaecef", "#2962ff"
TZ = zoneinfo.ZoneInfo("Asia/Jerusalem")
W, H = 1000, 580


def iso(x):
    return "⁦" + str(x) + "⁩"


def fp(p):
    if 0 < abs(p) < 1:  # cheap coins (scripts/paper_sos.py): four significant digits
        return f"{p:.{min(10, 3 - math.floor(math.log10(abs(p))))}f}"
    return f"{p:,.2f}" if p < 1000 else f"{p:,.1f}" if p < 10000 else f"{p:,.0f}" if p >= 100000 else f"{p:,.2f}"


def esc(s):
    return str(s).replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")


def nice_step(span, n=7):
    raw = span / n
    mag = 10 ** (len(str(int(raw))) - 1) if raw >= 1 else 10.0 ** math.floor(math.log10(raw))
    for m in (1, 2, 2.5, 5, 10):
        if raw <= m * mag:
            return m * mag
    return 10 * mag


def render(info, candles, iv_ms, iv_label):
    n = len(candles)
    if n < 5:
        raise ValueError("too few candles")
    side = info["side"]
    pending = info.get("t_fill") is None
    open_end = pending or info.get("t_out") is None
    pad = 26 if open_end else 5
    slots = n + pad
    t0 = candles[0]["t"]
    L, R, T = 8, 84, 46
    vol_h = 78
    pb = H - 28 - vol_h - 10
    X = lambda i: L + (i + 0.5) * (W - L - R) / slots  # noqa: E731
    idx = lambda t: (t - t0) / iv_ms  # noqa: E731
    cw = max(1.2, (W - L - R) / slots * 0.66)
    levels = [v for v in (info["entry"], info["stop"], info.get("tp1"), info["tgt"]) if v]
    hi = max([k["h"] for k in candles] + levels)
    lo = min([k["l"] for k in candles] + levels)
    m = (hi - lo) * 0.06
    hi, lo = hi + m, lo - m
    Y = lambda p: T + (1 - (p - lo) / (hi - lo)) * (pb - T)  # noqa: E731
    o = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}" style="direction:ltr;font-family:\'Segoe UI\',Heebo,Arial,sans-serif" role="img">',
         f'<title>{esc(info.get("title", "paper trade"))}</title><rect width="{W}" height="{H}" fill="#fff"/>']
    # grid and price axis
    st = nice_step(hi - lo)
    p = (int(lo / st) + 1) * st
    while p < hi:
        o.append(f'<line x1="{L}" x2="{W - R}" y1="{Y(p):.1f}" y2="{Y(p):.1f}" stroke="{GRID}"/><text x="{W - R + 8}" y="{Y(p) + 4:.1f}" font-size="11" fill="{MUT}">{fp(p)}</text>')
        p += st
    step_i = max(1, int(slots / 8))
    for i in range(0, n, step_i):
        d = dt.datetime.fromtimestamp(candles[i]["t"] / 1000, TZ)
        o.append(f'<line x1="{X(i):.1f}" x2="{X(i):.1f}" y1="{T}" y2="{pb + vol_h + 8}" stroke="#f5f6f7"/><text x="{X(i):.1f}" y="{H - 10}" font-size="11" fill="{MUT}" text-anchor="middle">{d:%d.%m %H:%M}</text>')
    # the Wyckoff range
    x_end = X(idx(info["t_out"])) + 12 if info.get("t_out") else X(slots - 1)
    if info.get("rng"):
        sup, res = info["rng"]
        xr = X(max(0, idx(info["t_sig"]) - info.get("range_n", 56) * info.get("det_ms", iv_ms) / iv_ms))
        o.append(f'<rect x="{xr:.1f}" y="{Y(res):.1f}" width="{max(0, x_end - xr):.1f}" height="{abs(Y(sup) - Y(res)):.1f}" fill="#f3f4f6" fill-opacity=".65" stroke="#9ca3af" stroke-dasharray="5 4"/>')
        o.append(f'<text x="{xr + 6:.1f}" y="{Y(res) + 14:.1f}" font-size="11" fill="#6b7280">התנגדות הטווח · {iso(fp(res))}</text><text x="{xr + 6:.1f}" y="{Y(sup) - 6:.1f}" font-size="11" fill="#6b7280">תמיכת הטווח · {iso(fp(sup))}</text>')
    # the position zones
    x0 = X(n - 1) if pending else X(idx(info["t_fill"]))
    ent = info["entry"]
    far = info["tgt"]
    o.append(f'<rect x="{x0:.1f}" y="{min(Y(ent), Y(far)):.1f}" width="{max(2, x_end - x0):.1f}" height="{abs(Y(far) - Y(ent)):.1f}" fill="{UP}" fill-opacity=".14" stroke="{UP}" stroke-opacity=".6"/>')
    o.append(f'<rect x="{x0:.1f}" y="{min(Y(ent), Y(info["stop"])):.1f}" width="{max(2, x_end - x0):.1f}" height="{abs(Y(info["stop"]) - Y(ent)):.1f}" fill="{DN}" fill-opacity=".14" stroke="{DN}" stroke-opacity=".6"/>')
    # volume + candles
    vmax = max(k["v"] for k in candles) or 1
    for i, k in enumerate(candles):
        col = UP if k["c"] >= k["o"] else DN
        x = X(i)
        vh = k["v"] / vmax * (vol_h - 6)
        o.append(f'<rect x="{x - cw / 2:.1f}" y="{pb + vol_h + 4 - vh:.1f}" width="{cw:.1f}" height="{vh:.1f}" fill="{col}" fill-opacity=".45"/>')
        o.append(f'<line x1="{x:.1f}" x2="{x:.1f}" y1="{Y(k["h"]):.1f}" y2="{Y(k["l"]):.1f}" stroke="{col}"/><rect x="{x - cw / 2:.1f}" y="{Y(max(k["o"], k["c"])):.1f}" width="{cw:.1f}" height="{max(1.1, abs(Y(k["o"]) - Y(k["c"]))):.1f}" fill="{col}"/>')
    # levels (lines, axis tags, names)
    names = [(info["tgt"], UP, f"{info.get('lab_tgt', 'יעד 2')} · {iso('%+.1fR' % info['r2'])}" if info.get("r2") is not None else "יעד 2", 1),
             (info.get("tp1"), UP, f"{info.get('lab_tp1', 'יעד 1')} · {iso('%+.1fR' % info['r1'])}" if info.get("r1") is not None else "יעד 1", 1),
             (info["entry"], BLUE, "כניסה · " + ("לונג" if side > 0 else "שורט"), 0), (info["stop"], DN, "סטופ לוס · " + iso("−1R"), 1)]
    for pr, col, label, dash in names:
        if not pr:
            continue
        y = Y(pr)
        o.append(f'<line x1="{x0:.1f}" x2="{W - R}" y1="{y:.1f}" y2="{y:.1f}" stroke="{col}" stroke-width="1.3"' + (' stroke-dasharray="6 4"' if dash else "") + '/>')
        o.append(f'<rect x="{W - R + 2}" y="{y - 9:.1f}" width="{R - 4}" height="18" rx="3" fill="{col}"/><text x="{W - R / 2}" y="{y + 4:.1f}" font-size="11" font-weight="700" fill="#fff" text-anchor="middle">{fp(pr)}</text>')
        o.append(f'<text x="{x0 + 6:.1f}" y="{y - 5:.1f}" font-size="11.5" font-weight="700" fill="{col}">{label}</text>')
    # the last price tag
    lc = candles[-1]["c"]
    lcol = UP if lc >= candles[-1]["o"] else DN
    o.append(f'<line x1="{L}" x2="{W - R}" y1="{Y(lc):.1f}" y2="{Y(lc):.1f}" stroke="{lcol}" stroke-dasharray="2 3" stroke-opacity=".7"/><rect x="{W - R + 2}" y="{Y(lc) - 9:.1f}" width="{R - 4}" height="18" rx="3" fill="{lcol}" fill-opacity=".9"/><text x="{W - R / 2}" y="{Y(lc) + 4:.1f}" font-size="11" font-weight="700" fill="#fff" text-anchor="middle">{fp(lc)}</text>')
    # markers: the event, the fill, the exits
    ev_t = info.get("ev_t")
    if ev_t and t0 <= ev_t <= candles[-1]["t"]:
        k = candles[min(n - 1, max(0, int(idx(ev_t))))]
        up = side > 0
        x, y = X(idx(ev_t)), (Y(k["l"]) + 6 if up else Y(k["h"]) - 6)
        tri = f"M{x:.1f} {y:.1f} l-6 {12 if up else -12} h12 z"
        o.append(f'<path d="{tri}" fill="{BLUE}"/><text x="{x:.1f}" y="{y + (26 if up else -16):.1f}" font-size="11.5" font-weight="700" fill="{BLUE}" text-anchor="middle">{esc(info.get("ev_label") or "אירוע")}</text>')
    if not pending:
        o.append(f'<circle cx="{X(idx(info["t_fill"])):.1f}" cy="{Y(ent):.1f}" r="5" fill="{BLUE}" stroke="#fff" stroke-width="1.5"/>')
    names_why = {"tp1": "יעד 1", "target": "יעד 2", "stop": "סטופ", "be": "יציאה בכניסה", "time": "יציאה בזמן", **info.get("leg_names", {})}
    for g in info.get("legs") or []:
        col = UP if g["why"] in ("tp1", "target") else (DN if g["why"] == "stop" else MUT)
        gx, gy = X(min(slots - 1, idx(g["t"]))), Y(g["px"])
        o.append(f'<circle cx="{gx:.1f}" cy="{gy:.1f}" r="5" fill="{col}" stroke="#fff" stroke-width="1.5"/><text x="{gx:.1f}" y="{gy - 9:.1f}" font-size="10.5" font-weight="700" fill="{col}" text-anchor="middle">{names_why.get(g["why"], g["why"])}</text>')
    # header (like Binance's top line) and the result banner
    c = candles[-1]
    o.append(f'<text x="{L + 4}" y="20" font-size="13" font-weight="700" fill="{INK}">{info.get("sym", "BTC/USDT")} · {iv_label} · {info.get("src", "Binance")}</text><text x="{L + 4}" y="37" font-size="11.5" fill="{MUT}">O {fp(c["o"])}  H {fp(c["h"])}  L {fp(c["l"])}  C <tspan fill="{lcol}">{fp(c["c"])}</tspan></text>')
    if info.get("result"):
        good = info.get("pnl", 0) >= 0
        o.append(f'<rect x="{W - R - 214}" y="8" width="210" height="36" rx="6" fill="{UP if good else DN}" fill-opacity=".92"/><text x="{W - R - 109}" y="23" font-size="12.5" font-weight="700" fill="#fff" text-anchor="middle">{esc(info["result"])}</text><text x="{W - R - 109}" y="38" font-size="11" fill="#fff" text-anchor="middle">{esc(info.get("result2", ""))}</text>')
    elif pending:
        o.append(f'<rect x="{W - R - 214}" y="8" width="210" height="36" rx="6" fill="{BLUE}" fill-opacity=".92"/><text x="{W - R - 109}" y="23" font-size="12.5" font-weight="700" fill="#fff" text-anchor="middle">תכנון: פקודה מוגבלת הוצבה</text><text x="{W - R - 109}" y="38" font-size="11" fill="#fff" text-anchor="middle">{esc(info.get("result2", ""))}</text>')
    o.append("</svg>")
    return "".join(o)
