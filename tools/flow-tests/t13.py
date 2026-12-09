import asyncio, re
exec(open('tools/flow-tests/mock_base.py').read().split('async def main')[0])
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':1500,'height':1100})
        errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.route(re.compile('binance'),handle); await pg.route(re.compile('coingecko|tradingview|fonts'),lambda r:r.abort())
        await pg.goto('http://127.0.0.1:8765/flow.html'); await pg.evaluate("localStorage.setItem(SK,JSON.stringify({}))".replace('SK',"'flow-cfg-v1'")); await pg.reload(); await pg.wait_for_timeout(12000)
        print((await pg.evaluate("(document.querySelector('.fl-noind')||document.querySelector('.fl-based')||{}).textContent||'none'"))[:400])
        tr=pg.locator('#fp-1h .fp-t tbody tr').nth(5); await tr.scroll_into_view_if_needed(); await tr.locator('td').nth(2).hover(); await pg.wait_for_timeout(300)
        print(await pg.evaluate("(()=>{const t=document.querySelector('.fp-tip');return t.hidden+' '+t.textContent.slice(0,500)})()"))
        await pg.screenshot(path='/tmp/fp2.png')
        th=pg.locator('#fp-1h .fp-t th[data-k="d"]'); await th.hover(); await pg.wait_for_timeout(200)
        print(await pg.evaluate("document.querySelector('.fp-tip').textContent"))
        print(await pg.evaluate("(document.querySelector('#fp-1h .fp-how')||{}).textContent"))
        print(errs); await b.close()
asyncio.run(main())
