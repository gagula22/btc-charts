from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch()
    for w in(1240,390):
        g=b.new_page(viewport={'width':w,'height':900});g.goto('file:///home/claude/ut/wyckoff-highs-example.html')
        if w>1000: g.evaluate("[...document.querySelectorAll('details')].slice(0,2).forEach(x=>x.open=true)")
        print(w,g.evaluate("document.documentElement.scrollWidth"));g.screenshot(path=f'/tmp/e{w}.png',full_page=True)
