/**
 * morning-sheet.gs — Google Apps Script for Moshe's account (written 2026-12-21).
 *
 * What it does: when GitHub asks (every morning ~06:30), it READS one tab of the "Alchemists Watchlist new" sheet
 * (view permission is enough; the script never writes to the sheet) and returns the cells as JSON: text, colors, bold,
 * alignment, merged cells, column widths. The site (assets/morning.js) draws the same table in the "בוקר טוב, מניות חמות" strip.
 * It runs in Google's cloud under Moshe's account: no computer, no Claude.
 *
 * Setup (once): script.google.com -> New project -> paste this file -> Deploy -> New deployment -> type "Web app"
 * -> Execute as: Me -> Who has access: Anyone -> Deploy -> authorize -> copy the Web app URL and send it to Claude.
 */
var SHEET_ID = '1LPmHcs8poJTTMxtkiMVZDXmidM-5GEE86TWYx5PghyU';
var GID = 1139069919;
var MAX_ROWS = 60;
var MAX_COLS = 24;

function doGet() {
  var out;
  try {
    out = readTab_();
  } catch (e) {
    out = { ok: false, error: String(e) };
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

function readTab_() {
  var ss = SpreadsheetApp.openById(SHEET_ID);
  var sh = null;
  ss.getSheets().forEach(function (s) { if (s.getSheetId() === GID) sh = s; });
  if (!sh) return { ok: false, error: 'tab not found' };
  var lastRow = Math.min(MAX_ROWS, Math.max(sh.getLastRow() + 2, 8));
  var lastCol = Math.min(MAX_COLS, Math.max(sh.getLastColumn(), 6));
  var rng = sh.getRange(1, 1, lastRow, lastCol);
  var vals = rng.getDisplayValues(), bg = rng.getBackgrounds(), fc = rng.getFontColors(), fw = rng.getFontWeights(),
      fs = rng.getFontSizes(), ha = rng.getHorizontalAlignments(), va = rng.getVerticalAlignments(), dv = rng.getDataValidations(), fst = rng.getFontStyles();
  var cols = [], rows = [];
  for (var c = 1; c <= lastCol; c++) cols.push(sh.isColumnHiddenByUser(c) ? 0 : sh.getColumnWidth(c));
  for (var r = 1; r <= lastRow; r++) rows.push(sh.isRowHiddenByUser(r) ? 0 : sh.getRowHeight(r));
  var cells = [];
  for (var i = 0; i < lastRow; i++) {
    var line = [];
    for (var j = 0; j < lastCol; j++) {
      var d = dv[i][j];
      var cb = !!(d && d.getCriteriaType && d.getCriteriaType() === SpreadsheetApp.DataValidationCriteria.CHECKBOX);
      line.push({ v: vals[i][j], bg: bg[i][j], fc: fc[i][j], b: fw[i][j] === 'bold' ? 1 : 0, i: fst[i][j] === 'italic' ? 1 : 0, s: fs[i][j], h: ha[i][j], a: va[i][j], cb: cb ? 1 : 0 });
    }
    cells.push(line);
  }
  var merges = rng.getMergedRanges().map(function (m) { return [m.getRow() - 1, m.getColumn() - 1, m.getNumRows(), m.getNumColumns()]; });
  return { ok: true, title: ss.getName(), tab: sh.getName(), updated: new Date().toISOString(), cols: cols, rows: rows, merges: merges, cells: cells };
}
