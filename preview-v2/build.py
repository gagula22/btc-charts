import json,re
R='/home/claude/btc-charts/'; V='/home/claude/preview/v6/'; rd=lambda p:open(p,encoding='utf-8').read(); sj=lambda x:x.replace('</script','<\\/script')
def subs(t,prs):
    for a,b in prs:
        assert t.count(a)==1,(a[:80],t.count(a)); t=t.replace(a,b)
    return t
m=subs(rd(R+'assets/stockmarket.js'),[
("  // ---- does our screen really",rd(V+'extra.js')+"  // ---- does our screen really"),
("+ '</div><div id=\"mk-up\"></div>' +","+ '</div>' + second() + '<div id=\"mk-up\"></div>' +"),
("if (up === null) { box.innerHTML = ''; return; }","if (up === null) { box.innerHTML = ''; return; }\n    if (/^(dip|com)/.test(up)) { list2(box); return; }"),
("tr.after(n); X.chart($('.sx-chart', n), g.dataset.tv);","tr.after(n); X.chart($('.sx-chart', n), g.dataset.tv); if (M.dip) card($('td', n), g.dataset.tv);"),
("X.add({ tile, list, find,","if (s) M.deals = s.deals; X.add({ tile, list: (n) => list(n) + indBox(n), find, card: M.dip ? card : null,"),
])
i=m.index("draw(); if (s) M.deals"); 
s=subs(rd(R+'assets/stocks.js'),[("      chart($('.sx-chart', here), tv(r));","      chart($('.sx-chart', here), tv(r)); if (EX && EX.card) EX.card(here, tv(r));")])
css=rd(R+'assets/stockmarket.css')+'''.mk-b2{margin-top:12px}.mk-b2 .mk-two .mk-row{grid-template-columns:104px minmax(40px,1fr) 46px 112px}.mk-b2 .mk-row .mk-a{white-space:normal}.sx-warn{margin:12px 0 0;padding:9px 12px;border:1px solid #e5cf73;background:#fffbea;border-radius:9px;font-size:.92rem;line-height:1.6;color:#4a3b00}
#mk-up:not(:empty){scroll-margin-top:60px}
.cd{padding:14px 16px;direction:inherit;text-align:start;background:#fbfbfc;border-bottom:1px solid #d1d5db;color:#1e2329}.cd-h{display:flex;flex-wrap:wrap;gap:4px 14px;align-items:baseline;margin-bottom:10px}.cd h4{margin:0;font-size:1.12rem}.cd-h span{color:#4b5563;font-size:.92rem}.cd-h a{margin-inline-start:auto;color:#1d4ed8;font-size:.92rem}
.cd-g{display:grid;grid-template-columns:1fr 1fr 1.25fr;gap:12px}.cd section{background:#fff;border:1px solid #d1d5db;border-radius:10px;padding:11px 14px;min-width:0}.cd h5{margin:0 0 6px;font-size:1rem}.cd section h5:not(:first-child){margin-top:12px}.cd ul{margin:0;padding-inline-start:18px;line-height:1.75;font-size:.93rem}.cd p{margin:4px 0;font-size:.93rem;line-height:1.6}
.cd-v{font-weight:700}.cd-v.r{color:#991b1b}.cd-v.g{color:#166534}.cd-v.o{color:#9a3412}.cd-i{display:grid;grid-template-columns:1fr 1fr;gap:8px 12px}.cd-i label{font-size:.86rem;color:#4b5563;display:block}.cd-i input{display:block;width:100%;margin-top:3px;border:1px solid #9ca3af;border-radius:8px;padding:7px 10px;font:inherit;font-size:1rem;color:#1e2329;background:#fff;direction:ltr;text-align:left}.cd-q{font-size:1.2rem!important;font-weight:700}
.ind{border-bottom:1px solid #e5e7eb;padding:10px 15px}.ind summary{cursor:pointer;font-weight:700}.in-go{border:0;background:none;color:#1d4ed8;font:inherit;font-weight:700;text-decoration:underline;cursor:pointer;padding:0;text-align:start}
@media(max-width:1000px){.cd-g{grid-template-columns:1fr}}
@media(max-width:720px){.mk-b2 .mk-two .mk-row{grid-template-columns:96px minmax(30px,1fr) 42px}.ar-ch .cd{position:sticky;inset-inline-start:0;width:calc(100vw - 58px)}}
'''
open(V+'stockmarket.js','w').write(m); open(V+'stocks.js','w').write(s); open(V+'stockmarket.css','w').write(css)
D={'data/'+n:json.loads(rd((B if n in('stockmarket.json','stockabove.json','stockcards.json') else R+'data/')+n)) for B in ('/tmp/blob/data/',) for n in ('stocksectors.json','stockscan.json','stockmarket.json','stockabove.json','stockcards.json')}
h=rd(R+'stocks.html')
for n,x in (('styles.css',rd(R+'assets/styles.css')),('stocks.css',rd(R+'assets/stocks.css')),('stockmarket.css',css)):
    h,k=re.subn(r'<link rel="stylesheet" href="assets/'+n+r'[^>]*>',lambda _:'<style>'+x+'</style>',h); assert k==1
shim='const F='+json.dumps(D,ensure_ascii=False,separators=(',',':'))+';const of=window.fetch;window.fetch=(u,o)=>{const k=String(u).split("?")[0];return F[k]?Promise.resolve({ok:true,json:()=>Promise.resolve(F[k])}):of(u,o)};'
h,k=re.subn(r'<script src="assets/i18n.js.*?assets/ticker.js[^>]*></script>',lambda _:'<script>'+sj(shim)+'</script>'+''.join('<script>'+sj(x)+'</script>' for x in (rd(R+'assets/i18n.js'),s.replace("new URL('chart.html', location.href).href","'https://gagula22.github.io/btc-charts/chart.html'"),m)),h,flags=re.S); assert k==1
h=h.replace('<body>','<body><div style="background:#fff7d6;border-bottom:1px solid #e5cf73;padding:10px 20px;text-align:center;color:#4a3b00">דוגמה בלבד · נתונים אמיתיים מסגירת <bdi dir="ltr">21.12.26</bdi> · האתר החי לא השתנה</div>',1)
h=re.sub(r'href="(?!http|#)([^"\']+)"',lambda x:'href="https://gagula22.github.io/btc-charts/'+x[1]+'"',h)
open('/home/claude/preview/stocks-cards-preview.html','w',encoding='utf-8').write(h); print(len(h))
