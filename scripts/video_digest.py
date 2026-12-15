"""YouTube video digests (2026-12-07): a Hebrew ~4-page summary with real frames and conclusions for every new
video of the followed channels. Runs in GitHub Actions (.github/workflows/video-digest.yml), no personal computer.

How it works
  1. Reads each channel's public RSS feed (youtube.com/feeds/videos.xml) for new videos. Shorts are skipped.
  2. Gemini (Google, key in the GEMINI_API_KEY repository secret) watches the video from its YouTube link
     and writes the summary as JSON. The video itself is never downloaded.
  3. Pictures: YouTube's own published frames of the video (cover + three frames taken inside the video at
     about 25% / 50% / 75%, 1280x720, i.ytimg.com). They are passed to Gemini too, so each gets a caption.
  4. Writes videos/<id>.html (A4 print layout, RTL) + videos/index.html, commits, and opens a GitHub issue
     with the link; the body @mentions the owner so GitHub e-mails the full text (left open: closing would e-mail again).

Run: python scripts/video_digest.py                 # check the channels for new videos
     python scripts/video_digest.py VIDEO_ID [...]  # summarise specific videos (even if seen)
State: videos/state.json (seen video ids per channel). On a channel's first run its current videos are only
marked as seen, so the backlog is not summarised.
"""
import base64
import html
import json
import os
import re
import sys
import time
import urllib.error
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timezone

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "videos")
STATE = os.path.join(OUT, "state.json")
SITE = "https://gagula22.github.io/btc-charts/videos/"
CHANNELS = {
    "UCRvqjQPSeaWn-uEx-w0XOIg": "Benjamin Cowen",
    "UC7ndkZ4vViKiM7kVEgdrlZQ": "Crypto Crew University",
    "UC1CIOHN73LdHsvA3-KftnEA": "CryptoHyper",  # @CryptoHyperHQ, added 2026-12-15 (Moshe)
}
MODELS = [m for m in [os.environ.get("GEMINI_MODEL"), "gemini-3.7-flash", "gemini-2.5-flash", "gemini-2.5-pro"] if m]
UA = {"User-Agent": "btc-charts-video-digest (github.com/gagula22/btc-charts)"}
NS = {"a": "http://www.w3.org/2005/Atom", "yt": "http://www.youtube.com/xml/schemas/2015", "media": "http://search.yahoo.com/mrss/"}


def get(url, data=None, headers=None, timeout=60):
    req = urllib.request.Request(url, data=data, headers={**UA, **(headers or {})})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read()


def feed(cid):
    root = ET.fromstring(get(f"https://www.youtube.com/feeds/videos.xml?channel_id={cid}"))
    out = []
    for e in root.findall("a:entry", NS):
        vid = e.find("yt:videoId", NS).text
        title = e.find("a:title", NS).text or ""
        pub = e.find("a:published", NS).text or ""
        desc = e.find("media:group/media:description", NS)
        out.append({"id": vid, "title": title, "published": pub, "channel": CHANNELS.get(cid, cid), "cid": cid,
                    "description": (desc.text or "") if desc is not None else ""})
    return out


def is_short(v):
    if re.search(r"#\s*shorts?\b", (v["title"] + " " + v.get("description", "")[:300]).lower()):
        return True
    try:  # a Short answers on /shorts/<id>; a regular video redirects away from it
        req = urllib.request.Request(f"https://www.youtube.com/shorts/{v['id']}", headers=UA, method="HEAD")
        with urllib.request.urlopen(req, timeout=20) as r:
            return "/shorts/" in r.geturl()
    except Exception:  # noqa: BLE001
        return False


def frames(vid):
    """YouTube's published frames: cover + 3 frames from inside the video (1280x720 when available)."""
    d = os.path.join(OUT, "img", vid)
    os.makedirs(d, exist_ok=True)
    got = []
    for name, alts in (("cover", ["maxresdefault", "sddefault", "hqdefault"]), ("f1", ["maxres1", "sd1", "hq1"]),
                       ("f2", ["maxres2", "sd2", "hq2"]), ("f3", ["maxres3", "sd3", "hq3"])):
        for a in alts:
            try:
                b = get(f"https://i.ytimg.com/vi/{vid}/{a}.jpg", timeout=30)
                if len(b) > 3000:
                    with open(os.path.join(d, name + ".jpg"), "wb") as f:
                        f.write(b)
                    got.append((name, b))
                    break
            except Exception:  # noqa: BLE001
                continue
    return got


PROMPT = """You are a senior crypto-market analyst writing for an Israeli trader who reads Hebrew.
Watch the whole YouTube video and write a faithful, detailed summary IN HEBREW (natural, clear Hebrew; keep
tickers, indicator names and proper nouns in English, e.g. BTC, MVRV, 200-week SMA).
Length: about 2,400-2,800 Hebrew words in total (with the 4 pictures the summary is printed as about 8 A4 pages). Plain text only: no markdown, no ** or #.
Be concrete: price levels, dates, percentages, indicator readings and the exact claims the speaker makes.
Do not invent anything that is not in the video. Separate clearly what the speaker says from your conclusions.

You also receive 4 images: the video's cover and three frames YouTube took from inside the video (about 25%,
50% and 75% through). For each of f1, f2, f3 also return chart_boxes: the bounding box of the main chart only (the plotting area with
its axes and legend), excluding the speaker's webcam, side menus, watch lists, browser bars and page text, as
integers 0-1000 in the order [ymin, xmin, ymax, xmax] relative to the image. If a frame has no chart, return [].
For each image write a Hebrew caption (2-3 sentences): what is on screen (chart, asset,
timeframe, indicator, levels) and what the speaker is arguing around that point of the video.

Return JSON only, exactly this shape:
{
 "title_he": "Hebrew title",
 "one_line": "one-sentence Hebrew gist",
 "duration_note": "approximate length if you can tell, else empty",
 "sections": [ {"heading": "Hebrew heading", "body": "Hebrew paragraphs separated by \\n\\n", "timestamp": "mm:ss or empty", "site_chart": "id of the closest chart on our site from the list below, or empty"} ],
 "key_numbers": [ {"label": "Hebrew label", "value": "e.g. $46,500 / 0.25 / June 2026"} ],
 "image_captions": {"cover": "...", "f1": "...", "f2": "...", "f3": "..."},
 "chart_boxes": {"f1": [ymin, xmin, ymax, xmax], "f2": [...], "f3": [...]},
 "speaker_view": "Hebrew paragraph: the speaker's overall stance and outlook in his own terms",
 "conclusions": ["Hebrew conclusion bullet", "..."],
 "watch_list": ["Hebrew: what to watch next, levels / dates / signals the speaker named"],
 "risks": ["Hebrew: what would prove the speaker wrong / risks he mentioned"]
}
Use 8-11 sections in video order, each 2-4 paragraphs with the speaker's reasoning and numbers. key_numbers: 6-10. conclusions: 6-9 bullets, practical, ending with what this means for a trader
now. Add no financial-advice disclaimer (the page has one)."""


def available_models(key):
    """Models this key can use for generateContent, best video-capable first (flash before pro, newest first)."""
    try:
        j = json.loads(get("https://generativelanguage.googleapis.com/v1beta/models?pageSize=200", headers={"x-goog-api-key": key}))
    except Exception as e:  # noqa: BLE001
        print(f"list models failed: {e}", file=sys.stderr)
        return []
    names = [m["name"].split("/", 1)[1] for m in j.get("models", []) if "generateContent" in (m.get("supportedGenerationMethods") or [])]
    bad = ("lite", "image", "tts", "live", "embedding", "audio", "thinking", "learnlm", "gemma", "aqa", "robotics", "computer")
    ok = [n for n in names if n.startswith("gemini") and not any(b in n for b in bad)]
    ver = lambda n: [float(x) for x in re.findall(r"(\d+(?:\.\d+)?)", n.split("-", 2)[1] if "-" in n else "0")[:1]] or [0]
    rank = lambda n: (0 if "flash" in n else 1, -ver(n)[0], 1 if ("preview" in n or "exp" in n) else 0, len(n))
    print("models available: " + ", ".join(sorted(ok, key=rank)[:12]))
    return sorted(ok, key=rank)


def gemini(v, imgs):
    key = os.environ.get("GEMINI_API_KEY")
    if not key:
        raise RuntimeError("GEMINI_API_KEY secret is missing (Settings > Secrets and variables > Actions)")
    parts = [{"file_data": {"file_uri": f"https://www.youtube.com/watch?v={v['id']}", "mime_type": "video/*"}}]
    for name, b in imgs:
        parts += [{"text": f"Image '{name}':"}, {"inline_data": {"mime_type": "image/jpeg", "data": base64.b64encode(b).decode()}}]
    cat = site_catalog()
    cat_txt = ("\n\nCharts on our site (id | Hebrew title | English title). For EVERY section set site_chart to the id of the chart "
               "that best shows what that section discusses (same indicator or the closest one), or \"\" if none fits:\n" +
               "\n".join(f"{c[0]} | {c[1]} | {c[2]}" for c in cat)) if cat else ""
    parts.append({"text": PROMPT + f"\n\nVideo title: {v['title']}\nChannel: {v['channel']}\nPublished: {v['published']}" + cat_txt})
    body = json.dumps({"contents": [{"role": "user", "parts": parts}],
                       "generationConfig": {"temperature": 0.3, "responseMimeType": "application/json", "maxOutputTokens": 32768, "mediaResolution": "MEDIA_RESOLUTION_LOW"}}).encode()
    last = None
    models = [m for m in MODELS[:1] if os.environ.get("GEMINI_MODEL")] + [m for m in available_models(key) if m not in MODELS[:1]][:4] or MODELS
    for model in models:
        for attempt in range(3):
            try:
                raw = get(f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent", data=body,
                          headers={"Content-Type": "application/json", "x-goog-api-key": key}, timeout=600)
                j = json.loads(raw)
                txt = "".join(p.get("text", "") for p in j["candidates"][0]["content"]["parts"])
                txt = re.sub(r"^```(?:json)?\s*|\s*```$", "", txt.strip())
                out = json.loads(txt)
                out["_model"] = model
                return out
            except urllib.error.HTTPError as e:
                msg = e.read().decode(errors="replace")[:300]
                last = ((last + " | ") if last else "") + f"{model}: HTTP {e.code} {msg[:160]}"
                if e.code in (404, 400) and ("not found" in msg.lower() or "not supported" in msg.lower()):
                    break  # try the next model
                if e.code in (429, 500, 503):
                    time.sleep(30 * (attempt + 1))
                    continue
                break
            except Exception as e:  # noqa: BLE001
                last = f"{model}: {e}"
                time.sleep(10)
    raise RuntimeError("Gemini failed: " + str(last))


def crop_charts(vid, imgs, boxes):
    """Cut each in-video frame down to the chart Gemini located (box 0-1000: ymin, xmin, ymax, xmax)."""
    try:
        from PIL import Image
    except Exception:  # noqa: BLE001
        return imgs
    out = []
    for name, b in imgs:
        bx = boxes.get(name) if isinstance(boxes, dict) else None
        path = os.path.join(OUT, "img", vid, name + ".jpg")
        try:
            if bx and len(bx) == 4:
                im = Image.open(path)
                W, H = im.size
                y0, x0, y1, x1 = [max(0, min(1000, int(v))) for v in bx]
                pad = 12
                L, Tp, Rt, Bt = max(0, x0 * W // 1000 - pad), max(0, y0 * H // 1000 - pad), min(W, x1 * W // 1000 + pad), min(H, y1 * H // 1000 + pad)
                if Rt - L > W * 0.25 and Bt - Tp > H * 0.25:
                    c = im.crop((L, Tp, Rt, Bt))
                    if c.width < 1100:  # enlarge small crops for print
                        k = 1100 / c.width
                        c = c.resize((1100, int(c.height * k)), Image.LANCZOS)
                    c.convert("RGB").save(path, quality=90)
                    print(f"  cropped {name} to the chart: {c.size}")
        except Exception as e:  # noqa: BLE001
            print(f"  crop {name} failed: {e}", file=sys.stderr)
        out.append((name, b))
    return out


# ---------- a picture for every topic: the matching chart from our own site (real, current data) ----------
SITE_PORT = 8797


def _serve_repo():
    import functools
    import http.server
    import threading

    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a, **k):
            pass
    http.server.ThreadingHTTPServer.allow_reuse_address = True
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", SITE_PORT), functools.partial(Quiet, directory=ROOT))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv


async def _route(r):
    u = r.request.url
    if "/data/" in u and ("raw.githubusercontent.com" in u or "github.io" in u or "jsdelivr" in u):
        path = os.path.join(ROOT, "data", u.split("/data/")[1].split("?")[0])
        if os.path.exists(path):
            return await r.fulfill(path=path, content_type="application/json")
        return await r.fulfill(status=404, body="")
    if u.startswith(f"http://127.0.0.1:{SITE_PORT}"):
        return await r.continue_()
    return await r.abort()


_CATALOG = None


def site_catalog():
    """[(id, Hebrew title, English title)] of every chart on the site, read from the site itself."""
    global _CATALOG
    if _CATALOG is not None:
        return _CATALOG
    _CATALOG = []
    try:
        import asyncio
        from playwright.async_api import async_playwright

        async def run():
            async with async_playwright() as p:
                b = await p.chromium.launch(args=["--no-sandbox"], **({"executable_path": os.environ["CHROME"]} if os.environ.get("CHROME") else {}))
                pg = await b.new_page()
                await pg.route("**/*", _route)
                await pg.add_init_script("localStorage.setItem('btc-charts-lang','he')")
                await pg.goto(f"http://127.0.0.1:{SITE_PORT}/index.html")
                await pg.wait_for_timeout(6000)
                rows = await pg.evaluate("""(()=>{const T=window.TX||{};return [...new Set([...document.querySelectorAll('a[href^="#c-"]')].map(a=>a.getAttribute('href').slice(3)))].map(id=>[id,(T[id]&&T[id].t&&T[id].t[0])||id,(T[id]&&T[id].t&&T[id].t[1])||id])})()""")
                await b.close()
                return rows
        srv = _serve_repo()
        _CATALOG = asyncio.run(run())
        srv.shutdown()
        srv.server_close()  # free the port for the next video (2026-12-08: 'Address already in use' after the first one)
    except Exception as e:  # noqa: BLE001
        print(f"site catalogue failed: {e}", file=sys.stderr)
    return _CATALOG


def site_shots(vid, sections):
    """Screenshot our chart for every section that named one. Returns {section index: file name}."""
    want = {i: sec.get("site_chart") for i, sec in enumerate(sections) if sec.get("site_chart")}
    ids = {c[0] for c in site_catalog()}
    want = {i: c for i, c in want.items() if c in ids}
    if not want:
        return {}
    out = {}
    try:
        import asyncio
        from playwright.async_api import async_playwright

        async def run():
            async with async_playwright() as p:
                b = await p.chromium.launch(args=["--no-sandbox"], **({"executable_path": os.environ["CHROME"]} if os.environ.get("CHROME") else {}))
                pg = await b.new_page(viewport={"width": 1280, "height": 900}, device_scale_factor=1.5)
                await pg.route("**/*", _route)
                await pg.add_init_script("localStorage.setItem('btc-charts-lang','he');localStorage.setItem('btc-charts-cy-asset','BTC')")
                await pg.goto(f"http://127.0.0.1:{SITE_PORT}/index.html")
                await pg.wait_for_timeout(6000)
                done = {}
                for i, cid in want.items():
                    name = f"s{i + 1}"
                    if cid in done:  # the same chart for two topics: reuse the picture
                        out[i] = done[cid]
                        continue
                    await pg.evaluate(f"location.hash='#c-{cid}'")
                    await pg.wait_for_timeout(3500)
                    el = await pg.query_selector(".cp-frame")
                    if not el:
                        continue
                    await el.screenshot(path=os.path.join(OUT, "img", vid, name + ".png"))
                    out[i] = done[cid] = name
                await b.close()
        srv = _serve_repo()
        asyncio.run(run())
        srv.shutdown()
        srv.server_close()  # free the port for the next video (2026-12-08: 'Address already in use' after the first one)
    except Exception as e:  # noqa: BLE001
        print(f"site screenshots failed: {e}", file=sys.stderr)
    return out


def esc(s):
    return html.escape(str(s or ""))


def md(s):
    """Escape, then turn the model's **bold** into <b>."""
    return re.sub(r"\*\*(.+?)\*\*", r"<b>\1</b>", esc(s)).replace("**", "")


def paras(s):
    return "".join(f"<p>{md(p)}</p>" for p in str(s or "").split("\n\n") if p.strip())


CSS = """
@page { size: A4; margin: 16mm 15mm; }
* { box-sizing: border-box; }
body { font-family: "Rubik", "Segoe UI", Arial, sans-serif; color: #1f2937; background: #f3f4f6; margin: 0; line-height: 1.75; font-size: 15.5px; }
.doc { max-width: 210mm; margin: 24px auto; background: #fff; padding: 18mm 16mm; box-shadow: 0 2px 16px rgba(0,0,0,.08); border-radius: 6px; }
h1 { font-size: 27px; line-height: 1.3; margin: 0 0 6px; color: #111827; }
.meta { color: #6b7280; font-size: 13.5px; margin-bottom: 14px; }
.gist { background: #fff7ed; border-right: 4px solid #f97316; padding: 10px 14px; border-radius: 6px; font-weight: 500; }
h2 { font-size: 19px; margin: 22px 0 6px; color: #9a3412; border-bottom: 1px solid #fed7aa; padding-bottom: 3px; }
h2 .ts { font-size: 12.5px; color: #6b7280; font-weight: 400; margin-right: 8px; direction: ltr; unicode-bidi: isolate; }
figure { margin: 16px 0; break-inside: avoid; }
figure img { width: 100%; max-height: 330px; object-fit: contain; background: #111; border-radius: 6px; border: 1px solid #e5e7eb; display: block; }
figure.site img { background: #fff; max-height: 360px; }
figcaption { font-size: 13.5px; color: #374151; background: #f9fafb; padding: 7px 10px; border-radius: 0 0 6px 6px; }
.nums { display: grid; grid-template-columns: repeat(auto-fill, minmax(170px, 1fr)); gap: 8px; margin: 10px 0; }
.nums div { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 7px 10px; }
.nums b { display: block; font-size: 16px; direction: ltr; unicode-bidi: isolate; text-align: right; }
.nums span { font-size: 12.5px; color: #64748b; }
.concl { background: #ecfdf5; border: 1px solid #a7f3d0; border-radius: 10px; padding: 6px 18px 10px; margin-top: 22px; break-inside: avoid; }
.concl h2 { color: #065f46; border-color: #a7f3d0; }
ul { padding-right: 22px; margin: 6px 0; }
li { margin: 4px 0; }
.foot { color: #9ca3af; font-size: 12px; margin-top: 18px; border-top: 1px solid #e5e7eb; padding-top: 8px; }
a { color: #c2410c; }
.toolbar { max-width: 210mm; margin: 16px auto 0; display: flex; gap: 10px; justify-content: flex-start; }
.toolbar a, .toolbar button { background: #fff; border: 1px solid #d1d5db; border-radius: 8px; padding: 6px 12px; font: inherit; font-size: 14px; cursor: pointer; text-decoration: none; color: #111827; }
@media print { body { background: #fff; font-size: 14px; line-height: 1.7; } figure img { max-height: 80mm; } figure.site img { max-height: 62mm; } figure { margin: 10px 0; } h2 { margin-top: 14px; font-size: 17px; } .doc { box-shadow: none; margin: 0; max-width: none; padding: 0; } .toolbar { display: none; } h2 { break-after: avoid; } }
"""


def render(v, s, imgs):
    names = [n for n, _ in imgs]
    cap = s.get("image_captions") or {}
    fig = lambda n: (f'<figure><img src="img/{v["id"]}/{n}.jpg" alt=""><figcaption>{esc(cap.get(n, ""))}</figcaption></figure>' if n in names else "")
    secs = s.get("sections") or []
    # spread the three inside-the-video frames through the text in order (25% / 50% / 75%)
    slots = {max(1, round(len(secs) * k)): f for k, f in ((0.25, "f1"), (0.5, "f2"), (0.75, "f3"))}
    body, shown = [], set()
    for i, sec in enumerate(secs, 1):
        ts = f'<span class="ts">{esc(sec.get("timestamp"))}</span>' if sec.get("timestamp") else ""
        body.append(f'<h2>{esc(sec.get("heading"))}{ts}</h2>{paras(sec.get("body"))}')
        shot = (s.get("_shots") or {}).get(i - 1)
        if shot and shot in shown:  # the same chart already appeared for an earlier topic
            shot = None
        if shot:
            shown.add(shot)
            body.append(f'<figure class="site"><img src="img/{v["id"]}/{shot}.png" alt=""><figcaption>📊 הגרף המתאים מהאתר שלנו: {esc(next((c[1] for c in site_catalog() if c[0] == sec.get("site_chart")), sec.get("site_chart")))}, עם הנתונים העדכניים ביום הסיכום. זה לא צילום מתוך הסרטון. <a href="../index.html#c-{esc(sec.get("site_chart"))}">לגרף החי באתר</a></figcaption></figure>')
        if i in slots:
            body.append(fig(slots.pop(i)))
    body += [fig(f) for f in slots.values()]
    nums = "".join(f'<div><b>{esc(n.get("value"))}</b><span>{esc(n.get("label"))}</span></div>' for n in s.get("key_numbers") or [])
    li = lambda xs: "".join(f"<li>{md(x)}</li>" for x in xs or [])
    pub = v.get("published", "")[:10]
    return f"""<!DOCTYPE html>
<html lang="he" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>{esc(s.get("title_he") or v["title"])} · סיכום</title><style>{CSS}</style></head><body>
<div class="toolbar"><a href="../index.html">← גרפי ביטקוין</a><a href="./">כל הסיכומים</a><button onclick="print()">הדפסה / PDF</button><a href="https://www.youtube.com/watch?v={v['id']}" target="_blank" rel="noopener">לסרטון ביוטיוב</a></div>
<div class="doc">
<h1>{esc(s.get("title_he") or v["title"])}</h1>
<div class="meta">{esc(v["channel"])} · <bdi>{esc(v["title"])}</bdi> · פורסם {esc(pub)}{(" · " + esc(s.get("duration_note"))) if s.get("duration_note") else ""}</div>
<div class="gist">{esc(s.get("one_line"))}</div>
{fig("cover")}
{"<h2>מספרים מרכזיים מהסרטון</h2><div class='nums'>" + nums + "</div>" if nums else ""}
{''.join(body)}
<h2>העמדה של הדובר</h2>{paras(s.get("speaker_view"))}
<div class="concl"><h2>מסקנות</h2><ul>{li(s.get("conclusions"))}</ul>
{"<h2>על מה לעקוב</h2><ul>" + li(s.get("watch_list")) + "</ul>" if s.get("watch_list") else ""}
{"<h2>סיכונים ומה יוכיח שהוא טועה</h2><ul>" + li(s.get("risks")) + "</ul>" if s.get("risks") else ""}</div>
<div class="foot">הסיכום נכתב אוטומטית בידי מודל AI ({esc(s.get("_model"))}) מתוך הסרטון, והצילומים הם פריימים שיוטיוב פרסם מתוך הסרטון. ייתכנו אי-דיוקים; המקור הקובע הוא הסרטון עצמו. אינו ייעוץ השקעות. נוצר {datetime.now(timezone.utc).strftime("%d.%m.%Y %H:%M")} UTC.</div>
</div></body></html>"""


def when(x):
    """Sort key: the YouTube date, or for a requested video without one, when it was summarised (2026-12-15:
    requested videos have no published date and used to sink to the bottom of the list and be pruned first)."""
    return (x.get("published") or x.get("added") or "")[:19]


def render_index(st):
    items = sorted(st.get("done", {}).values(), key=when, reverse=True)
    rows = "".join(f'<a class="card" href="{esc(x["id"])}.html"><img src="img/{esc(x["id"])}/cover.jpg" alt=""><div><b>{esc(x.get("title_he") or x["title"])}</b>'
                   f'<em dir="ltr">{esc(x["title"])}</em><span>{esc(x["channel"])} · {esc(x.get("published", "")[:10])}</span><small>{esc(x.get("one_line", ""))}</small></div></a>' for x in items)
    return f"""<!DOCTYPE html><html lang="he" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>סיכומי סרטונים</title><style>
body {{ font-family: "Rubik","Segoe UI",Arial,sans-serif; background:#f3f4f6; margin:0; color:#1f2937; }}
main {{ max-width: 900px; margin: 24px auto; padding: 0 14px; }} h1 {{ margin: 0 0 4px; }} p.sub {{ color:#6b7280; margin:0 0 16px; }}
.card {{ display:flex; gap:14px; background:#fff; border-radius:10px; padding:10px; margin-bottom:10px; text-decoration:none; color:inherit; box-shadow:0 1px 6px rgba(0,0,0,.06); }}
.card img {{ width: 200px; height: 112px; object-fit: cover; border-radius: 6px; flex-shrink: 0; }}
.card b {{ display:block; font-size:16.5px; }} .card em {{ display:block; font-style:normal; color:#374151; font-size:14px; text-align:right; unicode-bidi:plaintext; }} .card span {{ display:block; color:#9a3412; font-size:13px; margin:2px 0; }} .card small {{ color:#4b5563; font-size:13.5px; }}
@media (max-width:600px) {{ .card {{ flex-direction:column; }} .card img {{ width:100%; height:auto; }} }}
.req {{ background:#fff7ed; border:1px solid #fed7aa; border-radius:10px; padding:10px 12px; margin:0 0 14px; }} .req input {{ width:min(420px,70%); padding:6px 8px; border:1px solid #d1d5db; border-radius:6px; direction:ltr; }} .req button {{ background:#ea580c; color:#fff; border:0; border-radius:6px; padding:7px 14px; cursor:pointer; }} .req small {{ display:block; color:#6b7280; margin-top:6px; }}
.top {{ display:flex; gap:10px; margin-bottom:10px; }} .top a {{ background:#fff; border:1px solid #e5e7eb; border-radius:8px; padding:5px 12px; text-decoration:none; color:#9a3412; font-size:14px; }}
</style></head><body><main><div class="top"><a href="../index.html">← גרפי ביטקוין</a><a href="../snapshot.html">תמונת מצב</a><a href="cowen-indicators.html">📋 האינדיקטורים של כהן מול האתר</a></div><h1>סיכומי סרטונים</h1>
<form class="req" onsubmit="return reqSum(event)"><b>🎬 לסכם סרטון אחר:</b> <input id="vurl" type="url" placeholder="הדבק כאן קישור ליוטיוב" required> <button>שלח לסיכום</button>
<small>נפתח דף בקשה בגיטהאב: לוחצים שם "Create" / "Submit new issue" (צריך להיות מחובר לגיטהאב). הסיכום מוכן אחרי כ-15–25 דקות, מופיע כאן ובפעמון 🔔, והקישור נשלח גם במייל.</small></form>
<script>function reqSum(e){{e.preventDefault();var u=document.getElementById('vurl').value.trim();if(!/youtube[.]com|youtu[.]be/.test(u)){{alert('צריך קישור של יוטיוב');return false;}}
window.open('https://github.com/gagula22/btc-charts/issues/new?title='+encodeURIComponent('סכם סרטון')+'&body='+encodeURIComponent(u),'_blank');return false;}}</script>
<p class="sub">{" · ".join(CHANNELS.values())} · כל סרטון חדש מסוכם אוטומטית: בדיקה כל שעתיים, התראה בפעמון 🔔 באתר כשיש סיכום חדש. נשמרים 30 הסיכומים האחרונים.</p>{rows or "<p>עוד אין סיכומים.</p>"}</main></body></html>"""


def notify(v, s):
    tok, repo = os.environ.get("GITHUB_TOKEN"), os.environ.get("GITHUB_REPOSITORY")
    if not tok or not repo:
        return
    url = SITE + v["id"] + ".html"
    concl = "\n".join(f"- {c}" for c in (s.get("conclusions") or [])[:6])
    body = json.dumps({"title": f"🎬 סיכום חדש: {v['channel']} · {s.get('title_he') or v['title']}",
                       "body": f"### 📄 [לסיכום המלא באתר (HTML, כ-8 עמודים עם צילומים) ›]({url})\n\n{s.get('one_line', '')}\n\n**לסיכום המלא (כ-8 עמודים, עם צילומים):** {url}\n\n**מסקנות:**\n{concl}\n\nהסרטון: https://www.youtube.com/watch?v={v['id']}\n\n(הקישור עובד אחרי כ-2 דקות, כשהאתר מתעדכן.)\n\n<sub>@" + (os.environ.get("GITHUB_REPOSITORY_OWNER") or "gagula22") + "</sub>"}).encode()
    hd = {"Authorization": "Bearer " + tok, "Accept": "application/vnd.github+json", "Content-Type": "application/json"}
    try:
        j = json.loads(get(f"https://api.github.com/repos/{repo}/issues", data=body, headers=hd))
        print("notified: issue", j.get("number"))  # left open: closing would send a second, empty "Closed" e-mail
    except Exception as e:  # noqa: BLE001
        print(f"notify failed: {e}", file=sys.stderr)


def oembed(vid):
    """Public oEmbed check: title + channel of a video id (None when it does not exist)."""
    try:
        j = json.loads(get(f"https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v={vid}&format=json", timeout=20))
        return {"id": vid, "title": j.get("title", ""), "channel": j.get("author_name", "")}
    except Exception:  # noqa: BLE001
        return None


def published_date(vid):
    """Publish date of any video from its public watch page (2026-12-16: videos requested by link, e.g. all the
    CryptoHyper ones, are not in the RSS feeds, so they had no date and the list showed "CryptoHyper ·" with nothing).
    Returns an ISO date-time string, or "" when YouTube does not answer."""
    try:
        html = get(f"https://www.youtube.com/watch?v={vid}&hl=en&bpctr=9999999999&has_verified=1",
                   headers={"Accept-Language": "en", "Cookie": "CONSENT=YES+cb; SOCS=CAI"}, timeout=20)
        html = html.decode("utf-8", "replace") if isinstance(html, bytes) else html
    except Exception:  # noqa: BLE001
        return ""
    for pat in (r'"publishDate":"([0-9]{4}-[0-9]{2}-[0-9]{2}[^"]*)"', r'"uploadDate":"([0-9]{4}-[0-9]{2}-[0-9]{2}[^"]*)"',
                r'itemprop="datePublished" content="([0-9]{4}-[0-9]{2}-[0-9]{2}[^"]*)"',
                r'itemprop="uploadDate" content="([0-9]{4}-[0-9]{2}-[0-9]{2}[^"]*)"'):
        m = re.search(pat, html)
        if m:
            return m.group(1)
    return ""


def search_dates(items):
    """Last resort for publish dates (2026-12-16: the watch page is blocked on GitHub runners and older videos fall out
    of the 15-item RSS feed): one Gemini + Google Search call for all ids. Returns {id: "YYYY-MM-DD"}; an answer is
    kept only when it is a real date between 2005 and today (callers also reject a date after the summary was made)."""
    key = os.environ.get("GEMINI_API_KEY")
    if not key or not items:
        return {}
    lines = "\n".join(f'- id {x["id"]} · channel "{x.get("channel", "")}" · title "{x.get("title", "")}"' for x in items)
    q = ("Find the exact upload date of each of these YouTube videos (https://www.youtube.com/watch?v=<id>). "
         "Use Google Search. If you cannot find a date for a video, use null - never guess.\n" + lines +
         '\nReturn JSON only: [{"id": "...", "date": "YYYY-MM-DD" or null}]')
    body = json.dumps({"contents": [{"role": "user", "parts": [{"text": q}]}], "tools": [{"google_search": {}}],
                       "generationConfig": {"temperature": 0}}).encode()
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    for model in [m for m in available_models(key)[:3] for _ in range(2)]:
        try:
            j = json.loads(get(f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent", data=body,
                               headers={"Content-Type": "application/json", "x-goog-api-key": key}, timeout=300))
            txt = "".join(p.get("text", "") for p in j["candidates"][0]["content"]["parts"])
            rows = json.loads(re.search(r"\[.*\]", txt, re.S).group(0))
            out = {}
            for r in rows:
                d = str(r.get("date") or "")
                if re.fullmatch(r"20[0-9]{2}-[01][0-9]-[0-3][0-9]", d) and "2005-01-01" <= d <= today:
                    out[str(r.get("id", ""))[-11:]] = d
            return out
        except Exception as e:  # noqa: BLE001
            print(f"search_dates via {model} failed: {e}", file=sys.stderr)
            if "429" in str(e):
                time.sleep(45)
    return {}


def backfill_dates(st):
    """Summaries saved without a publish date get it now: state (the list) and the summary page's "פורסם" line.
    First source: the followed channels' RSS feeds (exact date; CryptoHyper's early summaries were requested before
    the channel was added, 15.12). Fallback: the watch page."""
    missing = [vid for vid, x in st.get("done", {}).items() if not x.get("published")]
    if not missing:
        return 0
    from_feeds = {}
    for cid in CHANNELS:
        try:
            for x in feed(cid):
                from_feeds[x["id"]] = x.get("published", "")
        except Exception:  # noqa: BLE001
            pass
    found = {vid: (from_feeds.get(vid) or published_date(vid)) for vid in missing}
    still = [dict(st["done"][vid], id=vid) for vid in missing if not found[vid]]
    if still:
        for vid, d in search_dates(still).items():
            added = (st["done"].get(vid, {}).get("added") or "9999")[:10]
            if vid in found and d <= added:  # a video cannot be published after we summarised it
                found[vid] = d
    changed = 0
    for vid in missing:
        x = st["done"][vid]
        d = found.get(vid)
        if not d:
            print(f"no date found for {vid} — will retry on the next run")
            continue
        x["published"] = d
        page = os.path.join(OUT, vid + ".html")
        if os.path.exists(page):
            with open(page, encoding="utf-8") as f:
                h = f.read()
            h2 = re.sub(r'(<div class="meta">.*?· פורסם )(?=( · |</div>))', lambda m: m.group(1) + esc(d[:10]), h, count=1, flags=re.S)
            if h2 != h:
                with open(page, "w", encoding="utf-8") as f:
                    f.write(h2)
        changed += 1
        print(f"date for {vid}: {d[:10]}")
    if changed:
        save_state(st)
    return changed


def find_recent(cid, n):
    """The channel's last n long videos: the RSS feed (15 newest) plus older ones found by Gemini with Google Search,
    each verified with YouTube's public oEmbed (right channel, real id). Shorts are dropped."""
    name = CHANNELS.get(cid, cid)
    got, seen = [], set()
    for v in feed(cid):
        if v["id"] not in seen and not is_short(v):
            seen.add(v["id"]); got.append(v)
    if len(got) >= n:
        return got[:n]
    key = os.environ.get("GEMINI_API_KEY")
    if not key:
        return got
    q = (f"List the most recent {n + 10} long-form videos (not Shorts) published on the YouTube channel \"{name}\" "
         f"(channel id {cid}), newest first, up to today. Use Google Search. Return JSON only: "
         "[{\"id\": \"11-character YouTube video id\", \"title\": \"...\", \"date\": \"YYYY-MM-DD\"}]")
    body = json.dumps({"contents": [{"role": "user", "parts": [{"text": q}]}], "tools": [{"google_search": {}}],
                       "generationConfig": {"temperature": 0}}).encode()
    for model in [m for m in available_models(key)[:3] for _ in range(3)]:  # each model up to 3 times: Google Search grounding often answers 429 at first
        try:
            j = json.loads(get(f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent", data=body,
                               headers={"Content-Type": "application/json", "x-goog-api-key": key}, timeout=300))
            txt = "".join(p.get("text", "") for p in j["candidates"][0]["content"]["parts"])
            rows = json.loads(re.search(r"\[.*\]", txt, re.S).group(0))
            for r in rows:
                vid = str(r.get("id", ""))[-11:]
                if len(vid) != 11 or vid in seen:
                    continue
                o = oembed(vid)
                if not o or name.lower() not in o["channel"].lower():
                    continue
                v = {"id": vid, "title": o["title"], "channel": name, "cid": cid, "published": str(r.get("date", "")), "description": ""}
                if is_short(v):
                    continue
                seen.add(vid); got.append(v)
                if len(got) >= n:
                    break
            break
        except Exception as e:  # noqa: BLE001
            print(f"find_recent via {model} failed: {e}", file=sys.stderr)
            if "429" in str(e):
                time.sleep(45)
    print(f"{name}: {len(got)} recent long videos found")
    return got[:n]


def load_state():
    try:
        with open(STATE, encoding="utf-8") as f:
            return json.load(f)
    except Exception:  # noqa: BLE001
        return {"seen": {}, "done": {}}


KEEP = 30  # only the newest 30 summaries stay on the site (Moshe, 2026-12-07)


def prune(st):
    import shutil
    done = st.get("done", {})
    if len(done) <= KEEP:
        return
    order = sorted(done.values(), key=when, reverse=True)
    for x in order[KEEP:]:
        vid = x["id"]
        for path in (os.path.join(OUT, vid + ".html"), os.path.join(OUT, "data", vid + ".json")):
            if os.path.exists(path):
                os.remove(path)
        shutil.rmtree(os.path.join(OUT, "img", vid), ignore_errors=True)
        done.pop(vid, None)
        print(f"removed the oldest summary {vid}")


def save_state(st):
    os.makedirs(OUT, exist_ok=True)
    prune(st)
    with open(STATE, "w", encoding="utf-8") as f:
        json.dump(st, f, ensure_ascii=False, indent=1)
    with open(os.path.join(OUT, "index.html"), "w", encoding="utf-8") as f:
        f.write(render_index(st))


def process(v, st):
    print(f"summarising {v['id']} · {v['channel']} · {v['title']}")
    imgs = frames(v["id"])
    cache = os.path.join(OUT, "data", v["id"] + ".json")
    if RESHOOT and os.path.exists(cache):  # re-render from the stored summary (no new Gemini call)
        with open(cache, encoding="utf-8") as f:
            s = json.load(f)
    else:
        s = gemini(v, imgs)
        os.makedirs(os.path.dirname(cache), exist_ok=True)
        with open(cache, "w", encoding="utf-8") as f:
            json.dump({k: x for k, x in s.items() if k != "_shots"}, f, ensure_ascii=False)
    again = v["id"] in st["done"]
    imgs = crop_charts(v["id"], imgs, s.get("chart_boxes") or {})
    boxes = s.get("chart_boxes") or {}
    imgs = [(n, b) for n, b in imgs if n == "cover" or (isinstance(boxes, dict) and boxes.get(n))]  # frames with no chart (speaker only) are dropped
    s["_shots"] = site_shots(v["id"], s.get("sections") or [])
    with open(os.path.join(OUT, v["id"] + ".html"), "w", encoding="utf-8") as f:
        f.write(render(v, s, imgs))
    st["done"][v["id"]] = {"id": v["id"], "title": v["title"], "channel": v["channel"], "published": v.get("published", ""),
                           "title_he": s.get("title_he", ""), "one_line": s.get("one_line", ""), "model": s.get("_model"),
                           "added": datetime.now(timezone.utc).isoformat(timespec="seconds")}
    save_state(st)
    if not again:  # a re-run of an existing summary does not email again
        notify(v, s)


RESHOOT = False


def main(ids):
    global RESHOOT
    if ids[:1] == ["--ids-from-text"]:  # the /videos/ request form: print the YouTube ids found in $ISSUE_TEXT
        found = re.findall(r"(?:youtu\.be/|[?&]v=|/shorts/|/live/|/embed/)([A-Za-z0-9_-]{11})", os.environ.get("ISSUE_TEXT", ""))
        print(" ".join(dict.fromkeys(found)))
        return 0
    if ids[:1] == ["--merge-state"]:  # --merge-state FILE: union with the state on main (two runs at once must not drop a summary)
        st = load_state()
        try:
            with open(ids[1], encoding="utf-8") as f:
                other = json.load(f)
        except Exception as e:  # noqa: BLE001
            print(f"merge-state: {e}")
            return 0
        for k, v in other.get("done", {}).items():
            if k not in st.setdefault("done", {}) and os.path.exists(os.path.join(OUT, k + ".html")):
                st["done"][k] = v
        for ch, seen in other.get("seen", {}).items():
            mine = st.setdefault("seen", {}).setdefault(ch, [])
            mine.extend(x for x in seen if x not in mine)
        save_state(st)
        print(f"merge-state: {len(st['done'])} summaries")
        return 0
    if ids[:1] == ["--reshoot"]:  # --reshoot ID...: rebuild pages from videos/data/ID.json when it exists
        RESHOOT, ids = True, ids[1:]
    st = load_state()
    st.setdefault("seen", {})
    st.setdefault("done", {})
    errors = []
    if ids[:1] == ["--latest"]:  # --latest N CHANNEL_ID: summarise the channel's last N long videos (skips ones already done)
        n, cid = int(ids[1]), ids[2]
        todo = [v for v in find_recent(cid, n) if v["id"] not in st["done"]]
        print(f"{len(todo)} to summarise")
        for v in reversed(todo):  # oldest first, so the newest ends up on top
            try:
                process(v, st)
            except Exception as e:  # noqa: BLE001
                errors.append(f"{v['id']}: {e}")
            time.sleep(20)  # stay inside the free Gemini rate limits
        ids = []
        if errors:
            print("ERRORS:\n" + "\n".join(errors), file=sys.stderr)
        return 1 if errors else 0
    if ids:
        for vid in ids:
            v = next((x for cid in CHANNELS for x in feed(cid) if x["id"] == vid), None)
            if not v:  # not in the feeds: title and channel from YouTube's public oEmbed
                o = oembed(vid) or {}
                v = {"id": vid, "title": o.get("title") or vid, "channel": o.get("channel") or "YouTube",
                     "published": published_date(vid)}
                if not v["published"]:
                    v["published"] = search_dates([v]).get(vid, "")
            try:
                process(v, st)
            except Exception as e:  # noqa: BLE001
                errors.append(f"{vid}: {e}")
            if len(ids) > 1:
                time.sleep(20)  # stay inside the free Gemini rate limits
    else:
        backfill_dates(st)  # summaries that were saved without a date (requested by link) get it now
        for cid, name in CHANNELS.items():
            try:
                vids = feed(cid)
            except Exception as e:  # noqa: BLE001
                # YouTube's feed answers 503 now and then (15.12 07:56); the next run (every 2 hours) picks the videos
                # up, so this is a warning and not a failed run with an error e-mail
                print(f"warning: feed {name}: {e} — will retry on the next run", file=sys.stderr)
                continue
            seen = set(st["seen"].get(cid, []))
            first = cid not in st["seen"]
            for v in reversed(vids):  # oldest first
                if v["id"] in seen:
                    continue
                seen.add(v["id"])
                if first or is_short(v) or v["id"] in st["done"]:
                    continue
                try:
                    process(v, st)
                except Exception as e:  # noqa: BLE001
                    seen.discard(v["id"])  # retry on the next run
                    errors.append(f"{v['id']}: {e}")
            st["seen"][cid] = sorted(seen)
        save_state(st)
    if errors:
        print("ERRORS:\n" + "\n".join(errors), file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
