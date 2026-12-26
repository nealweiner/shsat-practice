// SHSAT activity log endpoint, deployed as a standalone Apps Script web app (Execute as me,
// access: Anyone) that writes to the "SHSAT activity log" sheet by ID. The deployed URL is LOG_URL in config.js.
// The URL is not a secret, so reading needs a key. Run setup() once: it makes the key and
// prints it in the execution log. Enter it on the parent page, once per device.
//   POST [events]               adds rows (the old public sites; refused after lockWrites())
//   POST {key, events}          adds rows
//   POST {key, read: true}      returns every row as JSON
//   GET                         returns [] and no data
var SHEET_ID = '172X4ApQUVm8ewjz8CzzI-_iLRdMyuItskyvPfCcmJW4';
var COLS = ['ts', 'app', 'device', 'session', 'kind', 'form', 'block', 'n', 'tag', 'chosen', 'correct', 'ok', 'secs', 'score', 'title'];

function sheet() {
  var ss = SpreadsheetApp.openById(SHEET_ID);
  var sh = ss.getSheetByName('log') || ss.insertSheet('log');
  if (sh.getLastRow() === 0) sh.appendRow(COLS);
  return sh;
}

function props() { return PropertiesService.getScriptProperties(); }
function setup() {
  if (!props().getProperty('LOG_KEY')) props().setProperty('LOG_KEY', Utilities.getUuid().replace(/-/g, '').slice(0, 20));
  Logger.log('Log key: ' + props().getProperty('LOG_KEY'));
}
// Run once the old public sites are gone: from then on, adding rows needs the key too.
function lockWrites() { props().setProperty('LOCK_WRITES', 'yes'); }

function json(x) { return ContentService.createTextOutput(JSON.stringify(x)).setMimeType(ContentService.MimeType.JSON); }

function doPost(e) {
  var body = JSON.parse(e.postData.contents);
  var key = props().getProperty('LOG_KEY'), keyed = !!key && !!body && body.key === key;
  if (body && body.read) return json(keyed ? { ok: true, rows: allRows() } : { ok: false, error: 'wrong key' });
  if (!keyed && props().getProperty('LOCK_WRITES')) return json({ ok: false, error: 'wrong key' });
  var events = Array.isArray(body) ? body : body.events || [body];
  var rows = events.map(function (ev) { return COLS.map(function (c) { return ev[c] == null ? '' : ev[c]; }); });
  var sh = sheet();
  // text format first, or Sheets turns a score like "7/8" into a date
  if (rows.length) sh.getRange(sh.getLastRow() + 1, 1, rows.length, COLS.length).setNumberFormat('@').setValues(rows);
  return ContentService.createTextOutput('ok');
}

function doGet() { return json([]); }

function allRows() {
  var sh = sheet(), n = sh.getLastRow();
  var rows = n > 1 ? sh.getRange(2, 1, n - 1, COLS.length).getValues() : [];
  return rows.map(function (r) { var o = {}; COLS.forEach(function (c, i) { o[c] = r[i]; }); return o; });
}
