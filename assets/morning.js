/* morning.js — the strip "☀️ בוקר טוב, מניות חמות" at the top of the home page (asked by Moshe 2026-12-21).
 * Draws data/morning/sheet.json: one tab of his Google Sheet, copied every morning (~06:30) by a small Google Apps Script in his own
 * account (tools/apps-script/morning-sheet.gs) and GitHub (scripts/sheet_fetch.py). The table keeps the sheet's text, colors, bold,
 * merged cells and column widths. The sheet link is hidden behind a button. An empty tab is a normal picture: nothing hot today.
 */
(function () {
  'use strict';
  const box = document.getElementById('morning');
  if (!box) return;
  const SHEET = 'https://docs.google.com/spreadsheets/d/1LPmHcs8poJTTMxtkiMVZDXmidM-5GEE86TWYx5PghyU/edit?gid=1139069919#gid=1139069919';
  const he = () => (window.I18N ? window.I18N.lang === 'he' : document.documentElement.lang !== 'en');
  const W = (a, b) => (he() ? a : b);
  const ISO = (x) => '⁦' + x + '⁩';
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const fmt = (t) => ISO(new Date(t).toLocaleString(he() ? 'he-IL' : 'en-GB', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }));
  const AL = { LEFT: 'left', CENTER: 'center', RIGHT: 'right', 'general-left': 'left' };
  const VA = { TOP: 'top', MIDDLE: 'middle', BOTTOM: 'bottom' };

  function table(g) {
    const cols = g.cols.map((w) => w || 0), rows = g.rows.map((h) => h || 0);
    const skip = {}, span = {};
    (g.merges || []).forEach((m) => {
      const [r, c, nr, nc] = m;
      span[r + ',' + c] = [nr, nc];
      for (let i = 0; i < nr; i++) for (let j = 0; j < nc; j++) if (i || j) skip[(r + i) + ',' + (c + j)] = 1;
    });
    const W0 = cols.reduce((a, b) => a + b, 0);
    let h = '<table class="mn-t" dir="ltr" style="width:' + W0 + 'px"><colgroup>' + cols.map((w) => (w ? '<col style="width:' + w + 'px">' : '')).join('') + '</colgroup>';
    // last row that holds real content (checkbox-only template rows below it are cut, so the strip stays short)
    let last = 0;
    g.cells.forEach((line, r) => { if (line.some((c) => !c.cb && String(c.v || '').trim())) last = r; });
    // +3 rows of air under the table (Moshe 2026-12-21); the message rows above the list are spread wide and centred, as in the sheet
    const first = g.cells.findIndex((line) => line.some((c) => c.cb));
    const has = (c) => c && !c.cb && String(c.v || '').trim();
    for (let r = 1; r < first; r++) {
      const at = g.cells[r].map((c, j) => (has(c) ? j : -1)).filter((j) => j >= 0);
      if (at.length !== 1 || span[r + ',' + at[0]] || String(g.cells[r][at[0]].v).length < 8) continue;
      let a = at[0], b = at[0], w = cols[a];
      while (w < 560) {
        const l = a > 0 && !skip[r + ',' + (a - 1)], rt = b < cols.length - 1 && !skip[r + ',' + (b + 1)];
        if (!l && !rt) break;
        if (l) w += cols[--a];
        if (rt) w += cols[++b];
      }
      while (a < at[0] && !cols[a]) a++;
      const msg = Object.assign({}, g.cells[r][at[0]], { h: 'CENTER' });
      span[r + ',' + a] = [1, cols.slice(a, b + 1).filter(Boolean).length];
      for (let j = a + 1; j <= b; j++) skip[r + ',' + j] = 1;
      g.cells[r][a] = msg;
    }
    g.cells.forEach((line, r) => {
      if (!rows[r] || r > last + 3) return;
      h += '<tr style="height:' + rows[r] + 'px">';
      line.forEach((c, j) => {
        if (!cols[j] || skip[r + ',' + j]) return;
        const sp = span[r + ',' + j] || [1, 1];
        const bg = c.bg && c.bg !== '#ffffff' ? 'background:' + c.bg + ';' : '';
        const st = bg + 'color:' + (c.fc || '#000') + ';font-size:' + (c.s || 10) + 'pt;' + (c.b ? 'font-weight:700;' : '') + (c.i ? 'font-style:italic;' : '') +
          'text-align:' + (AL[c.h] || (/^-?[\d.,%$]+$/.test(c.v || '') ? 'right' : 'left')) + ';vertical-align:' + (VA[c.a] || 'bottom') + ';';
        const txt = c.cb ? (String(c.v).toUpperCase() === 'TRUE' ? '☑' : '☐') : esc(c.v || '').replace(/\n/g, '<br>');
        h += '<td' + (sp[0] > 1 ? ' rowspan="' + sp[0] + '"' : '') + (sp[1] > 1 ? ' colspan="' + sp[1] + '"' : '') + ' style="' + st + '" dir="auto">' + txt + '</td>';
      });
      h += '</tr>';
    });
    return { html: h + '</table>', width: W0 };
  }

  function fit() {
    const wrap = box.querySelector('.mn-scale'), t = box.querySelector('.mn-t');
    if (!wrap || !t || !wrap.clientWidth) return;
    const k = Math.min(1, wrap.clientWidth / t.offsetWidth);
    t.style.transform = 'scale(' + k + ')';
    t.style.transformOrigin = 'top left';
    wrap.style.height = Math.ceil(t.offsetHeight * k) + 'px';
  }

  // 22.12.26, 07:47 — with "today" in front when it is today
  const stamp = (ts) => {
    const o = { timeZone: 'Asia/Jerusalem' }, day = (x) => new Date(x).toLocaleDateString('en-GB', { ...o, day: '2-digit', month: '2-digit', year: '2-digit' }).replace(/\//g, '.');
    return (day(ts) === day(Date.now()) ? W('היום, ', 'today, ') : '') + ISO(day(ts) + ', ' + new Date(ts).toLocaleTimeString('en-GB', { ...o, hour: '2-digit', minute: '2-digit' }));
  };
  // the lines that are visible while the strip is folded: when the sheet was read, and (apart from it) when it last changed (Moshe 2026-12-22)
  function state(d) {
    const name = '<b>' + W('הגיליון: ', 'Sheet: ') + '</b>';
    if (d.status !== 'ok') return name + W('הבדיקה האחרונה לא הצליחה, מוצג העותק הקודם. ניסיון אחרון: ', 'the last check failed, showing the previous copy. Last try: ') + stamp(d.ts);
    return name + W('נבדק ', 'checked ') + stamp(d.ts) + ' · ' + (d.empty ? W('אין בו מניות חמות', 'no hot stocks') : ISO(d.count) + W(' מניות ברשימה', ' stocks listed')) +
      (d.upd_ts ? ' · ' + W('הרשימה או ההודעה השתנו לאחרונה: ', 'list or message last changed: ') + stamp(d.upd_ts) : '');
  }
  window.MorningStamp = stamp; // also used by assets/stockscan.js

  let open = false; // folded by default (Moshe 2026-12-21)

  async function draw() {
    let d = null;
    try { const r = await fetch('data/morning/sheet.json?t=' + Math.floor(Date.now() / 6e4), { cache: 'no-store' }); if (r.ok) d = await r.json(); } catch (_) { d = null; }
    let line, body = '';
    if (!d || !d.grid) {
      line = W(d && d.status === 'error' ? 'הקריאה מהגיליון נכשלה. ניסיון נוסף מחר בבוקר.' : 'עדיין לא מחובר לגיליון.', 'Not connected yet.');
    } else {
      line = state(d);
      body = '<div class="mn-body"' + (open ? '' : ' hidden') + '><div class="mn-scale">' + table(d.grid).html + '</div><p class="mn-note">' + W('נקרא מהגיליון ב-', 'Read from the sheet ') + fmt(d.ts) + '</p></div>';
    }
    const toggle = body ? '<button type="button" class="mn-btn mn-toggle" aria-expanded="' + open + '" style="cursor:pointer;font-family:inherit"></button> ' : '';
    box.innerHTML = '<div class="mn-head"><h2>☀️ ' + W('בוקר טוב, מניות חמות', 'Good morning, hot stocks') + '</h2><span><a class="mn-btn" href="stocks.html">' + W('מניות לפי סקטורים', 'Stocks by sector') + '</a> <button type="button" class="mn-btn mn-scan" aria-expanded="false" aria-controls="stockscan" style="cursor:pointer;font-family:inherit"></button> ' + toggle + '<a class="mn-btn" href="' + SHEET + '" target="_blank" rel="noopener">' + W('פתח את הגיליון', 'Open the sheet') + '</a></span></div><p class="mn-note mn-state">' + line + '</p><p class="mn-note mn-state mn-scan-state"></p>' + body + '<div id="stockscan" hidden></div>';
    document.dispatchEvent(new Event('morning:drawn')); // assets/stockscan.js fills the "stocks after scan" button and panel
    const btn = box.querySelector('.mn-toggle'), panel = box.querySelector('.mn-body');
    if (!btn) return;
    const paint = () => { btn.textContent = open ? W('כיווץ ▲', 'Collapse ▲') : W('הרחבה ▼', 'Expand ▼'); btn.setAttribute('aria-expanded', open); panel.hidden = !open; fit(); };
    btn.addEventListener('click', () => { open = !open; paint(); });
    paint();
  }
  window.addEventListener('resize', fit);
  draw();
})();
