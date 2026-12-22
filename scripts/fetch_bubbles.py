"""Data for the bubbles page (bubbles.html) that a browser cannot fetch itself (no CORS):

  data/stocks-meta.json  name, sector, industry and country of ~1,000 stocks as Nasdaq had them on 2026-12-17 (read only; Yahoo has no industry / country)
  data/stocks.json       top US stocks by market cap (list: Yahoo's screener since 2026-12-22): price, market cap, volume, % change 1H/1D/1W/1M/1Y,
                         sector + the Nasdaq Composite / S&P 500 / Dow change for the header
  data/stocks-hist.json  per stock: today's 5-minute closes and one year of daily closes (popup chart)
  data/news.json         latest headlines from public RSS feeds (crypto + stocks): title, link, source,
                         time, image and a short snippet. Only headlines and a link to the source are kept.
                         Each item also gets th / xh: the title and snippet in simple, clear Hebrew, written by a
                         model: Google Gemini when the GEMINI_API_KEY secret exists (free key from aistudio.google.com),
                         otherwise GitHub Models (workflow GITHUB_TOKEN with models: read; returned only "OK" in Dec 2026).
                         Translations are cached in data/news-he.json so every headline is translated once.

Crypto bubbles do NOT come from here: the page reads CoinGecko (markets, categories, trending) and Binance
(live prices) straight from the browser.

Called from fetch_data.py main() every 15-minute cycle; every part is wrapped so a failure never stops the
main data update. Run alone with:  python scripts/fetch_bubbles.py
"""
import hashlib
import html
import json
import os
import re
import subprocess
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "data")
BROWSER_UA = ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) "
              "Chrome/126.0 Safari/537.36")
TOP_N = 1000

# used only when no list at all can be reached (ranked by market cap at the end of 2026, roughly)
FALLBACK = ("NVDA AAPL MSFT GOOGL AMZN META AVGO TSLA BRK-B LLY JPM WMT V ORCL MA XOM NFLX COST JNJ HD PLTR ABBV "
            "BAC PG AMD CVX KO GE CSCO UNH TMUS WFC IBM PM MS GS CRM ABT AXP LIN MCD RTX DIS CAT MU T INTU PEP "
            "UBER NOW MRK TMO VZ BKNG ANET ISRG BLK GEV SCHW C QCOM TXN BA ACN AMGN LRCX SPGI ADBE AMAT NEE "
            "APH SYK BSX KLAC PGR DHR HON PFE ETN GILD COF TJX DE UNP LOW PANW ADI ADP CMCSA CRWD MDT KKR BX "
            "SHOP ARM TSM ASML SONY TM SAP NVO AZN HSBC SHEL TTE MUFG HDB RY TD UL BUD BHP RIO DELL WELL COP "
            "MO SO DUK CVS ELV CI MMC CB ICE CME MCO AON PLD AMT EQIX SBUX NKE ABNB MAR HCA VRTX REGN BMY ZTS "
            "CDNS SNPS MRVL MSTR COIN HOOD APP SNOW DASH NET").split()


def http(url, accept="application/json", tries=3, timeout=30):
    last = None
    for k in range(tries):
        try:
            req = urllib.request.Request(url, headers={
                "User-Agent": BROWSER_UA, "Accept": accept, "Accept-Language": "en-US,en;q=0.9",
                "Origin": "https://www.nasdaq.com", "Referer": "https://www.nasdaq.com/"})
            with urllib.request.urlopen(req, timeout=timeout) as r:
                return r.read()
        except Exception as e:  # noqa: BLE001
            last = e
            time.sleep(1.5 * (k + 1))
    raise RuntimeError(f"{url[:90]}: {last}")


def write(name, obj):
    path = os.path.join(DATA, name)
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(obj, f, ensure_ascii=False, separators=(",", ":"))
    os.replace(tmp, path)


def num(s):
    try:
        return float(re.sub(r"[^0-9.\-]", "", str(s)))
    except ValueError:
        return None


def r4(x):
    return None if x is None else float(f"{x:.5g}")


# ---------------- stocks ----------------
def screener():
    """Nasdaq's public screener: every US-listed stock with last price, % change and market cap."""
    raw = json.loads(http("https://api.nasdaq.com/api/screener/stocks?tableonly=true&download=true", tries=1, timeout=20))
    rows = (raw.get("data") or {}).get("rows") or []
    if len(rows) < 1000:
        raise RuntimeError(f"only {len(rows)} rows")
    out = []
    for r in rows:
        sym = (r.get("symbol") or "").strip().replace("/", "-")
        cap = num(r.get("marketCap"))
        if not sym or not cap or "^" in sym:
            continue
        nm = (r.get("name") or "").lower()
        # bonds, notes, preferred shares and warrants are listed too; the bubbles show only common stocks
        if re.search(r"\bnotes? due\b|debenture|preferred|\bwarrants?\b|\brights?\b|\bunits?\b|%", nm):
            continue
        out.append({"s": sym, "n": (r.get("name") or "").replace(" Common Stock", "").replace(" Class A", "").strip(),
                    "cap": cap, "last": num(r.get("lastsale")), "pct": num(r.get("pctchange")), "vol": num(r.get("volume")), "sec": r.get("sector") or "", "ind": r.get("industry") or "", "cty": r.get("country") or ""})
    return one_per_company(out)


def one_per_company(out, known=()):
    """the TOP_N largest, one listing per company (GOOGL/GOOG, BRK-A/BRK-B ...): keep the larger line, or the one in known"""
    out.sort(key=lambda x: -x["cap"])
    seen, uniq = {}, []
    for x in out:
        key = re.sub(r"\bclass [a-z].*$|\b(capital stock|ordinary shares|common shares|depositary shares)\b.*$", "", x["n"].lower())
        key = re.sub(r"\b(inc|corp|corporation|ltd|plc|co|company|holdings?|group|the)\b|[^a-z]", "", key)[:18]
        if key in seen:
            k = seen[key]
            if x["s"] in known and uniq[k]["s"] not in known:
                uniq[k] = x
            continue
        seen[key] = len(uniq)
        uniq.append(x)
    return uniq[:TOP_N]


US_EXCHANGES = ("NMS", "NGM", "NCM", "NYQ", "ASE", "BTS")
# Yahoo's sector names -> the names the page has used from the start (Nasdaq's), for stocks that are not in stocks-meta.json
SECTOR = {"Technology": "Technology", "Healthcare": "Health Care", "Financial Services": "Finance", "Energy": "Energy", "Industrials": "Industrials",
          "Communication Services": "Telecommunications", "Consumer Cyclical": "Consumer Discretionary", "Consumer Defensive": "Consumer Staples",
          "Basic Materials": "Basic Materials", "Real Estate": "Real Estate", "Utilities": "Utilities"}


def yahoo_rows():
    """The largest US-listed stocks from Yahoo's screener: 6 requests of 250. yfinance only handles Yahoo's cookie; the data loop
    installs nothing else, so it is installed here on first use."""
    try:
        import yfinance as yf
    except ImportError:
        subprocess.run([sys.executable, "-m", "pip", "install", "-q", "yfinance==1.9.0"], check=True, timeout=180)
        import yfinance as yf
    q = yf.EquityQuery("and", [yf.EquityQuery("eq", ["region", "us"]), yf.EquityQuery("is-in", ["exchange", *US_EXCHANGES]),
                               yf.EquityQuery("gt", ["intradaymarketcap", 2_000_000_000])])
    rows = []
    for k in range(6):
        got = yf.screen(q, offset=250 * k, size=250, sortField="intradaymarketcap", sortAsc=False).get("quotes") or []
        rows += got
        if len(got) < 250:
            break
        time.sleep(0.5)
    return rows


def yahoo_list(quotes, info, sectors):
    """quotes -> the same rows as screener(). info: stocks-meta.json {symbol: [name, sector, industry, country]}; sectors: {symbol: Yahoo sector}"""
    out, seen = [], set()
    for x in quotes:
        sym, cap, last = x.get("symbol") or "", x.get("marketCap"), x.get("regularMarketPrice")
        if not cap or not last or sym in seen or x.get("quoteType") != "EQUITY" or x.get("exchange") not in US_EXCHANGES or "-P" in sym:
            continue
        seen.add(sym)
        name, sec, ind, cty = info.get(sym) or [(x.get("longName") or x.get("shortName") or sym).strip(), SECTOR.get(sectors.get(sym), ""), "", ""]
        out.append({"s": sym, "n": name, "cap": cap, "last": last, "pct": x.get("regularMarketChangePercent"), "vol": x.get("regularMarketVolume"),
                    "sec": sec, "ind": ind, "cty": cty})
    if len(out) < 900:
        raise RuntimeError(f"only {len(out)} stocks")
    return one_per_company(out, info)


def stock_list():
    """-> (rows, source). Nasdaq's screener stopped answering GitHub's servers on 2026-12-17, so Yahoo comes first, then Nasdaq, then the
    list of the previous cycle, and only then the short fixed list (149 stocks without market cap)."""
    def from_yahoo():
        lists = load_json("stocksectors.json", {}).get("sectors") or []
        return yahoo_list(yahoo_rows(), load_json("stocks-meta.json", {}), {r[0]: s["name"] for s in lists for r in s["stocks"]})

    def from_last():
        rows = load_json("stocks.json", {}).get("rows") or []
        if len(rows) < 800:
            raise RuntimeError("the previous list is short too")
        return [{"s": r["s"], "n": r["n"], "cap": r["cap"], "last": r["p"], "pct": r["c"].get("d"), "vol": None, "sec": r["sec"], "ind": r["ind"], "cty": r["cty"]} for r in rows]

    for name, get in (("yahoo screener", from_yahoo), ("nasdaq screener", screener), ("previous list", from_last)):
        try:
            return get(), name
        except Exception as e:  # noqa: BLE001
            print(f"bubbles: {name} failed ({str(e)[:200]})", file=sys.stderr)
    return [{"s": s, "n": s, "cap": 0} for s in FALLBACK], "fixed list"


def yahoo(sym, rng, interval):
    s = urllib.request.quote(sym, safe="")
    raw = json.loads(http(f"https://query1.finance.yahoo.com/v8/finance/chart/{s}?range={rng}&interval={interval}"
                          f"&includePrePost=false", timeout=20))
    res = raw["chart"]["result"][0]
    ts = res.get("timestamp") or []
    q = (res.get("indicators") or {}).get("quote") or [{}]
    cl = q[0].get("close") or []
    vol = q[0].get("volume") or []
    pts = [(t, c) for t, c in zip(ts, cl) if c is not None]
    return res.get("meta") or {}, pts, vol


FULL_N = 200          # top stocks with intraday data (1H / 4H) refreshed every cycle
DAILY_PER_RUN = 110   # ranks 201-1000: one year of daily closes, refreshed about once a day, this many per cycle
PROFILE_PER_RUN = 25  # company profiles (description, website), refreshed about once a month


def load_json(name, default):
    try:
        with open(os.path.join(DATA, name), encoding="utf-8") as f:
            return json.load(f)
    except Exception:  # noqa: BLE001
        return default


def pct_from(closes, price, n):
    """price change against the close n sessions before the latest one"""
    if not closes:
        return None
    i = len(closes) - 1 - n
    ref = closes[i] if i >= 0 else closes[0]
    return price / ref - 1 if ref else None


def stock_full(base):
    """top stocks: 1 year of daily closes + 5 days of 5-minute bars (1H, 4H, 1D from the previous session's close)"""
    sym = base["s"]
    meta, day, _ = yahoo(sym, "1y", "1d")
    meta2, intra, vol = yahoo(sym, "5d", "5m")
    price = meta2.get("regularMarketPrice") or meta.get("regularMarketPrice")
    if not price or len(day) < 30:
        raise RuntimeError("no data")
    closes = [c for _, c in day]
    # sessions in the 5-minute data (US/Eastern day boundaries are fine at UTC-4/5 granularity for grouping)
    by_day = {}
    for t, c in intra:
        by_day.setdefault(datetime.fromtimestamp(t - 5 * 3600, timezone.utc).date(), []).append((t, c))
    days = sorted(by_day)
    today = by_day[days[-1]] if days else []
    prev = by_day[days[-2]][-1][1] if len(days) >= 2 else meta.get("chartPreviousClose")
    h1 = price / intra[-13][1] - 1 if len(intra) >= 13 else None
    h4 = price / intra[-49][1] - 1 if len(intra) >= 49 else None
    chg = {"h": h1, "h4": h4, "d": (price / prev - 1) if prev else None, "w": pct_from(closes, price, 5),
           "m": pct_from(closes, price, 21), "y": price / closes[0] - 1}
    shares = base["cap"] / base["last"] if base.get("last") else None
    cap = shares * price if shares else base["cap"]
    n_today = len(today)
    dvol = sum(v or 0 for v in vol[-n_today:]) * price if vol and n_today else None
    row = {"s": sym, "n": base["n"], "p": r4(price), "cap": round(cap), "v": round(dvol) if dvol else None,
           "sec": base.get("sec", ""), "ind": base.get("ind", ""), "cty": base.get("cty", ""),
           "ex": meta.get("exchangeName") or "", "c": {k: (None if v is None else round(v * 100, 3)) for k, v in chg.items()}}
    two = [p for d in days[-2:] for p in by_day[d]]
    hist = {"i": [[t, r4(c)] for t, c in two], "d": [[t, r4(c)] for t, c in day]}
    return row, hist


def stock_lite(base, daily):
    """ranks 201-1000: price and 1D change from the Nasdaq screener, 1W/1M/1Y from the cached daily closes"""
    price = base.get("last")
    if not price:
        return None
    closes = [c for _, c in (daily or {}).get("d", [])]
    chg = {"h": None, "h4": None, "d": base.get("pct"), "w": None, "m": None, "y": None}
    if len(closes) >= 30:
        chg.update({"w": pct_from(closes, price, 5), "m": pct_from(closes, price, 21), "y": price / closes[0] - 1})
    c = {k: (None if v is None else round(v * 100, 3)) for k, v in chg.items() if k != "d"}
    c["d"] = None if chg["d"] is None else round(chg["d"], 3)
    return {"s": base["s"], "n": base["n"], "p": r4(price), "cap": round(base["cap"]), "v": round(base["vol"] * price) if base.get("vol") else None,
            "sec": base.get("sec", ""), "ind": base.get("ind", ""), "cty": base.get("cty", ""), "ex": "", "c": c}


def nasdaq_profile(sym):
    raw = json.loads(http(f"https://api.nasdaq.com/api/company/{urllib.request.quote(sym)}/company-profile", tries=1, timeout=10))
    d = raw.get("data") or {}
    val = lambda k: ((d.get(k) or {}).get("value") or "").strip()  # noqa: E731
    desc = clean(val("CompanyDescription"), 700)
    return {"desc": desc, "web": val("CompanyUrl"), "addr": clean(val("Address"), 160), "ts": int(time.time())}


def fetch_stocks():
    base, src = stock_list()
    top, rest = base[:FULL_N], base[FULL_N:]
    rows, hist, failed = [], {}, []

    def one(b):
        try:
            return stock_full(b)
        except Exception as e:  # noqa: BLE001
            failed.append(f"{b['s']}: {e}"[:80])
            return None

    with ThreadPoolExecutor(max_workers=12) as ex:
        for res in ex.map(one, top):
            if res:
                rows.append(res[0])
                hist[res[0]["s"]] = res[1]
    if len(rows) < 20:
        raise RuntimeError(f"only {len(rows)} stocks ({failed[:3]})")

    # ranks 201-1000: refresh the oldest daily histories (at most DAILY_PER_RUN per cycle)
    dcache = load_json("stocks-daily.json", {})
    now_ts = int(time.time())
    due = sorted([b for b in rest if now_ts - (dcache.get(b["s"]) or {}).get("ts", 0) > 20 * 3600],
                 key=lambda b: (dcache.get(b["s"]) or {}).get("ts", 0))[:DAILY_PER_RUN]

    def daily(b):
        try:
            _, day, _ = yahoo(b["s"], "1y", "1d")
            return b["s"], {"ts": now_ts, "d": [[t, r4(c)] for t, c in day]}
        except Exception:  # noqa: BLE001
            return b["s"], None

    with ThreadPoolExecutor(max_workers=10) as ex:
        for sym, val in ex.map(daily, due):
            if val:
                dcache[sym] = val
    keep = {b["s"] for b in rest}
    if len(base) >= 800:
        dcache = {k: v for k, v in dcache.items() if k in keep}
    for b in rest:
        r = stock_lite(b, dcache.get(b["s"]))
        if r:
            rows.append(r)

    rows.sort(key=lambda r: -(r["cap"] or 0))
    for i, r in enumerate(rows):
        r["r"] = i + 1
    idx = {}
    for key, sym in (("IXIC", "^IXIC"), ("SPX", "^GSPC"), ("DJI", "^DJI")):
        try:
            m, _, _ = yahoo(sym, "1d", "5m")
            p, pc = m.get("regularMarketPrice"), m.get("chartPreviousClose")
            idx[key] = {"p": r4(p), "d": round((p / pc - 1) * 100, 3) if p and pc else None}
        except Exception as e:  # noqa: BLE001
            print(f"bubbles: index {sym} failed: {e}", file=sys.stderr)

    # company profiles (About tab): oldest first, about once a month each
    prof = load_json("stocks-profile.json", {})
    want = [r["s"] for r in rows]
    due_p = sorted([s for s in want if now_ts - (prof.get(s) or {}).get("ts", 0) > 30 * 86400],
                   key=lambda s: (prof.get(s) or {}).get("ts", 0))[:PROFILE_PER_RUN]
    misses = 0
    for sym in due_p:
        try:
            prof[sym] = nasdaq_profile(sym)
            misses = 0
        except Exception:  # noqa: BLE001
            prof[sym] = {**(prof.get(sym) or {}), "ts": now_ts - 29 * 86400}  # keep the old text, retry in a day
            misses += 1
            if misses >= 3:  # Nasdaq is not answering at all: do not hold up the data loop
                break
        time.sleep(0.3)
    if len(rows) >= 800:  # a short emergency list must not delete the texts of all the others
        prof = {k: v for k, v in prof.items() if k in set(want)}

    now = datetime.now(timezone.utc).isoformat(timespec="seconds")
    write("stocks.json", {"updated": now, "source": src + " + Yahoo Finance", "idx": idx, "rows": rows, "full": FULL_N,
                          "failed": len(failed)})
    # chart history in three files so a popup only loads the part it needs (by rank)
    rank = {r["s"]: r["r"] for r in rows}
    parts = [{}, {}, {}]
    for r in rows:
        k = 0 if r["r"] <= FULL_N else 1 if r["r"] <= 600 else 2
        if k == 0 and r["s"] in hist:
            parts[0][r["s"]] = hist[r["s"]]
        elif k and r["s"] in dcache:
            parts[k][r["s"]] = {"d": dcache[r["s"]]["d"]}
    for k in range(3):
        write(f"stocks-hist-{k}.json", {"updated": now, "h": parts[k]})
    write("stocks-daily.json", dcache)
    write("stocks-profile.json", prof)
    old = os.path.join(DATA, "stocks-hist.json")
    if os.path.exists(old):
        os.remove(old)
    del rank
    return len(rows)


# ---------------- news (RSS headlines) ----------------
FEEDS = {
    "crypto": [("CoinDesk", "https://www.coindesk.com/arc/outboundfeeds/rss/"),
               ("Cointelegraph", "https://cointelegraph.com/rss"),
               ("Decrypt", "https://decrypt.co/feed"),
               ("The Block", "https://www.theblock.co/rss.xml"),
               ("Bitcoin Magazine", "https://bitcoinmagazine.com/.rss/full/"),
               ("CryptoSlate", "https://cryptoslate.com/feed/")],
    "stocks": [("CNBC", "https://www.cnbc.com/id/100003114/device/rss/rss.html"),
               ("CNBC Markets", "https://www.cnbc.com/id/20910258/device/rss/rss.html"),
               ("MarketWatch", "https://feeds.content.dowjones.io/public/rss/mw_topstories"),
               ("Nasdaq", "https://www.nasdaq.com/feed/rssoutbound?category=Stocks"),
               ("Seeking Alpha", "https://seekingalpha.com/market_currents.xml"),
               ("Investing.com", "https://www.investing.com/rss/news_25.rss")],
}
NS = {"media": "http://search.yahoo.com/mrss/", "content": "http://purl.org/rss/1.0/modules/content/",
      "atom": "http://www.w3.org/2005/Atom"}


def clean(s, n=220):
    s = html.unescape(re.sub(r"<[^>]+>", " ", s or ""))
    s = re.sub(r"\s+", " ", s).strip()
    return s if len(s) <= n else s[: n - 1].rsplit(" ", 1)[0] + "…"


def parse_feed(name, url):
    root = ET.fromstring(http(url, accept="application/rss+xml, application/xml, text/xml, */*"))
    items = root.findall(".//item") or root.findall(".//atom:entry", NS)
    out = []
    for it in items[:25]:
        def tx(tag):
            e = it.find(tag, NS)
            return (e.text or "") if e is not None else ""
        title = clean(tx("title"), 200)
        link = tx("link").strip()
        if not link:
            le = it.find("atom:link", NS)
            link = le.get("href", "") if le is not None else ""
        when = tx("pubDate") or tx("atom:updated") or tx("atom:published")
        try:
            ts = int(parsedate_to_datetime(when).timestamp()) if "," in when else int(datetime.fromisoformat(when.replace("Z", "+00:00")).timestamp())
        except Exception:  # noqa: BLE001
            ts = int(time.time())
        img = ""
        for tag in ("media:content", "media:thumbnail", "enclosure"):
            e = it.find(tag, NS)
            if e is not None and (e.get("url") or "").startswith("http") and (tag != "enclosure" or "image" in (e.get("type") or "image")):
                img = e.get("url")
                break
        if not img:
            m = re.search(r'<img[^>]+src="(https?://[^"]+)"', tx("content:encoded") + tx("description"))
            img = m.group(1) if m else ""
        if title and link.startswith("http"):
            out.append({"t": title, "u": link, "src": name, "ts": ts, "img": img, "x": clean(tx("description"))})
    return out


# ---------------- Hebrew translation (GitHub Models) ----------------
GH_MODELS = "https://models.github.ai/inference/chat/completions"
TR_MODEL = os.environ.get("NEWS_TR_MODEL", "openai/gpt-4.1-mini")
TR_PROMPT = (
    "You translate financial and crypto news headlines for an Israeli trader who reads simple Hebrew. "
    "For every item write the title (t) and the snippet (x) in simple, clear, natural Hebrew that a non-expert understands. "
    "Do not translate word by word: say what happened in plain words. Keep company names, coin names and tickers in English "
    "letters (Bitcoin, Nvidia, ETF, BTC). Keep every number, amount and percentage exactly. If a term needs it, add a 2-4 word "
    "explanation in parentheses (for example: ETF (קרן סל)). Do not add facts or opinions. The snippet stays one or two short sentences. "
    "Answer with JSON only: {\"items\": [{\"i\": <index>, \"t\": \"...\", \"x\": \"...\"}]}.")


def _key(n):
    return hashlib.md5((n["u"] + "|" + n["t"]).encode("utf-8")).hexdigest()[:16]


class _NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a, **k):  # noqa: D401
        return None


def post_follow(url, body, headers, hops=4):
    """POST that keeps being a POST across redirects (urllib would turn it into a GET and drop the body)"""
    opener = urllib.request.build_opener(_NoRedirect)
    for _ in range(hops):
        req = urllib.request.Request(url, data=body, method="POST", headers=headers)
        try:
            with opener.open(req, timeout=120) as r:
                return r.read().decode("utf-8", "replace")
        except urllib.error.HTTPError as e:
            if e.code in (301, 302, 303, 307, 308) and e.headers.get("Location"):
                url = urllib.parse.urljoin(url, e.headers["Location"])
                continue
            raise
    raise RuntimeError("too many redirects")


def translate_gemini(items, key, model):
    """Google Gemini (free API key in the GEMINI_API_KEY secret): simple Hebrew, JSON answer"""
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
    body = {"systemInstruction": {"parts": [{"text": TR_PROMPT}]},
            "contents": [{"role": "user", "parts": [{"text": json.dumps({"items": items}, ensure_ascii=False)}]}],
            "generationConfig": {"temperature": 0.2, "responseMimeType": "application/json"}}
    req = urllib.request.Request(url, data=json.dumps(body).encode("utf-8"), method="POST",
                                 headers={"Content-Type": "application/json", "User-Agent": "btc-charts-news", "x-goog-api-key": key})
    try:
        with urllib.request.urlopen(req, timeout=120) as r:
            out = json.loads(r.read())
    except urllib.error.HTTPError as e:
        raise RuntimeError(f"gemini HTTP {e.code}: {e.read()[:200]!r}") from None
    txt = "".join(p.get("text", "") for p in ((out.get("candidates") or [{}])[0].get("content") or {}).get("parts", []))
    txt = re.sub(r"^```(?:json)?|```$", "", txt.strip()).strip()
    return json.loads(txt).get("items", [])


def translate_batch(batch):
    items0 = [{"i": i, "t": n["t"], "x": n.get("x", "")} for i, n in enumerate(batch)]
    gk = os.environ.get("GEMINI_API_KEY")
    if gk:
        # busy models answer 503: retry, then fall back to lighter models
        last = None
        for model in (os.environ.get("GEMINI_MODEL", "gemini-flash-latest"), "gemini-flash-lite-latest", "gemini-2.5-flash"):
            for wait in (0, 6):
                time.sleep(wait)
                try:
                    os.environ["GEMINI_MODEL_TRY"] = model
                    res = translate_gemini(items0, gk, model)
                    return {int(x["i"]): x for x in res if isinstance(x, dict) and "i" in x}
                except Exception as e:  # noqa: BLE001
                    last = e
                    print(f"bubbles: gemini {model}: {str(e)[:120]}", file=sys.stderr)
        raise RuntimeError(str(last)[:300])

    token = os.environ.get("GITHUB_TOKEN") or os.environ.get("GH_TOKEN")
    if not token:
        raise RuntimeError("no GITHUB_TOKEN")
    items = [{"i": i, "t": n["t"], "x": n.get("x", "")} for i, n in enumerate(batch)]
    last = None
    # two GitHub Models endpoints (the newer one first); both accept the workflow's GITHUB_TOKEN
    tries = [(TR_MODEL, True), (TR_MODEL, False), ("openai/gpt-4o-mini", False)]
    res = None
    for model, fmt in tries:
        payload = {"model": model, "temperature": 0.2,
                   "messages": [{"role": "system", "content": TR_PROMPT},
                                {"role": "user", "content": json.dumps({"items": items}, ensure_ascii=False)}]}
        if fmt:
            payload["response_format"] = {"type": "json_object"}
        # curl, exactly as GitHub documents the call (-L keeps the POST across redirects)
        with open("/tmp/tr-body.json", "w", encoding="utf-8") as f:
            json.dump(payload, f, ensure_ascii=False)
        cmd = ["curl", "-sS", "-L", "-X", "POST", GH_MODELS, "-H", "Accept: application/vnd.github+json",
               "-H", "Authorization: Bearer " + token, "-H", "X-GitHub-Api-Version: 2022-11-28",
               "-H", "Content-Type: application/json", "--data-binary", "@/tmp/tr-body.json", "-w", "\n%{http_code}", "-m", "120"]
        p = subprocess.run(cmd, capture_output=True, text=True)
        raw, _, code = p.stdout.rpartition("\n")
        try:
            out = json.loads(raw)
            txt = out["choices"][0]["message"]["content"].strip()
            txt = re.sub(r"^```(?:json)?|```$", "", txt).strip()
            res = json.loads(txt).get("items", [])
            break
        except Exception as e:  # noqa: BLE001
            last = f"{model} HTTP {code} ({e}): {raw[:240]!r} {p.stderr[:160]!r}"
            print("bubbles: " + last, file=sys.stderr)
    if res is None:
        raise RuntimeError(last)
    return {int(x["i"]): x for x in res if isinstance(x, dict) and "i" in x}


def add_hebrew(res, per_run=200, batch_size=15):
    path = os.path.join(DATA, "news-he.json")
    try:
        with open(path, encoding="utf-8") as f:
            cache = json.load(f)
    except Exception:  # noqa: BLE001
        cache = {}
    every = res.get("crypto", []) + res.get("stocks", [])
    todo = [n for n in every if _key(n) not in cache][:per_run]
    done = 0
    for k in range(0, len(todo), batch_size):
        batch = todo[k:k + batch_size]
        try:
            got = translate_batch(batch)
        except Exception as e:  # noqa: BLE001
            print(f"bubbles: translation failed: {str(e)[:200]}", file=sys.stderr)
            break
        for i, n in enumerate(batch):
            g = got.get(i)
            if g and g.get("t"):
                cache[_key(n)] = {"t": clean(g.get("t"), 220), "x": clean(g.get("x") or "", 300)}
                done += 1
        time.sleep(4)
    keep = {_key(n) for n in every}
    cache = {k: v for k, v in cache.items() if k in keep}
    for n in every:
        h = cache.get(_key(n))
        if h:
            n["th"] = h["t"]
            if h.get("x"):
                n["xh"] = h["x"]
    write("news-he.json", cache)
    print(f"bubbles: translated {done} new headlines, {sum(1 for n in every if 'th' in n)}/{len(every)} in Hebrew")


def fetch_news():
    res = {"updated": datetime.now(timezone.utc).isoformat(timespec="seconds")}
    total = 0
    for kind, feeds in FEEDS.items():
        items = []
        for name, url in feeds:
            try:
                items += parse_feed(name, url)
            except Exception as e:  # noqa: BLE001
                print(f"bubbles: feed {name} failed: {e}", file=sys.stderr)
        seen, uniq = set(), []
        for x in sorted(items, key=lambda x: -x["ts"]):
            k = x["t"].lower()[:70]
            if k not in seen:
                seen.add(k)
                uniq.append(x)
        res[kind] = uniq[:80]
        total += len(res[kind])
    if total < 5:
        raise RuntimeError("no headlines")
    try:
        add_hebrew(res)
    except Exception as e:  # noqa: BLE001
        print(f"bubbles: hebrew step failed: {e}", file=sys.stderr)
    write("news.json", res)
    return total


# ---------------- trending coins (the bubbles page's "Trending" button) ----------------
# Like banterbubbles: one set of ~100 coins that get the most attention right now, the same on every timeframe.
# Our public recipe: CoinGecko's trending searches (top 15) + the most active coins of the top 1,000:
# trading volume relative to market cap (turnover) and the size of the 24h move, ranked together.
CG_API = "https://api.coingecko.com/api/v3"
STABLE_SYMS = {"usdt", "usdc", "dai", "fdusd", "tusd", "usde", "usds", "pyusd", "usdd", "busd", "usd1", "rlusd", "gusd", "usdp", "frax",
               "lusd", "susde", "usdtb", "usd0", "eurc", "bfusd", "usdg", "usdf", "paxg", "xaut", "wbtc", "weth", "steth", "wsteth", "cbbtc"}


def fetch_trending():
    raw = json.loads(http(CG_API + "/search/trending"))
    search = [c["item"]["id"] for c in raw.get("coins", [])]
    rows = []
    for page in (1, 2, 3, 4):
        # the free CoinGecko API allows a few calls a minute and fetch_data.py already used some: wait and retry on 429
        for wait in (8, 25, 45):
            time.sleep(wait)
            try:
                rows += json.loads(http(CG_API + f"/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=250&page={page}&price_change_percentage=24h", tries=1))
                break
            except Exception:  # noqa: BLE001
                continue
    if len(rows) < 500:
        raise RuntimeError(f"only {len(rows)} coins from CoinGecko")
    cand = []
    for c in rows:
        sym = str(c.get("symbol") or "").lower()
        cap, vol, ch = c.get("market_cap") or 0, c.get("total_volume") or 0, c.get("price_change_percentage_24h")
        if sym in STABLE_SYMS or cap < 5e6 or ch is None or (abs(ch) < 0.5 and vol / max(cap, 1) < 0.05):
            continue
        cand.append((c["id"], vol / cap, abs(ch)))
    # percentile of turnover + percentile of the move: a coin needs both attention and movement
    by_t = {cid: i for i, (cid, _, _) in enumerate(sorted(cand, key=lambda x: x[1]))}
    by_m = {cid: i for i, (cid, _, _) in enumerate(sorted(cand, key=lambda x: x[2]))}
    n = max(len(cand), 1)
    score = sorted(cand, key=lambda x: -(by_t[x[0]] / n + by_m[x[0]] / n))
    ids, why = [], {}
    for cid in search:
        if cid not in ids:
            ids.append(cid)
            why[cid] = "search"
    for cid, _, _ in score:
        if len(ids) >= 100:
            break
        if cid not in ids:
            ids.append(cid)
            why[cid] = "active"
    write("trending.json", {"updated": datetime.now(timezone.utc).isoformat(timespec="seconds"), "ids": ids, "why": why})
    return len(ids)


def main(meta=None):
    now = datetime.now(timezone.utc).isoformat(timespec="seconds")
    if meta is not None:  # older runs wrote these into meta["sources"], which shows on the site's status line
        for k in ("bubbles_stocks", "bubbles_news", "bubbles_trending"):
            meta["sources"].pop(k, None)
    for key, fn in (("bubbles_stocks", fetch_stocks), ("bubbles_news", fetch_news), ("bubbles_trending", fetch_trending)):
        try:
            n = fn()
            print(f"ok   {key:15s} {n}")
            if meta is not None:
                meta.setdefault("bubbles", {})[key] = {"ok": True, "updated": now, "points": n}
        except Exception as e:  # noqa: BLE001
            print(f"FAIL {key:15s} {e}", file=sys.stderr)
            if meta is not None:
                prev = meta.setdefault("bubbles", {}).get(key, {})
                prev.update({"ok": False, "error": str(e)[:300], "failed_at": now})
                meta["bubbles"][key] = prev


if __name__ == "__main__":
    os.makedirs(DATA, exist_ok=True)
    main()
