import asyncio, re
exec(open('tools/flow-tests/mock_base.py').read().split('async def main')[0])
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':1500,'height':1100})
        errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.route(re.compile('binance'),handle); await pg.route(re.compile('coingecko|tradingview|fonts'),lambda r:r.abort())
        await pg.goto('http://127.0.0.1:8765/flow.html'); await pg.wait_for_timeout(12000)
        print(await pg.evaluate("[...document.querySelectorAll('#fp-1h .fp-oc')].map(e=>e.textContent)"))
        print(await pg.evaluate("document.querySelector('#fp-1h .fp-head').textContent"))
        await pg.locator('#fp-1h .fp-oc').first.scroll_into_view_if_needed(); await pg.screenshot(path='/tmp/fp3.png')
        print(errs); await b.close()
asyncio.run(main())
