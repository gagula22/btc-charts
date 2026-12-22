import json,re
R='/home/claude/btc-charts/'; V='/home/claude/preview/v7/'; rd=lambda p:open(p,encoding='utf-8').read(); sj=lambda x:x.replace('</script','<\\/script')
def subs(t,prs):
    for a,b in prs:
        assert t.count(a)==1,(a[:80],t.count(a)); t=t.replace(a,b)
    return t
m=subs(rd(R+'assets/stockmarket.js'),[
("CORN: ['תירס', 'Corn'] }","CORN: ['תירס', 'Corn'], USO: ['נפט', 'Oil'], UNG: ['גז טבעי', 'Natural gas'], SRUUF: ['אורניום', 'Uranium'] }"),
("CORN: '#a16207' }[k]","CORN: '#a16207', USO: '#1f2937', UNG: '#0369a1', SRUUF: '#4d7c0f' }[k]"),
("ISO('GLD, SLV, CPER, CORN')","ISO(Object.keys(CM).filter((k) => M.com[k]).join(', '))"),
("const title = com === 'CORN' ?","const title = com ? comTitle(com, all.length) :"),
("  // ---- the stock card: sits above","""  // ---- the 12th tile: commodities. Not one of the market's 11 sectors, so it has no single percentage and always stands last ----
  const PN = [['ביום המסחר האחרון', 'last session'], ['בשבוע האחרון', 'last week'], ['בחודש האחרון', 'last month'], ['ב-3 החודשים האחרונים', 'last 3 months']], cks = () => Object.keys(CM).filter((k) => M.com && M.com[k]);
  let cper = 2, ck = null;
  function comTile(per, open) {
    cper = per; if (!M.dip || !cks().length) return '';
    return '<button type="button" class="sx-tile sx-com" data-s="@com" aria-expanded="' + open + '"><span class="sx-h"><b>' + W('סחורות', 'Commodities') + '</b><span>' + W(ISO(cks().length) + ' סחורות', cks().length + ' commodities') + '</span></span><span class="sx-vs">' + nums(W('שינוי המחיר ' + PN[per][0], 'Price change, ' + PN[per][1])) + ':</span><span class="cm-g">' + cks().map((k) => '<span><i>' + cm(k) + '</i><b>' + pc(M.com[k].ch[per]) + '</b></span>').join('') + '</span><span class="cm-n">' + W('קבוצה נוספת, לא סקטור רשמי.', 'An extra group, not an official sector.') + '</span></button>';
  }
  function comTitle(k, n) {
    if (k === 'CORN') return W(sg(n) + ' מניות של דשנים, זרעים ותוצרת חקלאית (לא רק תירס)', sg(n) + ' stocks of farm inputs and farm products (not only corn)');
    if (k === 'UNG') return W(sg(n) + ' מניות של הפקת נפט וגז (רוב החברות מפיקות את שניהם)', sg(n) + ' oil and gas producers (most of them produce both)');
    return W(sg(n) + ' מניות שקשורות ל' + cm(k), sg(n) + ' stocks related to ' + cm(k).toLowerCase());
  }
  function comPanel(p, close) {
    p.innerHTML = '<div class="sx-ph"><h2>' + W('סחורות', 'Commodities') + '</h2><button type="button" class="sx-x sx-close">' + W('סגירה', 'Close') + ' ✕</button></div><div class="sx-rl cm-t"><p class="sx-note">' + W('המחיר של כל סחורה נמדד לפי קרן סל שעוקבת אחריה, נכון לסגירה של ' + day(M.date) + '. לחיצה על סחורה פותחת את המניות של החברות שקשורות אליה. המניות האלה מופיעות גם בסקטור הרשמי שלהן.', 'Each commodity is measured by a fund that follows it, as of the close of ' + day(M.date) + '. Click a commodity for the companies related to it. They also appear in their official sector.') + '</p><table><tr><th>' + [W('סחורה', 'Commodity')].concat(PN.map((x) => nums(W('שינוי המחיר ' + x[0], 'Change, ' + x[1])))).concat([W('המחיר היום לעומת השיא השנתי', 'Price today against the yearly high')]).concat(LN.map((l, i) => W('המחיר לעומת ', 'Price against ') + ma(i))).join('</th><th>') + '</th></tr>' +
      cks().map((k) => { const c = M.com[k]; return '<tr><td><button type="button" class="in-go" data-k="' + k + '">' + cm(k) + '</button> <span class="sx-nm">' + ISO(k) + '</span></td>' + c.ch.map((x, i) => '<td' + (i === cper ? ' class="on"' : '') + '>' + pc(x) + '</td>').join('') + '<td>' + pc(c.off) + '</td>' + c.gap.map((x) => '<td>' + pc(x) + '</td>').join('') + '</tr>'; }).join('') + '</table></div><div class="cm-l"></div>';
    $('.sx-close', p).onclick = close;
    const show = () => { const o = $('.cm-l', p); p.querySelectorAll('.in-go').forEach((b) => b.classList.toggle('sel', b.dataset.k === ck)); if (!ck) { o.innerHTML = ''; return; } const k = ck; o.innerHTML = '<p class="sx-note cm-w">' + W('טוען את הרשימה…', 'Loading the list…') + '</p>';
      cardsData().then(() => { if (ck !== k) return; const ids = new Set(CD.com[k].map((n) => CD.ind.indexOf(n))), all = CD.rows.filter((r) => ids.has(r[3])); o.innerHTML = '<section class="mk-list"><div class="sx-ph"><h3>' + comTitle(k, all.length) + '</h3></div><div class="st"></div></section>'; stocks($('.st', o), all, 'high', 'ind'); }).catch(() => { o.innerHTML = '<p class="sx-note cm-w">' + W('הרשימה לא נטענה. נסה לרענן את הדף.', 'The list did not load. Try refreshing.') + '</p>'; }); };
    p.querySelectorAll('.in-go').forEach((b) => { b.onclick = () => { ck = ck === b.dataset.k ? null : b.dataset.k; show(); }; }); show();
  }

  // ---- the stock card: sits above"""),
("find, card: M.dip","find, comTile, comPanel, card: M.dip"),
])
i=m.index("const title = com ? comTitle(com, all.length) :"); j=m.index(": W(sg(all.length) + [' מניות שעלו",i); m=m[:i]+"const title = com ? comTitle(com, all.length) "+m[j:]
s=subs(rd(R+'assets/stocks.js'),[
("    }).join('');\n    g.querySelectorAll('.sx-tile')","    }).join('') + (EX && EX.comTile ? EX.comTile(per, open === '@com') : '');\n    g.querySelectorAll('.sx-tile')"),
("  function draw(p) {\n","  function draw(p) {\n    if (open === '@com' && !q) { EX.comPanel(p, () => { open = null; tiles(); }); return; }\n"),
])
css=rd(R+'assets/stockmarket.css')+'''.sx-com{background:#fffdf7}.sx-com[aria-expanded=true]{background:#fbf6e6}.sx-com .sx-vs{display:block;margin:3px 0 2px}.cm-g{display:grid;grid-template-columns:1fr 1fr;gap:0 18px;font-size:.93rem}.cm-g>span{display:flex;justify-content:space-between;gap:6px;padding:2px 0;border-top:1px solid #eee6cf}.cm-g i{font-style:normal}
.cm-n{display:block;margin-top:6px;font-size:.82rem;color:#4b5563;line-height:1.45}.cm-t .on{background:#f3f6ff;font-weight:700}.cm-t .sx-note{margin:0 0 8px}.cm-l{padding:0 15px 12px}.cm-l:empty{padding:0}.cm-w{padding:10px 0;margin:0}.in-go.sel{color:#1e2329}
@media(max-width:1000px){.sx-com{grid-column:span 2}}
'''
open(V+'stockmarket.js','w').write(m); open(V+'stocks.js','w').write(s); open(V+'stockmarket.css','w').write(css)
D={'data/'+n:json.loads(rd(R+'data/'+n)) for n in ('stocksectors.json','stockscan.json','stockmarket.json','stockabove.json','stockcards.json')}
C=json.load(open(V+'com.json')); D['data/stockmarket.json']['com'].update({k:v for k,v in C.items() if k in('USO','UNG','SRUUF')})
D['data/stockcards.json']['com'].update({'USO':['Oil & Gas E&P','Oil & Gas Integrated'],'UNG':['Oil & Gas E&P'],'SRUUF':['Uranium']})
h=rd(R+'stocks.html')
for n,x in (('styles.css',rd(R+'assets/styles.css')),('stocks.css',rd(R+'assets/stocks.css')),('stockmarket.css',css)):
    h,k=re.subn(r'<link rel="stylesheet" href="assets/'+n+r'[^>]*>',lambda _:'<style>'+x+'</style>',h); assert k==1
shim='const F='+json.dumps(D,ensure_ascii=False,separators=(',',':'))+';const of=window.fetch;window.fetch=(u,o)=>{const k=String(u).split("?")[0];return F[k]?Promise.resolve({ok:true,json:()=>Promise.resolve(F[k])}):of(u,o)};'
h,k=re.subn(r'<script src="assets/i18n.js.*?assets/ticker.js[^>]*></script>',lambda _:'<script>'+sj(shim)+'</script>'+''.join('<script>'+sj(x)+'</script>' for x in (rd(R+'assets/i18n.js'),s.replace("new URL('chart.html', location.href).href","'https://gagula22.github.io/btc-charts/chart.html'"),m)),h,flags=re.S); assert k==1
h=h.replace('<body>','<body><div style="background:#fff7d6;border-bottom:1px solid #e5cf73;padding:10px 20px;text-align:center;color:#4a3b00">דוגמה בלבד · נתונים אמיתיים מסגירת <bdi dir="ltr">21.12.26</bdi> · האתר החי לא השתנה</div>',1)
h=re.sub(r'href="(?!http|#)([^"\']+)"',lambda x:'href="https://gagula22.github.io/btc-charts/'+x[1]+'"',h)
open('/home/claude/preview/stocks-commodities-preview.html','w',encoding='utf-8').write(h); print(len(h))
