"""Video digest (2026-12-07): a Hebrew 4-page summary of every new long video from chosen YouTube channels.

Runs in GitHub Actions (.github/workflows/video-digest.yml), so it needs nothing from Moshe's computer:
  1. reads each channel's public RSS feed (no key) and skips Shorts (their feed link is /shorts/...);
  2. asks Google Gemini (secret GEMINI_API_KEY) to watch the video straight from its YouTube URL and return
     a structured Hebrew summary (about 4 A4 pages) with conclusions;
  3. downloads the real in-video frames YouTube publishes for every video (maxres1/2/3: about 1/4, 1/2 and 3/4
     into the video, 1280x720) plus the cover, and asks Gemini to caption them;
  4. writes videos/<id>/index.html (print-ready, RTL) and the list page videos/index.html;
  5. opens a GitHub issue per new summary (GitHub emails the owner) with the link.
State: videos/state.json (ids already done). The first run marks older videos as seen and does only the newest
long video per channel (or the ids given with --video), so the backlog is not summarised all at once.

Usage: python scripts/video_digest.py [--video ID ...] [--force]
"""
import argparse
import html
import json
import os
import re
import sys
import time
import urllib.error
import urllib.request
from datetime import datetime, timezone

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "videos")
STATE = os.path.join(OUT, "state.json")
SITE = "https://gagula22.github.io/btc-charts/videos/"
CHANNELS = {
    "UCRvqjQPSeaWn-uEx-w0XOIg": "Benjamin Cowen",
    "UC7ndkZ4vViKiM7kVEgdrlZQ": "Crypto Crew University",
}
MODELS = [m for m in [os.environ.get("GEMINI_MODEL"), "gemini-2.5-flash", "gemini-flash-latest", "gemini-2.0-flash"] if m]
UA = {"User-Agent": "btc-charts-video-digest (github.com/gagula22/btc-charts)"}
FRAMES = [("maxresdefault", "תמונת השער"), ("maxres1", "בערך רבע מהסרטון"), ("maxres2", "בערך באמצע הסרטון"), ("maxres3", "בערך שלושה רבעים מהסרטון")]


def get(url, timeout=60):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=timeout) as r:
        return r.read()


def feed(cid):
    x = get(f"https://www.youtube.com/feeds/videos.xml?channel_id={cid}").decode("utf-8")
    out = []
    for e in re.findall(r"<entry>(.*?)</entry>", x, re.S):
        vid = re.search(r"<yt:videoId>(.*?)<", e).group(1)
        link = re.search(r'<link rel="alternate" href="(.*?)"', e).group(1)
        out.append({"id": vid, "title": html.unescape(re.search(r"<title>(.*?)<", e).group(1)),
                    "published": re.search(r"<published>(.*?)<", e).group(1), "channel": CHANNELS[cid],
                    "short": "/shorts/" in link})
    return out


PROMPT = """אתה אנליסט קריפטו בכיר שכותב סיכומים בעברית למשקיע ישראלי. צפה בכל הסרטון ביוטיוב (וידאו ושמע) וכתוב סיכום מקצועי.
כללים:
- עברית פשוטה וברורה. מונחים מקצועיים באנגלית בסוגריים בפעם הראשונה (למשל "סיכון (Risk)").
- היצמד רק למה שנאמר והוצג בסרטון. אל תמציא מספרים. כל מחיר, אחוז, תאריך או רמה שמופיעים בסיכום חייבים להופיע בסרטון.
- היקף: כ-1,600 עד 2,000 מילים בסך הכול (כ-4 עמודי A4 יחד עם 4 תמונות).
- ציין בכל פרק את טווח הזמן בסרטון (mm:ss).
- בסוף: "מסקנות" = מה הדובר מסיק, מה זה אומר למשקיע, ואילו תנאים יאשרו או יפריכו את התזה שלו. הבחן בין דעת הדובר לבין עובדות.
החזר JSON בלבד במבנה:
{
 "title_he": "כותרת הסרטון בעברית",
 "duration": "אורך הסרטון mm:ss",
 "one_line": "משפט אחד: מה הטענה המרכזית",
 "sections": [ {"heading": "כותרת פרק", "time": "mm:ss-mm:ss", "text": "פסקאות טקסט, מופרדות בשורה ריקה"} ],
 "key_numbers": [ {"what": "מה", "value": "ערך כפי שנאמר"} ],
 "frames": [ {"slot": "cover|q1|q2|q3", "caption": "מה כנראה מוצג בנקודה הזו בסרטון ומה ההקשר שלה (cover = תמונת השער, q1 = בערך 25% מהסרטון, q2 = בערך 50%, q3 = בערך 75%)"} ],
 "conclusions": ["מסקנה 1", "מסקנה 2"],
 "watch_for": ["מה לעקוב אחריו בהמשך לפי הסרטון"],
 "speaker_bias": "משפט קצר: האם הדובר שורי, דובי או ניטרלי, ובאיזו מידת ביטחון"
}"""


def gemini(video_id):
    key = os.environ.get("GEMINI_API_KEY")
    if not key:
        raise RuntimeError("GEMINI_API_KEY secret is missing (GitHub: Settings > Secrets and variables > Actions)")
    body = {"contents": [{"parts": [{"file_data": {"file_uri": f"https://www.youtube.com/watch?v={video_id}"}}, {"text": PROMPT}]}],
            "generationConfig": {"temperature": 0.3, "responseMimeType": "application/json", "maxOutputTokens": 16000}}
    last = None
    for model in MODELS:
        for attempt in range(3):
            req = urllib.request.Request(f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent",
                                         data=json.dumps(body).encode(), headers={"Content-Type": "application/json", "x-goog-api-key": key})
            try:
                with urllib.request.urlopen(req, timeout=600) as r:
                    j = json.loads(r.read().decode())
                txt = "".join(p.get("text", "") for p in j["candidates"][0]["content"]["parts"])
                txt = re.sub(r"^```(json)?|```$", "", txt.strip(), flags=re.M).strip()
                out = json.loads(txt)
                out["_model"] = model
                return out
            except urllib.error.HTTPError as e:
                msg = e.read().decode(errors="replace")[:300]
                last = f"{model}: HTTP {e.code} {msg}"
                if e.code in (404, 400) and "not found" in msg.lower():
                    break  # try the next model name
                if e.code in (429, 500, 503):
                    time.sleep(30 * (attempt + 1))
                    continue
                break
            except Exception as e:  # noqa: BLE001
                last = f"{model}: {e}"
                time.sleep(10)
    raise RuntimeError("Gemini failed: " + str(last)[:400])


def frames(video_id, folder):
    got = []
    for name, label in FRAMES:
        for cand in (name, name.replace("maxres", "sd") if name != "maxresdefault" else "hqdefault"):
            try:
                b = get(f"https://i.ytimg.com/vi/{video_id}/{cand}.jpg", timeout=30)
                if len(b) > 3000:
                    with open(os.path.join(folder, name + ".jpg"), "wb") as f:
                        f.write(b)
                    got.append((name, label))
                    break
            except Exception:  # noqa: BLE001
                continue
    return got


CSS = """
@page { size: A4; margin: 16mm 15mm; }
* { box-sizing: border-box; }
body { font-family: 'Assistant', 'Segoe UI', Arial, sans-serif; color: #0f172a; margin: 0; background: #f1f5f9; line-height: 1.75; font-size: 15.5px; }
.page { max-width: 860px; margin: 18px auto; background: #fff; padding: 34px 42px; border-radius: 14px; box-shadow: 0 2px 14px rgba(15,23,42,.08); }
header { border-bottom: 3px solid #f7931a; padding-bottom: 14px; margin-bottom: 18px; }
h1 { font-size: 27px; margin: 0 0 6px; line-height: 1.35; }
.meta { color: #475569; font-size: 14px; }
.meta a { color: #b45309; }
.lead { background: #fff7ed; border: 1px solid #fed7aa; border-radius: 10px; padding: 12px 16px; font-size: 16.5px; font-weight: 600; margin: 14px 0; }
h2 { font-size: 20px; margin: 26px 0 6px; color: #1e293b; }
h2 small { color: #94a3b8; font-weight: 400; font-size: 13px; margin-inline-start: 8px; direction: ltr; unicode-bidi: isolate; }
p { margin: 6px 0 10px; }
figure { margin: 18px 0; break-inside: avoid; }
figure img { width: 100%; border-radius: 10px; border: 1px solid #e2e8f0; display: block; }
figcaption { font-size: 13.5px; color: #475569; margin-top: 6px; }
figcaption b { color: #0f172a; }
table { width: 100%; border-collapse: collapse; margin: 8px 0 14px; font-size: 14.5px; }
td, th { border-bottom: 1px solid #e2e8f0; padding: 6px 8px; text-align: start; vertical-align: top; }
th { background: #f8fafc; }
.concl { background: #ecfdf5; border: 1px solid #a7f3d0; border-radius: 12px; padding: 14px 18px; margin-top: 22px; break-inside: avoid; }
.concl h2 { margin-top: 0; color: #065f46; }
.watch { background: #eff6ff; border: 1px solid #bfdbfe; border-radius: 12px; padding: 12px 18px; margin-top: 14px; break-inside: avoid; }
.watch h2 { margin-top: 0; color: #1e40af; font-size: 18px; }
.bias { margin-top: 12px; font-size: 14.5px; }
footer { color: #94a3b8; font-size: 12.5px; margin-top: 22px; border-top: 1px solid #e2e8f0; padding-top: 10px; }
.tools { max-width: 860px; margin: 12px auto 0; text-align: start; }
.tools button, .tools a { font: inherit; font-size: 14px; padding: 6px 12px; border-radius: 8px; border: 1px solid #cbd5e1; background: #fff; color: #0f172a; text-decoration: none; cursor: pointer; margin-inline-end: 6px; }
@media print { body { background: #fff; } .page { box-shadow: none; margin: 0; padding: 0; max-width: none; } .tools { display: none; } }
"""


def esc(s):
    return html.escape(str(s or ""))


def paras(t):
    return "".join(f"<p>{esc(x.strip())}</p>" for x in re.split(r"\n\s*\n", str(t or "")) if x.strip())


def render(v, s, imgs):
    caps = {f.get("slot"): f.get("caption", "") for f in s.get("frames", []) if isinstance(f, dict)}
    slot = {"maxresdefault": "cover", "maxres1": "q1", "maxres2": "q2", "maxres3": "q3"}
    figs = [f'<figure><img src="{n}.jpg" alt="{esc(lbl)}" loading="lazy"><figcaption><b>{esc(lbl)}:</b> {esc(caps.get(slot[n], ""))}</figcaption></figure>' for n, lbl in imgs]
    secs = s.get("sections", [])
    body, fi = [], 1 if figs else 0
    if figs:
        body.append(figs[0])
    for i, sec in enumerate(secs):
        body.append(f'<h2>{esc(sec.get("heading"))}<small>{esc(sec.get("time"))}</small></h2>{paras(sec.get("text"))}')
        # spread the in-video frames through the text
        if fi < len(figs) and (i + 1) >= round((fi) * len(secs) / max(1, len(figs))):
            body.append(figs[fi])
            fi += 1
    body += figs[fi:]
    nums = s.get("key_numbers") or []
    if nums:
        body.append('<h2>מספרים ורמות שהוזכרו</h2><table><tr><th>מה</th><th>ערך (כפי שנאמר בסרטון)</th></tr>' +
                    "".join(f"<tr><td>{esc(n.get('what'))}</td><td><bdi>{esc(n.get('value'))}</bdi></td></tr>" for n in nums if isinstance(n, dict)) + "</table>")
    concl = "".join(f"<li>{esc(c)}</li>" for c in s.get("conclusions", []))
    watch = "".join(f"<li>{esc(c)}</li>" for c in s.get("watch_for", []))
    pub = v.get("published", "")[:10]
    return f"""<!DOCTYPE html>
<html lang="he" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>{esc(s.get('title_he') or v['title'])} · סיכום</title><style>{CSS}</style></head><body>
<div class="tools"><button onclick="print()">הדפסה / שמירה כ-PDF</button><a href="./../">כל הסיכומים</a></div>
<div class="page">
<header><h1>{esc(s.get('title_he') or v['title'])}</h1>
<div class="meta">{esc(v['channel'])} · פורסם {esc(pub)} · אורך {esc(s.get('duration', ''))} · <a href="https://www.youtube.com/watch?v={v['id']}" target="_blank" rel="noopener">לצפייה ביוטיוב</a><br>
<span dir="ltr">{esc(v['title'])}</span></div></header>
<div class="lead">{esc(s.get('one_line'))}</div>
{''.join(body)}
<div class="concl"><h2>מסקנות</h2><ul>{concl}</ul><div class="bias"><b>עמדת הדובר:</b> {esc(s.get('speaker_bias'))}</div></div>
{f'<div class="watch"><h2>על מה לעקוב בהמשך</h2><ul>{watch}</ul></div>' if watch else ''}
<footer>הסיכום נוצר אוטומטית על ידי Google Gemini ({esc(s.get('_model'))}) מתוך הסרטון, ב-{datetime.now(timezone.utc).strftime('%d.%m.%Y %H:%M')} UTC. התמונות הן פריימים אמיתיים מתוך הסרטון שיוטיוב מפרסם (תמונת שער ושלוש נקודות בסרטון). זהו סיכום של דעת הדובר, לא ייעוץ השקעות, ויכולות להיות בו טעויות: בדקו מול הסרטון לפני החלטה.</footer>
</div></body></html>"""


def index_page(state):
    rows = sorted(state.get("done", {}).values(), key=lambda x: x.get("published", ""), reverse=True)
    items = "".join(f'<tr><td>{esc(r.get("published", "")[:10])}</td><td>{esc(r.get("channel"))}</td><td><a href="{r["id"]}/">{esc(r.get("title_he") or r.get("title"))}</a><br><small dir="ltr">{esc(r.get("title"))}</small></td></tr>' for r in rows)
    return f"""<!DOCTYPE html><html lang="he" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>סיכומי סרטונים</title><style>{CSS} td small {{ color:#64748b; }}</style></head><body><div class="page">
<header><h1>סיכומי סרטונים</h1><div class="meta">כל סרטון חדש (לא Shorts) בערוצים: {esc(', '.join(CHANNELS.values()))}. נבדק כל שעתיים, אוטומטית.</div></header>
<table><tr><th>תאריך</th><th>ערוץ</th><th>סרטון</th></tr>{items}</table>
<footer>עודכן {datetime.now(timezone.utc).strftime('%d.%m.%Y %H:%M')} UTC</footer></div></body></html>"""


def gh_issue(title, body):
    tok, repo = os.environ.get("GITHUB_TOKEN"), os.environ.get("GITHUB_REPOSITORY")
    if not tok or not repo:
        return
    req = urllib.request.Request(f"https://api.github.com/repos/{repo}/issues", method="POST", data=json.dumps({"title": title, "body": body}).encode(),
                                 headers={"Authorization": "Bearer " + tok, "Accept": "application/vnd.github+json", **UA})
    try:
        urllib.request.urlopen(req, timeout=30).read()
    except Exception as e:  # noqa: BLE001
        print(f"issue failed: {e}", file=sys.stderr)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--video", nargs="*", default=[])
    ap.add_argument("--force", action="store_true")
    a = ap.parse_args()
    os.makedirs(OUT, exist_ok=True)
    state = json.load(open(STATE, encoding="utf-8")) if os.path.exists(STATE) else {"done": {}, "seen": []}
    first = not state.get("init")
    vids, errors = [], []
    for cid in CHANNELS:
        try:
            vids += feed(cid)
        except Exception as e:  # noqa: BLE001
            errors.append(f"feed {CHANNELS[cid]}: {e}")
    by_id = {v["id"]: v for v in vids}
    todo = []
    if a.video:
        for vid in a.video:
            todo.append(by_id.get(vid) or {"id": vid, "title": vid, "published": "", "channel": "", "short": False})
    else:
        longs = [v for v in vids if not v["short"]]
        if first:  # do only the newest long video of each channel, mark the rest as seen
            for ch in CHANNELS.values():
                c = [v for v in longs if v["channel"] == ch]
                todo += c[:1]
            state["seen"] = sorted(set(state.get("seen", [])) | {v["id"] for v in vids} - {v["id"] for v in todo})
        else:
            todo = [v for v in longs if v["id"] not in state["done"] and v["id"] not in state.get("seen", [])]
    state["init"] = True
    made = []
    for v in todo[:4]:  # at most 4 per run (free-tier friendly)
        if v["id"] in state["done"] and not a.force:
            continue
        folder = os.path.join(OUT, v["id"])
        os.makedirs(folder, exist_ok=True)
        try:
            s = gemini(v["id"])
        except Exception as e:  # noqa: BLE001
            errors.append(f"{v['id']}: {e}")
            continue
        imgs = frames(v["id"], folder)
        with open(os.path.join(folder, "summary.json"), "w", encoding="utf-8") as f:
            json.dump({"video": v, "summary": s}, f, ensure_ascii=False, indent=1)
        with open(os.path.join(folder, "index.html"), "w", encoding="utf-8") as f:
            f.write(render(v, s, imgs))
        state["done"][v["id"]] = {"id": v["id"], "title": v["title"], "title_he": s.get("title_he"), "channel": v["channel"], "published": v.get("published", ""), "made": datetime.now(timezone.utc).isoformat(timespec="seconds")}
        made.append(v)
        print(f"ok   {v['id']}  {v['channel']}: {v['title']}")
        gh_issue(f"🎬 סיכום חדש: {v['channel']} · {s.get('title_he') or v['title']}",
                 f"{s.get('one_line', '')}\n\n**לסיכום המלא (4 עמודים, צילומי מסך ומסקנות):** {SITE}{v['id']}/\n\nסרטון: https://www.youtube.com/watch?v={v['id']}")
    with open(STATE, "w", encoding="utf-8") as f:
        json.dump(state, f, ensure_ascii=False, indent=1)
    with open(os.path.join(OUT, "index.html"), "w", encoding="utf-8") as f:
        f.write(index_page(state))
    for e in errors:
        print("ERROR " + e, file=sys.stderr)
    print(f"done: {len(made)} new summaries, {len(errors)} errors")
    return 1 if errors and not made else 0


if __name__ == "__main__":
    sys.exit(main())
