/* heatmap.js — מפת חום (heatmap.html): the official free TradingView heatmap widgets (crypto coins + ETFs) with our own
 * quick buttons, saved choices, presets, theme, height and full screen (2026-12-08, Moshe).
 * Why the first version on the home page stayed blank: the widget script makes its container height:100%, so the container
 * must be a ".tradingview-widget-container" inside a parent with a fixed height; otherwise the iframe is pushed out of view.
 * Option ids were checked one by one against the live widget (its own top bar shows the chosen option).
 */
(function () {
  'use strict';
  const I = window.I18N;
  Object.assign(I.UI, {
    navHeat: ['מפת חום', 'Heatmap'],
    hmTitle: ['מפת חום', 'Heatmap'],
    hmTagline: ['כל השוק במבט אחד: ריבוע לכל מטבע או קרן, גודל לפי שווי או נפח, צבע לפי שינוי המחיר. נתונים חיים מ-TradingView.', 'The whole market at a glance: a block per coin or fund, sized by value or volume, coloured by price change. Live data from TradingView.'],
    hmSrc: ['מקור הנתונים והמפה: ווידג\'ט רשמי וחינמי של', 'Data and map: the official free widget of'],
  });
  const he = () => I.lang === 'he', W = (a, b) => (he() ? a : b);
  const KEY = 'hm-cfg-v1';
  const DEF = {
    market: 'crypto', theme: 'light', tall: false,
    crypto: { dataSource: 'Crypto', blockSize: 'market_cap_calc', blockColor: '24h_close_change|5', mono: false },
    etf: { grouping: 'asset_class', blockColor: 'change', mono: false },
    stocks: { dataSource: 'SPX500', grouping: 'sector', blockColor: 'change', mono: false },
  };
  let cfg; try { cfg = Object.assign({}, DEF, JSON.parse(localStorage.getItem(KEY) || '{}')); cfg.crypto = Object.assign({}, DEF.crypto, cfg.crypto); cfg.etf = Object.assign({}, DEF.etf, cfg.etf); cfg.stocks = Object.assign({}, DEF.stocks, cfg.stocks); } catch (_) { cfg = JSON.parse(JSON.stringify(DEF)); }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch (_) { /* ignore */ } };

  // option lists: [value, Hebrew, English]
  const OPT = {
    crypto: {
      dataSource: [['Crypto', 'כל המטבעות', 'All coins'], ['CryptoWithoutBTC', 'בלי ביטקוין', 'Without bitcoin'], ['CryptoWithoutStable', 'בלי מטבעות יציבים', 'Without stablecoins'], ['CryptoDeFi', 'DeFi', 'DeFi']],
      blockSize: [['market_cap_calc', 'שווי שוק', 'Market cap'], ['market_cap_diluted_calc', 'שווי מדולל (FD)', 'Fully diluted cap'], ['24h_vol_cmc', 'נפח 24 שעות', '24h volume'], ['mono', 'גודל אחיד', 'Equal size']],
      blockColor: [['change|60', 'שעה', '1 hour'], ['change|240', '4 שעות', '4 hours'], ['24h_close_change|5', '24 שעות', '24 hours'], ['Perf.W', 'שבוע', '1 week'], ['Perf.1M', 'חודש', '1 month'], ['Perf.3M', '3 חודשים', '3 months'], ['Perf.6M', '6 חודשים', '6 months'], ['Perf.YTD', 'מתחילת השנה', 'Year to date'], ['Perf.Y', 'שנה', '1 year'], ['24h_vol_change_cmc', 'שינוי בנפח', 'Volume change'], ['Volatility.D', 'תנודתיות יומית', 'Daily volatility'], ['gap', 'גאפ', 'Gap']],
    },
    etf: {
      grouping: [['asset_class', 'לפי סוג נכס', 'By asset class'], ['no_group', 'בלי קיבוץ', 'No grouping']],
      blockSize: [['vol', 'נפח מסחר', 'Trading volume'], ['mono', 'גודל אחיד', 'Equal size']],
      blockColor: [['change', 'יום', '1 day'], ['Perf.W', 'שבוע', '1 week'], ['Perf.1M', 'חודש', '1 month'], ['Perf.3M', '3 חודשים', '3 months'], ['Perf.6M', '6 חודשים', '6 months'], ['Perf.YTD', 'מתחילת השנה', 'Year to date'], ['Perf.Y', 'שנה', '1 year']],
    },
  };
  OPT.stocks = {
    dataSource: [['SPX500', 'S&P 500', 'S&P 500'], ['NASDAQ100', 'נאסד"ק 100', 'Nasdaq 100']],
    grouping: [['sector', 'לפי סקטור', 'By sector'], ['no_group', 'בלי קיבוץ', 'No grouping']],
    blockSize: [['market_cap_basic', 'שווי שוק', 'Market cap'], ['mono', 'גודל אחיד', 'Equal size']],
    blockColor: OPT.etf.blockColor,
  };
  const GROUP_NAME = { dataSource: ['סינון / מדד', 'Filter / index'], blockSize: ['גודל הריבוע', 'Block size'], blockColor: ['צבע = שינוי ב...', 'Colour = change over'], grouping: ['קיבוץ', 'Grouping'] };
  // quick presets: the most useful views in one click
  const PRESETS = {
    crypto: [
      { n: ['📅 היום', '📅 Today'], s: { dataSource: 'Crypto', blockSize: 'market_cap_calc', blockColor: '24h_close_change|5', mono: false } },
      { n: ['⚡ השעה האחרונה', '⚡ Last hour'], s: { dataSource: 'Crypto', blockSize: 'market_cap_calc', blockColor: 'change|60', mono: false } },
      { n: ['🗓 שבוע', '🗓 Week'], s: { dataSource: 'Crypto', blockSize: 'market_cap_calc', blockColor: 'Perf.W', mono: false } },
      { n: ['📆 חודש', '📆 Month'], s: { dataSource: 'Crypto', blockSize: 'market_cap_calc', blockColor: 'Perf.1M', mono: false } },
      { n: ['🪙 אלטים בלבד', '🪙 Alts only'], s: { dataSource: 'CryptoWithoutBTC', blockSize: 'market_cap_calc', blockColor: '24h_close_change|5', mono: false } },
      { n: ['💸 איפה הכסף זז', '💸 Where money moves'], s: { dataSource: 'CryptoWithoutStable', blockSize: '24h_vol_cmc', blockColor: '24h_vol_change_cmc', mono: false } },
      { n: ['🌪 תנודתיות', '🌪 Volatility'], s: { dataSource: 'CryptoWithoutStable', blockSize: 'market_cap_calc', blockColor: 'Volatility.D', mono: false } },
      { n: ['🔲 כל מטבע שווה', '🔲 Every coin equal'], s: { dataSource: 'CryptoWithoutStable', blockSize: 'market_cap_calc', blockColor: '24h_close_change|5', mono: true } },
    ],
    stocks: [
      { n: ['📅 S&P 500 היום', '📅 S&P 500 today'], s: { dataSource: 'SPX500', grouping: 'sector', blockColor: 'change', mono: false } },
      { n: ['💻 נאסד"ק 100 היום', '💻 Nasdaq 100 today'], s: { dataSource: 'NASDAQ100', grouping: 'sector', blockColor: 'change', mono: false } },
      { n: ['🗓 שבוע', '🗓 Week'], s: { grouping: 'sector', blockColor: 'Perf.W', mono: false } },
      { n: ['📆 חודש', '📆 Month'], s: { grouping: 'sector', blockColor: 'Perf.1M', mono: false } },
      { n: ['📈 מתחילת השנה', '📈 Year to date'], s: { grouping: 'sector', blockColor: 'Perf.YTD', mono: false } },
      { n: ['🔲 כל מניה שווה', '🔲 Every stock equal'], s: { grouping: 'no_group', blockColor: 'change', mono: true } },
    ],
    etf: [
      { n: ['📅 היום', '📅 Today'], s: { grouping: 'asset_class', blockColor: 'change', mono: false } },
      { n: ['🗓 שבוע', '🗓 Week'], s: { grouping: 'asset_class', blockColor: 'Perf.W', mono: false } },
      { n: ['📆 חודש', '📆 Month'], s: { grouping: 'asset_class', blockColor: 'Perf.1M', mono: false } },
      { n: ['📈 מתחילת השנה', '📈 Year to date'], s: { grouping: 'asset_class', blockColor: 'Perf.YTD', mono: false } },
      { n: ['🔲 בלי קיבוץ, גודל אחיד', '🔲 No grouping, equal size'], s: { grouping: 'no_group', blockColor: 'change', mono: true } },
    ],
  };

  const $ = (id) => document.getElementById(id);
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const nameOf = (list, v) => { const o = list.find((x) => x[0] === v); return o ? (he() ? o[1] : o[2]) : v; };

  function widget() {
    const box = $('hm-box'), m = cfg.market, c = cfg[m];
    box.innerHTML = '<div class="tradingview-widget-container__widget"></div>';
    $('hm-frame').classList.toggle('tall', !!cfg.tall); $('hm-frame').classList.toggle('dark', cfg.theme === 'dark');
    const base = { locale: he() ? 'he_IL' : 'en', symbolUrl: new URL('chart.html', location.href).href /* a click opens our candlestick page (Moshe: candles, not a line) */, colorTheme: cfg.theme, hasTopBar: true, isDataSetEnabled: true, isZoomEnabled: true, hasSymbolTooltip: true, width: '100%', height: '100%' };
    let src, conf;
    if (m === 'crypto') { src = 'embed-widget-crypto-coins-heatmap.js'; conf = Object.assign(base, { dataSource: c.dataSource, blockSize: c.blockSize, blockColor: c.blockColor, isMonoSize: !!c.mono }); }
    else if (m === 'stocks') { src = 'embed-widget-stock-heatmap.js'; conf = Object.assign(base, { exchanges: [], dataSource: c.dataSource, grouping: c.grouping, blockSize: 'market_cap_basic', blockColor: c.blockColor, isMonoSize: !!c.mono }); }
    else { src = 'embed-widget-etf-heatmap.js'; conf = Object.assign(base, { dataSource: 'AllUSEtf', grouping: c.grouping, blockColor: c.blockColor, isMonoSize: !!c.mono }); }
    const s = document.createElement('script'); s.src = 'https://s3.tradingview.com/external-embedding/' + src; s.async = true; s.text = JSON.stringify(conf); box.appendChild(s);
    const ld = $('hm-loading'); ld.textContent = W('טוען את המפה מ-TradingView…', 'Loading the map from TradingView…'); ld.hidden = false; setTimeout(() => { ld.hidden = true; }, 3500);
    paintNow();
  }

  function paintNow() {
    const m = cfg.market, c = cfg[m], O = OPT[m];
    const parts = m === 'crypto'
      ? [nameOf(O.dataSource, c.dataSource), W('גודל: ', 'size: ') + (c.mono ? nameOf(O.blockSize, 'mono') : nameOf(O.blockSize, c.blockSize)), W('צבע: שינוי ב-', 'colour: change over ') + nameOf(O.blockColor, c.blockColor)]
      : m === 'stocks' ? [nameOf(O.dataSource, c.dataSource), nameOf(O.grouping, c.grouping), W('גודל: ', 'size: ') + (c.mono ? nameOf(O.blockSize, 'mono') : nameOf(O.blockSize, 'market_cap_basic')), W('צבע: שינוי ב-', 'colour: change over ') + nameOf(O.blockColor, c.blockColor)]
      : [W('קרנות סל בארה"ב', 'US ETFs'), nameOf(O.grouping, c.grouping), W('גודל: ', 'size: ') + (c.mono ? nameOf(O.blockSize, 'mono') : nameOf(O.blockSize, 'vol')), W('צבע: שינוי ב-', 'colour: change over ') + nameOf(O.blockColor, c.blockColor)];
    $('hm-now').textContent = W('מוצג עכשיו: ', 'Showing: ') + parts.join(' · ') + W('. הבחירות שלך נשמרות לביקור הבא.', '. Your choices are saved for next time.');
  }

  function segRow(label, items, isOn, onPick) {
    const row = el('div', 'hm-row'); row.append(el('span', 'hm-lbl', label));
    const seg = el('div', 'seg-row');
    items.forEach(([v, a, b]) => { const bt = el('button', 'seg' + (isOn(v) ? ' on' : ''), he() ? a : b); bt.type = 'button'; bt.addEventListener('click', () => { onPick(v); save(); build(); widget(); }); seg.append(bt); });
    row.append(seg); return row;
  }

  function build() {
    const g = $('hm-groups'), p = $('hm-presets'), m = cfg.market, c = cfg[m], O = OPT[m];
    g.replaceChildren(); p.replaceChildren();
    // market tabs + display buttons
    const top = el('div', 'hm-row hm-top');
    const tabs = el('div', 'seg-row hm-tabs');
    [['crypto', '🪙 קריפטו', '🪙 Crypto'], ['stocks', '🏢 מניות', '🏢 Stocks'], ['etf', '📊 קרנות סל (ETF)', '📊 ETFs']].forEach(([v, a, b]) => { const bt = el('button', 'seg' + (m === v ? ' on' : ''), he() ? a : b); bt.type = 'button'; bt.addEventListener('click', () => { cfg.market = v; save(); build(); widget(); }); tabs.append(bt); });
    top.append(tabs, el('span', 'hm-grow'));
    const mk = (txt, title, fn) => { const bt = el('button', 'seg', txt); bt.type = 'button'; bt.title = title; bt.addEventListener('click', fn); return bt; };
    const disp = el('div', 'seg-row');
    disp.append(
      mk(cfg.theme === 'dark' ? W('☀️ בהיר', '☀️ Light') : W('🌙 כהה', '🌙 Dark'), W('ערכת צבעים', 'Colour theme'), () => { cfg.theme = cfg.theme === 'dark' ? 'light' : 'dark'; save(); build(); widget(); }),
      mk(cfg.tall ? W('↕ רגיל', '↕ Normal') : W('↕ גבוה', '↕ Tall'), W('גובה המפה', 'Map height'), () => { cfg.tall = !cfg.tall; save(); build(); widget(); }),
      mk(W('⛶ מסך מלא', '⛶ Full screen'), W('מסך מלא (Esc ליציאה)', 'Full screen (Esc to exit)'), () => { const f = $('hm-frame'); if (document.fullscreenElement) document.exitFullscreen(); else if (f.requestFullscreen) f.requestFullscreen(); }),
      mk(W('↺ ברירת מחדל', '↺ Defaults'), W('חזרה להגדרות ההתחלתיות', 'Back to the starting settings'), () => { cfg[m] = JSON.parse(JSON.stringify(DEF[m])); save(); build(); widget(); }));
    top.append(disp); g.append(top);
    // option rows
    if (m === 'crypto') {
      g.append(segRow(W(GROUP_NAME.dataSource[0], GROUP_NAME.dataSource[1]), O.dataSource, (v) => c.dataSource === v, (v) => { c.dataSource = v; }));
      g.append(segRow(W(GROUP_NAME.blockSize[0], GROUP_NAME.blockSize[1]), O.blockSize, (v) => (v === 'mono' ? c.mono : !c.mono && c.blockSize === v), (v) => { if (v === 'mono') c.mono = true; else { c.mono = false; c.blockSize = v; } }));
    } else if (m === 'stocks') {
      g.append(segRow(W(GROUP_NAME.dataSource[0], GROUP_NAME.dataSource[1]), O.dataSource, (v) => c.dataSource === v, (v) => { c.dataSource = v; }));
      g.append(segRow(W(GROUP_NAME.grouping[0], GROUP_NAME.grouping[1]), O.grouping, (v) => c.grouping === v, (v) => { c.grouping = v; }));
      g.append(segRow(W(GROUP_NAME.blockSize[0], GROUP_NAME.blockSize[1]), O.blockSize, (v) => (v === 'mono' ? c.mono : !c.mono), (v) => { c.mono = v === 'mono'; }));
    } else {
      g.append(segRow(W(GROUP_NAME.grouping[0], GROUP_NAME.grouping[1]), O.grouping, (v) => c.grouping === v, (v) => { c.grouping = v; }));
      g.append(segRow(W(GROUP_NAME.blockSize[0], GROUP_NAME.blockSize[1]), O.blockSize, (v) => (v === 'mono' ? c.mono : !c.mono), (v) => { c.mono = v === 'mono'; }));
    }
    g.append(segRow(W(GROUP_NAME.blockColor[0], GROUP_NAME.blockColor[1]), O.blockColor, (v) => c.blockColor === v, (v) => { c.blockColor = v; }));
    // presets
    p.append(el('span', 'hm-lbl', W('תצוגות מהירות', 'Quick views')));
    const ps = el('div', 'seg-row');
    PRESETS[m].forEach((pr) => { const same = Object.keys(pr.s).every((k) => c[k] === pr.s[k]); const bt = el('button', 'seg' + (same ? ' on' : ''), he() ? pr.n[0] : pr.n[1]); bt.type = 'button'; bt.addEventListener('click', () => { Object.assign(c, pr.s); save(); build(); widget(); }); ps.append(bt); });
    p.append(ps);
    help();
  }

  function help() {
    const m = cfg.market, h = $('hm-help');
    const P = (t) => '<p>' + t + '</p>';
    h.innerHTML = m === 'crypto' ? (he()
      ? P('<b>מה רואים:</b> כל ריבוע הוא מטבע. הגודל לפי מה שבחרת בשורה "גודל הריבוע" (ברירת מחדל: שווי שוק, ולכן ביטקוין הוא הריבוע הגדול). הצבע הוא השינוי במחיר בטווח שבחרת: ירוק עלייה, אדום ירידה, וככל שהצבע חזק יותר השינוי גדול יותר. הסולם בתחתית המפה מראה כמה אחוז כל צבע.') +
        P('<b>סינון:</b> "בלי ביטקוין" מגדיל את כל האלטים ומראה מי מוביל ביניהם. "בלי מטבעות יציבים" מוריד את USDT ו-USDC, שלא זזים ותופסים מקום. "DeFi" מציג רק מטבעות של מימון מבוזר.') +
        P('<b>גודל:</b> שווי שוק = כמה המטבע שווה היום. שווי מדולל = כמה הוא היה שווה אם כל המטבעות שעוד לא שוחררו היו בשוק (פער גדול מהשווי הרגיל = הרבה היצע עתידי). נפח 24 שעות = איפה המסחר הכי פעיל. גודל אחיד = כל מטבע אותו גודל, כדי לראות את הצבעים של המטבעות הקטנים.') +
        P('<b>צבע:</b> שעה, 4 שעות ו-24 שעות לטווח הקצר; שבוע עד שנה למגמה. "שינוי בנפח" = כמה הנפח גדל או קטן לעומת אתמול (קפיצה בנפח מסמנת עניין חדש). "תנודתיות" = כמה המחיר קפץ ביום. "גאפ" = הפער בין המחיר בפתיחת היום למחיר בסגירה של אתמול.') +
        P('<b>שימושים:</b> "אלטים בלבד" ו"שבוע" מראים רוטציה בין מטבעות. "איפה הכסף זז" מראה לאן נכנס מסחר חדש. "כל מטבע שווה" מראה את רוחב השוק: האם רוב המפה ירוקה או אדומה.') +
        P('<b>בתוך המפה:</b> מעבר עם העכבר מציג פרטים, לחיצה על ריבוע מקרבת אליו, וגלגלת העכבר מגדילה ומקטינה. בסרגל העליון של המפה יש את אותן אפשרויות, אבל שינוי שם לא נשמר לביקור הבא. הכפתורים כאן כן נשמרים.')
      : P('<b>What you see:</b> every block is a coin. Size follows the "Block size" row (default: market cap, so bitcoin is the big block). Colour is the price change over the chosen period: green up, red down, stronger colour = bigger move. The scale under the map shows the percent per colour.') +
        P('<b>Filter:</b> "Without bitcoin" enlarges all alts and shows who leads among them. "Without stablecoins" removes USDT and USDC, which do not move and take up space. "DeFi" shows decentralised-finance coins only.') +
        P('<b>Size:</b> market cap = what the coin is worth today. Fully diluted = what it would be worth with every unreleased coin on the market (a big gap = lots of future supply). 24h volume = where trading is most active. Equal size = every coin the same size, to see the colours of small coins.') +
        P('<b>Colour:</b> 1 hour, 4 hours and 24 hours for the short term; a week to a year for the trend. "Volume change" = how much volume grew or shrank versus yesterday (a jump marks new interest). "Volatility" = how much the price swung in a day. "Gap" = the difference between today\'s open and yesterday\'s close.') +
        P('<b>Uses:</b> "Alts only" and "Week" show rotation between coins. "Where money moves" shows where new trading is entering. "Every coin equal" shows market breadth: is most of the map green or red.') +
        P('<b>Inside the map:</b> hover for details, click a block to zoom in, and use the mouse wheel to zoom. The map\'s own top bar has the same options, but changes there are not saved; the buttons here are.'))
      : m === 'stocks' ? (he()
        ? P('<b>מה רואים:</b> כל ריבוע הוא מניה. בברירת המחדל: מניות ה-S&P 500, מקובצות לפי סקטור (טכנולוגיה, פיננסים, אנרגיה, בריאות ועוד), והגודל לפי שווי השוק, ולכן אפל, מיקרוסופט ואנבידיה הן הריבועים הגדולים. הצבע הוא השינוי במחיר בטווח שבחרת: ירוק עלייה, אדום ירידה.') +
          P('<b>למה זה מעניין לקריפטו:</b> ביטקוין נסחר הרבה פעמים כמו מניות טכנולוגיה, ובעיקר כמו הנאסד"ק. כשכל המפה ירוקה והטכנולוגיה מובילה, זה מצב "סיכון פתוח" (Risk-on) שבדרך כלל תומך גם בקריפטו. כשהכסף בורח לסקטורים הגנתיים (תשתיות, צריכה בסיסית, בריאות) והטכנולוגיה אדומה, זה מצב "סיכון סגור". בנוסף אפשר לראות מניות שקשורות לקריפטו, כמו MSTR, COIN ומניות הכרייה.') +
          P('<b>אפשרויות נוספות בסרגל העליון של המפה:</b> מדדים נוספים (דאו ג\'ונס, ראסל 2000, כל המניות בארה"ב ומדדים של מדינות אחרות), גודל לפי נפח או מחזור, וצבעים נוספים כמו נפח יחסי, גאפ ותנודתיות. שם הבחירה לא נשמרת לביקור הבא; הכפתורים כאן כן. לחיצה על מניה פותחת את גרף הנרות שלה.')
        : P('<b>What you see:</b> every block is a stock. By default: the S&P 500, grouped by sector (technology, finance, energy, health and more) and sized by market cap, so Apple, Microsoft and Nvidia are the big blocks. Colour is the price change over the chosen period: green up, red down.') +
          P('<b>Why it matters for crypto:</b> bitcoin often trades like tech stocks, especially the Nasdaq. When the whole map is green and tech leads, the market is risk-on, which usually supports crypto too. When money flees to defensive sectors (utilities, staples, health) and tech is red, the market is risk-off. You can also spot crypto-related stocks such as MSTR, COIN and the miners.') +
          P('<b>More options in the map\'s own top bar:</b> more indexes (Dow Jones, Russell 2000, all US stocks and other countries), size by volume or turnover, and more colours such as relative volume, gap and volatility. Those choices are not saved for next time; the buttons here are. Clicking a stock opens its candlestick chart.'))
      : (he()
        ? P('<b>מה רואים:</b> כל ריבוע הוא קרן סל (ETF) שנסחרת בארה"ב. בברירת המחדל הקרנות מקובצות לפי סוג הנכס (מניות, אג"ח, סחורות, מטבעות, קריפטו ועוד), והגודל לפי נפח המסחר. הצבע הוא השינוי במחיר בטווח שבחרת: ירוק עלייה, אדום ירידה.') +
          P('<b>למה זה מעניין לקריפטו:</b> רואים במבט אחד לאן הכסף הגדול זורם היום: למניות, לאג"ח, לזהב, או לקרנות הביטקוין והאת\'ריום (כמו IBIT). כשהקרנות של הקריפטו ירוקות והאג"ח אדומות, זה מצב "סיכון פתוח" (Risk-on).') +
          P('<b>אפשרויות נוספות בסרגל העליון של המפה:</b> מדינה, גודל לפי נפח של שבוע או חודש או לפי מחזור בדולרים, וצבע לפי תשואה כוללת (NAV) או לפי משקל 10 או 25 האחזקות הגדולות. שם הבחירה לא נשמרת לביקור הבא; הכפתורים כאן כן.')
        : P('<b>What you see:</b> every block is a US-listed exchange-traded fund. By default the funds are grouped by asset class (stocks, bonds, commodities, currencies, crypto and more) and sized by trading volume. Colour is the price change over the chosen period: green up, red down.') +
          P('<b>Why it matters for crypto:</b> you see at a glance where big money flows today: stocks, bonds, gold, or the bitcoin and ether funds (such as IBIT). When crypto funds are green and bonds red, the market is risk-on.') +
          P('<b>More options in the map\'s own top bar:</b> country, size by weekly or monthly volume or dollar turnover, and colour by total NAV return or the weight of the top 10 or 25 holdings. Those choices are not saved for next time; the buttons here are.'));
  }

  function start() {
    I.apply(); build(); widget();
    document.querySelectorAll('.lang-btn').forEach((b) => b.addEventListener('click', () => { I.set(I.lang === 'he' ? 'en' : 'he'); I.apply(); build(); widget(); }));
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
