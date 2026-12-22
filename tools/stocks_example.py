"""tools/stocks_example.py — one self-contained HTML file of stocks.html, to show Moshe a change before it goes live (his rule for visual changes).

    python3 tools/stocks_example.py OUT.html [DATA_DIR]
Uses stocks.html and assets/ of the working tree, with the data files inside the page. DATA_DIR: a folder with newer stock*.json files (from a trial
run on GitHub); the others come from data/. A yellow line on top says that it is only an example. Send the file with SendUserFile; do not publish it.
"""
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = "https://gagula22.github.io/btc-charts/"


def read(p):
    with open(os.path.join(ROOT, p), encoding="utf-8") as f:
        return f.read()


def safe(js):
    return js.replace("</script", "<\\/script")


def main():
    out, more = sys.argv[1], (sys.argv[2:] or [None])[0]
    data = {}
    for n in ("stocksectors", "stockscan", "stockmarket", "stockabove", "stockcards"):
        p = os.path.join(more or "", n + ".json")
        with open(p if more and os.path.exists(p) else os.path.join(ROOT, "data", n + ".json"), encoding="utf-8") as f:
            data[f"data/{n}.json"] = json.load(f)
    d = data["data/stockmarket.json"]["date"]
    h = read("stocks.html")
    h = re.sub(r'<link rel="stylesheet" href="(assets/[^"?]+)[^>]*>', lambda m: "<style>" + read(m[1]) + "</style>", h)
    shim = "const F=" + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ";const of=window.fetch;window.fetch=(u,o)=>{const k=String(u).split('?')[0];return F[k]?Promise.resolve({ok:true,json:()=>Promise.resolve(F[k])}):of(u,o)};"
    first = [True]

    def script(m):
        if m[1].endswith("ticker.js"):
            return ""
        js = read(m[1]).replace("new URL('chart.html', location.href).href", f"'{SITE}chart.html'")
        head = "<script>" + safe(shim) + "</script>" if first[0] else ""
        first[0] = False
        return head + "<script>" + safe(js) + "</script>"
    h = re.sub(r'<script src="(assets/[^"?]+)[^>]*></script>', script, h)
    h = h.replace("<body>", '<body><div style="background:#fff7d6;border-bottom:1px solid #e5cf73;padding:10px 20px;text-align:center;color:#4a3b00">דוגמה בלבד · נתונים אמיתיים מסגירת <bdi dir="ltr">'
                  + f"{d[8:]}.{d[5:7]}.{d[2:4]}" + "</bdi> · האתר החי לא השתנה</div>", 1)
    h = re.sub(r'href="(?!http|#)([^"\']+)"', lambda m: f'href="{SITE}{m[1]}"', h)
    with open(out, "w", encoding="utf-8") as f:
        f.write(h)
    print(out, len(h))


if __name__ == "__main__":
    main()
