/* morning.js — the strip "☀️ בוקר טוב, מניות חמות" at the top of the home page (asked by Moshe 2026-12-21).
 * Shows data/morning/sheet.png, a screenshot of one tab of his Google Sheet taken every morning on GitHub (scripts/sheet_shot.py,
 * workflow morning-sheet.yml), plus when it was taken and when the picture last changed. The sheet link is hidden behind a button.
 * An empty tab is a normal picture: nothing hot today. If Google asks for a sign-in the strip says the sheet needs "anyone with the link".
 */
(function () {
  'use strict';
  const box = document.getElementById('morning');
  if (!box) return;
  const SHEET = 'https://docs.google.com/spreadsheets/d/1LPmHcs8poJTTMxtkiMVZDXmidM-5GEE86TWYx5PghyU/edit?gid=1139069919#gid=1139069919';
  const he = () => (window.I18N ? window.I18N.lang === 'he' : document.documentElement.lang !== 'en');
  const W = (a, b) => (he() ? a : b);
  const ISO = (x) => '⁦' + x + '⁩';
  const fmt = (t) => ISO(new Date(t).toLocaleString(he() ? 'he-IL' : 'en-GB', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }));
  async function draw() {
    let d = null;
    try { const r = await fetch('data/morning/sheet.json?t=' + Math.floor(Date.now() / 6e4), { cache: 'no-store' }); if (r.ok) d = await r.json(); } catch (_) { d = null; }
    let body;
    if (!d || !d.has_image) {
      body = '<p class="mn-note">' + W('עדיין אין צילום. הוא ייווצר בבוקר הקרוב בסביבות ' + ISO('06:30') + (d && d.status === 'need-access' ? '. הגיליון עדיין לא פתוח לצפייה לכל מי שיש לו קישור, ולכן גוגל מבקש התחברות.' : '.'), 'No picture yet. It will be taken around 06:30 tomorrow.') + '</p>';
    } else {
      const warn = d.status !== 'ok' ? '<p class="mn-warn">' + W(d.status === 'need-access' ? 'הצילום של היום לא הצליח: גוגל מבקש התחברות. יש לפתוח את הגיליון לצפייה לכל מי שיש לו קישור. מוצג הצילום האחרון.' : 'הצילום של היום לא הצליח. מוצג הצילום האחרון.', 'Today\'s screenshot failed; showing the last one.') + '</p>' : '';
      body = warn + '<a class="mn-img" href="data/morning/sheet.png?v=' + (d.hash || d.ts) + '" target="_blank" rel="noopener"><img src="data/morning/sheet.png?v=' + (d.hash || d.ts) + '" alt="' + W('מניות חמות', 'Hot stocks') + '"></a>' +
        '<p class="mn-note">' + W('צולם ב-', 'Taken ') + fmt(d.ts) + (d.changed_ts ? W(' · השתנה לאחרונה ב-', ' · last changed ') + fmt(d.changed_ts) : '') + '</p>';
    }
    box.innerHTML = '<div class="mn-head"><h2>☀️ ' + W('בוקר טוב, מניות חמות', 'Good morning, hot stocks') + '</h2><a class="mn-btn" href="' + SHEET + '" target="_blank" rel="noopener">' + W('פתח את הגיליון', 'Open the sheet') + '</a></div>' + body;
  }
  draw();
})();
