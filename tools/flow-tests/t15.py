import asyncio, re, sys

exec(open('tools/flow-tests/mock_base.py').read().split('async def main')[0])
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':1500,'height':1100})
        errs=[]; pg.on('pageerror',lambda e:errs.append(str(e))); pg.on('console',lambda m: m.type=='warning' and errs.append(m.text))
        await pg.route(re.compile('binance'),handle); await pg.route(re.compile('coingecko|tradingview|fonts'),lambda r:r.abort())
        await pg.goto('http://127.0.0.1:8765/flow.html'); await pg.evaluate("localStorage.setItem('flow-ext-v1',JSON.stringify({ichi:true}))"); await pg.reload(); await pg.wait_for_timeout(12000)
        for k in ['obv','adx','sqz','st','ichi','ms']:
            print(k, await pg.evaluate(f"(()=>{{const s=document.getElementById('ind-{k}');return s? (s.hidden+' | '+document.getElementById('ind-{k}-h').textContent+' | '+document.getElementById('ind-{k}-now').textContent.slice(0,260)):'none'}})()"))
        print('VERDICT', (await pg.evaluate("document.getElementById('fl-verdict-top').textContent"))[:700])
        await pg.screenshot(path='/tmp/fi1.png',full_page=True)
        print(errs[:8]); await b.close()
asyncio.run(main())
