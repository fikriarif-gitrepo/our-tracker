/**
 * Our Daily Tracker – Google Drive bridge (Apps Script)
 * ------------------------------------------------------
 * The app's data lives in Firebase. This script does three jobs:
 *   1. Saves receipt photos/PDFs into a Google Drive folder (owned by you, shared with your wife).
 *   2. One-time export of your old Google Sheet data so the app can import it into Firebase.
 *   3. Phone notifications: partner alerts and daily reminders (bills, renewals, to-dos).
 *      One-time setup: docs/Notifications_Setup.md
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

    if (req.action === 'notifyStatus') return json_({ ok: true, status: notifyStatus_() });
    if (req.action === 'notify') return json_(notifyPartner_(req));
    if (req.action === 'testpush') return json_(testPush_(req));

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

// ================================================================== NOTIFICATIONS
// Needs a Firebase service-account key saved in Script Properties as SERVICE_ACCOUNT
// (run setupNotifications() once – see docs/Notifications_Setup.md). The key never goes in GitHub.

var TZ = 'Asia/Kuala_Lumpur';
var MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

/** STEP 1 – paste the whole JSON key file between the backticks, run this once, then delete it again. */
function saveServiceAccount() {
  var json = String.raw``;   // ← paste the .json key between the two backticks (keep String.raw in front)
  if (!json.trim()) throw new Error('Paste the service-account JSON between the backticks first.');
  var sa = JSON.parse(json);
  if (!sa.client_email || !sa.private_key || !sa.project_id) throw new Error('This does not look like a service-account key.');
  PropertiesService.getScriptProperties().setProperty('SERVICE_ACCOUNT', JSON.stringify(sa));
  Logger.log('✅ Key saved for ' + sa.client_email + '. Now DELETE the pasted key from this function and save.');
}

/** STEP 2 – run once: checks the key and turns on the hourly reminder check. */
function setupNotifications() {
  var st = notifyStatus_();
  if (!st.serviceAccount) throw new Error('Run saveServiceAccount() first.');
  getAccessToken_(true);                         // fails here if the key is wrong
  var doc = fsGet_('meta/settings');
  if (!doc) throw new Error('Could not read the app data – check the project in the key matches your Firebase project.');
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'sendReminders') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('sendReminders').timeBased().everyHours(1).create();
  Logger.log('✅ Notifications ready. Reminders are checked every hour. Devices registered: ' + countDevices_(doc));
}

function notifyStatus_() {
  var p = PropertiesService.getScriptProperties();
  var hasTrigger = ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'sendReminders'; });
  return { serviceAccount: !!p.getProperty('SERVICE_ACCOUNT'), reminders: hasTrigger };
}

// ------------------------------------------------------------------ partner alerts + test
function notifyPartner_(req) {
  var settings = fsGet_('meta/settings');
  if (!settings) return { ok: false, error: 'Notifications are not set up yet.' };
  var from = String(req.from || '').toLowerCase();
  var people = settings.people || [];
  var sent = 0;
  people.forEach(function (p) {
    if (!p.name || p.name === req.fromName) return;                  // not the sender
    if (from && p.email && p.email.toLowerCase() === from) return;
    var prefs = (settings.notify || {})[p.name] || {};
    if (prefs.partner === false) return;
    sent += pushTo_(settings, p.name, { title: String(req.title || 'Our Daily Tracker').slice(0, 80),
      body: String(req.body || '').slice(0, 180), tab: req.tab || '' });
  });
  return { ok: true, sent: sent };
}

function testPush_(req) {
  var settings = fsGet_('meta/settings');
  if (!settings) return { ok: false, error: 'Could not read app settings.' };
  var n = pushTo_(settings, req.name, { title: '🔔 Test notification', body: 'Notifications are working on this phone.', tab: 'home' }, req.token);
  return n ? { ok: true, sent: n } : { ok: false, error: 'No phone registered for ' + req.name + ' yet.' };
}

// ------------------------------------------------------------------ daily reminders (runs every hour)
function sendReminders() {
  var settings = fsGet_('meta/settings');
  if (!settings) return;
  var now = new Date();
  var hour = Number(Utilities.formatDate(now, TZ, 'H'));
  var today = Utilities.formatDate(now, TZ, 'yyyy-MM-dd');
  var people = (settings.people || []).filter(function (p) { return p.name; });
  var due = people.filter(function (p) {
    var pr = (settings.notify || {})[p.name] || {};
    var h = pr.hour === undefined || pr.hour === '' ? 9 : Number(pr.hour);
    return h === hour && (settings.lastReminder || {})[p.name] !== today;
  });
  if (!due.length) return;

  var bills = fsList_('commitments'), todos = fsList_('todo');
  var renew = fsList_('vehicles').concat(fsList_('home'));
  var names = people.map(function (p) { return p.name; });

  due.forEach(function (p) {
    var pr = (settings.notify || {})[p.name] || {};
    var lines = buildReminders_(p.name, names, pr, today, bills, todos, renew);
    if (lines.length) {
      var title = lines.length === 1 ? lines[0].title : '📋 ' + lines.length + ' things need attention';
      var body = lines.length === 1 ? lines[0].body : lines.slice(0, 4).map(function (l) { return '• ' + l.title; }).join('\n') + (lines.length > 4 ? '\n…and ' + (lines.length - 4) + ' more' : '');
      pushTo_(settings, p.name, { title: title, body: body, tab: lines.length === 1 ? lines[0].tab : 'home' });
    }
    fsPatch_('meta/settings', { lastReminder: obj_(p.name, today) }, ['lastReminder.' + fieldPath_(p.name)]);
  });
}

/** Works out which reminders one person should get today. Pure function (easy to test). */
function buildReminders_(name, names, pr, today, bills, todos, renew) {
  var out = [];
  var before = pr.daysBefore === undefined || pr.daysBefore === '' ? 3 : Number(pr.daysBefore);
  var t = parseYmd_(today), y = t.getFullYear(), m = t.getMonth(), d = t.getDate();
  var mine = function (who) { return !who || who === name || who === 'Both' || who === 'Joint' || names.indexOf(who) < 0; };

  if (pr.bills !== false) {
    bills.forEach(function (b) {
      if (!b.item || !billDue_(b, y, m) || billPaid_(b, y, m) || !mine(b.paidBy)) return;
      var dd = Number(b.dueDay) || 0;
      var amt = 'RM ' + money_(lastAmt_(b, y, m));
      if (!dd) { if (d === 1) out.push({ title: '💳 ' + b.item + ' due this month', body: amt, tab: 'money', k: 50 }); return; }
      var diff = dd - d;
      if (diff === before && before > 0) out.push({ title: '💳 ' + b.item + ' due in ' + before + ' day' + (before > 1 ? 's' : ''), body: amt + ' · due ' + ord_(dd), tab: 'money', k: diff });
      else if (diff === 0) out.push({ title: '💳 ' + b.item + ' due today', body: amt, tab: 'money', k: 0 });
      else if (diff < 0 && (-diff === 1 || -diff % 3 === 0)) out.push({ title: '⚠️ ' + b.item + ' is ' + (-diff) + ' day' + (diff < -1 ? 's' : '') + ' late', body: amt + ' · was due ' + ord_(dd), tab: 'money', k: diff });
    });
  }
  if (pr.renewals !== false) {
    renew.forEach(function (r) {
      if (!r.due || r.status === 'Done') return;
      var diff = daysBetween_(today, r.due);
      var label = (r.asset || '') + ' · ' + (r.item || '');
      var cost = r.est ? 'About RM ' + money_(r.est) : '';
      if (diff === 14 || diff === 7 || diff === 1) out.push({ title: '🔧 ' + label + ' in ' + diff + ' day' + (diff > 1 ? 's' : ''), body: cost || 'Due ' + r.due, tab: 'due', k: diff });
      else if (diff === 0) out.push({ title: '🔧 ' + label + ' due today', body: cost, tab: 'due', k: 0 });
      else if (diff < 0 && -diff % 7 === 0) out.push({ title: '⚠️ ' + label + ' overdue', body: (-diff) + ' days overdue', tab: 'due', k: diff });
    });
  }
  if (pr.todos !== false) {
    todos.forEach(function (x) {
      if (!x.task || x.done === true || !x.due || !mine(x.who)) return;
      var diff = daysBetween_(today, x.due);
      if (diff === 1) out.push({ title: '✅ Tomorrow: ' + x.task, body: x.notes || 'To-do', tab: 'todo', k: 1 });
      else if (diff === 0) out.push({ title: '✅ Today: ' + x.task, body: x.notes || 'To-do', tab: 'todo', k: 0 });
      else if (diff < 0 && (-diff === 1 || -diff % 3 === 0)) out.push({ title: '⏰ Overdue: ' + x.task, body: (-diff) + ' day' + (diff < -1 ? 's' : '') + ' late', tab: 'todo', k: diff });
    });
  }
  out.sort(function (a, b) { return a.k - b.k; });
  return out;
}

// bill helpers – same rules as the app
function ymKey_(y, m) { return y + '-' + ('0' + (m + 1)).slice(-2); }
function billDue_(b, y, m) {
  var k = ymKey_(y, m);
  if (b.from && k < b.from) return false;
  if (b.end && k > b.end) return false;
  var f = b.freq || 'Monthly', dm = Math.max(0, MON.indexOf(b.dueMonth));
  if (f === 'Yearly') return m === dm;
  if (f === 'Quarterly') return ((m - dm) % 3 + 3) % 3 === 0;
  return true;
}
function billPaid_(b, y, m) {
  if (b.pay && b.pay[ymKey_(y, m)]) return true;
  return !!(b.paid && b.paid[String(y)] && b.paid[String(y)][m]);
}
function lastAmt_(b, y, m) {
  for (var i = 1; i <= 12; i++) {
    var mm = m - i, yy = y; while (mm < 0) { mm += 12; yy--; }
    var p = b.pay && b.pay[ymKey_(yy, mm)];
    if (p && p.amt !== '' && p.amt != null) return Number(p.amt);
  }
  return Number(b.amount) || 0;
}
function parseYmd_(s) { var a = String(s).split('-'); return new Date(+a[0], +a[1] - 1, +a[2]); }
function daysBetween_(a, b) { return Math.round((parseYmd_(b) - parseYmd_(a)) / 864e5); }
function money_(n) { n = Number(n) || 0; return n % 1 ? n.toFixed(2) : String(n); }
function ord_(n) { var s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); }
function obj_(k, v) { var o = {}; o[k] = v; return o; }
function fieldPath_(k) { return /^[A-Za-z_][A-Za-z0-9_]*$/.test(k) ? k : '`' + String(k).replace(/`/g, '\\`') + '`'; }
function countDevices_(settings) { var n = 0; var dv = settings.devices || {}; Object.keys(dv).forEach(function (k) { n += Object.keys(dv[k] || {}).length; }); return n; }

// ------------------------------------------------------------------ push (FCM HTTP v1)
/** Sends to every registered phone of one person. Returns how many phones got it. */
function pushTo_(settings, name, msg, onlyToken) {
  var devs = ((settings.devices || {})[name]) || {};
  var sa = serviceAccount_(), token = getAccessToken_();
  var sent = 0, dead = [];
  Object.keys(devs).forEach(function (id) {
    var d = devs[id] || {};
    if (!d.token || (onlyToken && d.token !== onlyToken)) return;
    var res = UrlFetchApp.fetch('https://fcm.googleapis.com/v1/projects/' + sa.project_id + '/messages:send', {
      method: 'post', contentType: 'application/json', muteHttpExceptions: true,
      headers: { Authorization: 'Bearer ' + token },
      payload: JSON.stringify({ message: {
        token: d.token,
        data: { title: msg.title, body: msg.body || '', tab: msg.tab || '' },
        webpush: { headers: { Urgency: 'high', TTL: '86400' } }
      } })
    });
    var code = res.getResponseCode();
    if (code === 200) sent++;
    else if (code === 404 || /UNREGISTERED|INVALID_ARGUMENT/.test(res.getContentText())) dead.push(id);
    else Logger.log('Push failed for ' + name + ': ' + code + ' ' + res.getContentText().slice(0, 300));
  });
  if (dead.length) {          // phone removed the app or turned notifications off: forget it
    var mask = dead.map(function (id) { return 'devices.' + fieldPath_(name) + '.' + fieldPath_(id); });
    try { fsPatch_('meta/settings', {}, mask); } catch (e) { Logger.log(e); }
  }
  return sent;
}

// ------------------------------------------------------------------ Google auth (service account → access token)
function serviceAccount_() {
  var raw = PropertiesService.getScriptProperties().getProperty('SERVICE_ACCOUNT');
  if (!raw) throw new Error('Notifications not set up – run saveServiceAccount() and setupNotifications().');
  return JSON.parse(raw);
}
function getAccessToken_(fresh) {
  var cache = CacheService.getScriptCache();
  if (!fresh) { var c = cache.get('GTOKEN'); if (c) return c; }
  var sa = serviceAccount_();
  var now = Math.floor(Date.now() / 1000);
  var b64 = function (x) { return Utilities.base64EncodeWebSafe(x).replace(/=+$/, ''); };
  var head = b64(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  var claim = b64(JSON.stringify({ iss: sa.client_email, sub: sa.client_email, aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600,
    scope: 'https://www.googleapis.com/auth/datastore https://www.googleapis.com/auth/firebase.messaging' }));
  var sig = b64(Utilities.computeRsaSha256Signature(head + '.' + claim, sa.private_key));
  var res = UrlFetchApp.fetch('https://oauth2.googleapis.com/token', { method: 'post', muteHttpExceptions: true,
    payload: { grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: head + '.' + claim + '.' + sig } });
  var j = JSON.parse(res.getContentText());
  if (!j.access_token) throw new Error('Google refused the service-account key: ' + res.getContentText().slice(0, 200));
  cache.put('GTOKEN', j.access_token, 3000);
  return j.access_token;
}

// ------------------------------------------------------------------ Firestore REST (read app data)
function fsBase_() { return 'https://firestore.googleapis.com/v1/projects/' + serviceAccount_().project_id + '/databases/(default)/documents/households/main/'; }
function fsGet_(path) {
  var res = UrlFetchApp.fetch(fsBase_() + path, { headers: { Authorization: 'Bearer ' + getAccessToken_() }, muteHttpExceptions: true });
  if (res.getResponseCode() !== 200) { Logger.log('Firestore read failed ' + res.getResponseCode() + ': ' + res.getContentText().slice(0, 200)); return null; }
  return fromFs_({ mapValue: { fields: JSON.parse(res.getContentText()).fields || {} } });
}
function fsList_(col) {
  var out = [], page = '';
  do {
    var res = UrlFetchApp.fetch(fsBase_() + col + '?pageSize=300' + (page ? '&pageToken=' + encodeURIComponent(page) : ''),
      { headers: { Authorization: 'Bearer ' + getAccessToken_() }, muteHttpExceptions: true });
    if (res.getResponseCode() !== 200) break;
    var j = JSON.parse(res.getContentText());
    (j.documents || []).forEach(function (d) { var o = fromFs_({ mapValue: { fields: d.fields || {} } }); o._id = d.name.split('/').pop(); out.push(o); });
    page = j.nextPageToken || '';
  } while (page);
  return out;
}
/** Updates only the given fields (mask) of a document. Fields in the mask but missing from data are deleted. */
function fsPatch_(path, data, mask) {
  var url = fsBase_() + path + '?' + mask.map(function (m) { return 'updateMask.fieldPaths=' + encodeURIComponent(m); }).join('&');
  var res = UrlFetchApp.fetch(url, { method: 'patch', contentType: 'application/json', muteHttpExceptions: true,
    headers: { Authorization: 'Bearer ' + getAccessToken_() }, payload: JSON.stringify({ fields: toFs_(data).mapValue.fields }) });
  if (res.getResponseCode() !== 200) Logger.log('Firestore update failed ' + res.getResponseCode() + ': ' + res.getContentText().slice(0, 200));
}
function fromFs_(v) {
  if (!v) return null;
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return v.doubleValue;
  if ('booleanValue' in v) return v.booleanValue;
  if ('nullValue' in v) return null;
  if ('timestampValue' in v) return v.timestampValue;
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(fromFs_);
  if ('mapValue' in v) { var o = {}, f = v.mapValue.fields || {}; Object.keys(f).forEach(function (k) { o[k] = fromFs_(f[k]); }); return o; }
  return null;
}
function toFs_(x) {
  if (x === null || x === undefined) return { nullValue: null };
  if (typeof x === 'boolean') return { booleanValue: x };
  if (typeof x === 'number') return Number.isInteger(x) ? { integerValue: String(x) } : { doubleValue: x };
  if (typeof x === 'string') return { stringValue: x };
  if (Array.isArray(x)) return { arrayValue: { values: x.map(toFs_) } };
  var f = {}; Object.keys(x).forEach(function (k) { f[k] = toFs_(x[k]); }); return { mapValue: { fields: f } };
}
