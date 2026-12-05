/**
 * Our Daily Tracker – Google Drive bridge (Apps Script)
 * ------------------------------------------------------
 * The app's data now lives in Firebase. This small script does two jobs:
 *   1. Saves receipt photos/PDFs into a Google Drive folder (owned by you, shared with your wife).
 *   2. One-time export of your old Google Sheet data so the app can import it into Firebase.
 *
 * Install: in your tracker Google Sheet ▸ Extensions ▸ Apps Script, replace Code.gs with this file,
 * delete Index.html, set WIFE_EMAIL below, run setup() once, then deploy as a web app
 * (Execute as: Me, Who has access: Anyone). Full steps in Firebase_Setup_Guide.md.
 */

var WIFE_EMAIL = 'wife.email@gmail.com';   // ← her Gmail, so she can open the receipts
var FOLDER_NAME = 'Our Daily Tracker – Receipts';

// ------------------------------------------------------------------ one-time setup
/** Run once from the editor (select "setup" ▸ Run). Creates the folder and your secret key. */
function setup() {
  var p = PropertiesService.getScriptProperties();
  if (!p.getProperty('KEY')) p.setProperty('KEY', Utilities.getUuid().replace(/-/g, ''));
  var folder = folder_();
  if (WIFE_EMAIL && WIFE_EMAIL.indexOf('@') > 0 && WIFE_EMAIL !== 'wife.email@gmail.com') {
    try { folder.addEditor(WIFE_EMAIL); } catch (e) { Logger.log('Could not share folder: ' + e); }
  }
  Logger.log('✅ Setup done.');
  Logger.log('Receipts folder: ' + folder.getUrl());
  Logger.log('Your secret key (paste into the app ▸ Settings ▸ Receipts & import): ' + p.getProperty('KEY'));
}

/** Run if you lose the key. */
function showKey() { Logger.log(PropertiesService.getScriptProperties().getProperty('KEY')); }

/** Run to make a new key (the old one stops working). */
function resetKey() {
  PropertiesService.getScriptProperties().setProperty('KEY', Utilities.getUuid().replace(/-/g, ''));
  showKey();
}

function folder_() {
  var p = PropertiesService.getScriptProperties();
  var id = p.getProperty('FOLDER_ID');
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) {} }
  var f = DriveApp.createFolder(FOLDER_NAME);
  p.setProperty('FOLDER_ID', f.getId());
  return f;
}

/** Each person gets their own sub-folder (e.g. "Receipts/Fikri", "Receipts/Aisyah"). */
function personFolder_(owner) {
  var root = folder_();
  var name = String(owner || '').replace(/[\\\/:*?"<>|]+/g, '').trim().slice(0, 40);
  if (!name) return root;
  var p = PropertiesService.getScriptProperties();
  var key = 'SUB_' + name.toLowerCase();
  var id = p.getProperty(key);
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) {} }
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var it = root.getFoldersByName(name);
    var sub = it.hasNext() ? it.next() : root.createFolder(name);
    p.setProperty(key, sub.getId());
    return sub;
  } finally { lock.releaseLock(); }
}

// ------------------------------------------------------------------ web endpoints
function doGet() {
  return json_({ ok: true, service: 'Our Daily Tracker bridge', time: new Date().toISOString() });
}

function doPost(e) {
  try {
    var req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var key = PropertiesService.getScriptProperties().getProperty('KEY');
    if (!key) return json_({ ok: false, error: 'Bridge not set up yet – run setup() in Apps Script.' });
    if (req.key !== key) return json_({ ok: false, error: 'Wrong key – check Settings ▸ Receipts & import.' });

    if (req.action === 'ping') return json_({ ok: true });

    if (req.action === 'upload') {
      if (!req.data) return json_({ ok: false, error: 'Empty file' });
      if (req.data.length > 14 * 1024 * 1024) return json_({ ok: false, error: 'File too large (max ~10 MB)' });
      var stamp = Utilities.formatDate(new Date(), 'Asia/Kuala_Lumpur', 'yyyy-MM-dd_HHmmss');
      var safe = String(req.name || 'receipt').replace(/[^\w.\- ]+/g, '_').slice(-60);
      var who = String(req.by || '').replace(/[^\w.@-]+/g, '');
      var blob = Utilities.newBlob(Utilities.base64Decode(req.data), req.mime || 'application/octet-stream', stamp + '_' + safe);
      var file = personFolder_(req.owner || req.by).createFile(blob);
      if (who) file.setDescription('Uploaded by ' + who + ' via Our Daily Tracker');
      return json_({ ok: true, url: file.getUrl(), id: file.getId() });
    }

    if (req.action === 'export') return json_({ ok: true, data: exportSheet_() });

    return json_({ ok: false, error: 'Unknown action' });
  } catch (err) {
    return json_({ ok: false, error: String(err && err.message || err) });
  }
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

// ------------------------------------------------------------------ export old sheet data
var CFG = {
  Commitments: { first: 5, last: 54, months: 7,
    fields: { item: 1, category: 2, amount: 3, dueDay: 4, paidBy: 5, notes: 6, tax: 19, claimBy: 20 } },
  Groceries: { first: 5, fields: { item: 1, category: 2, stock: 3, min: 4, unit: 5, price: 6, notes: 8 } },
  Spending: { first: 5, fields: { date: 1, category: 2, desc: 3, amount: 4, paidBy: 5, payment: 6, receipt: 7, tax: 8, claimBy: 9 } },
  Planner: { first: 5, fields: { start: 1, end: 2, who: 3, type: 4, title: 5, notes: 6 } },
  Vehicles: { first: 5, fields: { asset: 1, item: 2, due: 3, est: 4, actual: 5, status: 6, extra: 9, notes: 10, receipt: 11 } },
  Home: { first: 5, fields: { asset: 1, item: 2, due: 3, est: 4, actual: 5, status: 6, extra: 9, notes: 10, receipt: 11 } },
  Todo: { first: 5, fields: { task: 1, who: 2, due: 3, priority: 4, done: 5, notes: 6, doneOn: 7 } },
  Meals: { first: 5, fields: { date: 1, meal: 2, dish: 3, ingredients: 4, cook: 5, notes: 6 } }
};
var LIST_KEYS = ['paidBy', 'who', 'commitCat', 'groceryCat', 'spendCat', 'payment', 'plannerType',
                 'vehicles', 'vehicleItem', 'homeItem', 'status', 'months', 'taxRelief', 'taxLimit', 'priority', 'meal'];

function exportSheet_() {
  var ss = SpreadsheetApp.getActive();
  var tz = ss.getSpreadsheetTimeZone();
  var out = { exportedAt: new Date().toISOString(), year: Number(Utilities.formatDate(new Date(), tz, 'yyyy')) };
  // settings
  var st = ss.getSheetByName('Settings');
  if (st) {
    out.names = st.getRange('B4:B5').getDisplayValues().map(function (r) { return r[0]; });
    var cols = Math.min(16, st.getMaxColumns());
    var grid = st.getRange(9, 1, 22, cols).getDisplayValues();
    var raw = st.getRange(9, 1, 22, cols).getValues();
    out.lists = {};
    LIST_KEYS.forEach(function (k, i) {
      if (i >= cols) return;
      out.lists[k] = grid.map(function (r) { return String(r[i]).trim(); }).filter(String);
    });
    out.taxLimits = {};
    if (cols >= 14) raw.forEach(function (r) { var n = String(r[12]).trim(); if (n) out.taxLimits[n] = Number(r[13]) || 0; });
  }
  Object.keys(CFG).forEach(function (name) {
    var cfg = CFG[name], sh = ss.getSheetByName(name);
    out[name] = [];
    if (!sh) return;
    var last = cfg.last || sh.getLastRow();
    if (last < cfg.first) return;
    var want = 0;
    Object.keys(cfg.fields).forEach(function (k) { want = Math.max(want, cfg.fields[k]); });
    if (cfg.months) want = Math.max(want, cfg.months + 11);
    var width = Math.min(want, sh.getMaxColumns());
    var vals = sh.getRange(cfg.first, 1, last - cfg.first + 1, width).getValues();
    vals.forEach(function (row) {
      if (String(row[0]).trim() === '') return;
      var o = {};
      Object.keys(cfg.fields).forEach(function (k) {
        var c = cfg.fields[k];
        var v = c <= width ? row[c - 1] : '';
        if (v instanceof Date) v = Utilities.formatDate(v, tz, 'yyyy-MM-dd');
        if (k === 'done') v = v === true;
        o[k] = v;
      });
      if (cfg.months) o.months = row.slice(cfg.months - 1, cfg.months + 11).map(function (v) { return v === true; });
      out[name].push(o);
    });
  });
  return out;
}
