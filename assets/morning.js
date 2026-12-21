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
    g.cells.forEach((line, r) => {
      if (!rows[r] || r > last) return;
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
    if (!wrap || !t) return;
    const k = Math.min(1, wrap.clientWidth / t.offsetWidth);
    t.style.transform = 'scale(' + k + ')';
    t.style.transformOrigin = 'top left';
    wrap.style.height = Math.ceil(t.offsetHeight * k) + 'px';
  }

  async function draw() {
    let d = null;
    try { const r = await fetch('data/morning/sheet.json?t=' + Math.floor(Date.now() / 6e4), { cache: 'no-store' }); if (r.ok) d = await r.json(); } catch (_) { d = null; }
    let body;
    if (!d || !d.grid) {
      body = '<p class="mn-note">' + W(d && d.status === 'error' ? 'הקריאה מהגיליון נכשלה. נסה שוב מחר בבוקר.' : 'עדיין לא מחובר: מחכה להפעלת הסקריפט בחשבון Google. אחרי החיבור הטבלה תופיע כאן כל בוקר בסביבות ' + ISO('06:30') + '.', 'Not connected yet.') + '</p>';
    } else {
      const warn = d.status !== 'ok' ? '<p class="mn-warn">' + W('העדכון של היום לא הצליח. מוצג העדכון האחרון.', 'Today\'s update failed; showing the last one.') + '</p>' : '';
      body = warn + '<div class="mn-scale">' + table(d.grid).html + '</div><p class="mn-note">' + W('עודכן ב-', 'Updated ') + fmt(d.ts) + (d.changed_ts ? W(' · התוכן השתנה לאחרונה ב-', ' · content last changed ') + fmt(d.changed_ts) : '') + '</p>';
    }
    box.innerHTML = '<div class="mn-head"><h2>☀️ ' + W('בוקר טוב, מניות חמות', 'Good morning, hot stocks') + '</h2><a class="mn-btn" href="' + SHEET + '" target="_blank" rel="noopener">' + W('פתח את הגיליון', 'Open the sheet') + '</a></div>' + body;
    fit();
  }
  window.addEventListener('resize', fit);
  draw();
})();
