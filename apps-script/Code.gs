const SPREADSHEET_ID = '1vFE9pWV26YolJaNOlpeGJevL5BXjsRIZ60Dhid0Fmqo';
const SHEET_NAME = 'Araç Öneri';
const EVAL_SHEET_NAME = 'Alış Değerlendirme';
const SELL_SHEET_NAME = 'Satış Değerlendirme';
const CLIENTS_SHEET_NAME = 'Clients';
// "Satış Değerlendirme" sayfasındaki 11 kaporta parçası sütunu, önden arkaya doğru —
// handleSellSubmit/findLastSellRow_ bu sırayla D-N sütunlarına yazar/okur.
const SELL_PANEL_COLUMNS = [
  'Kaput', 'SolÖnÇamurluk', 'SağÖnÇamurluk', 'SolÖnKapı', 'SağÖnKapı',
  'Tavan', 'SolArkaKapı', 'SağArkaKapı', 'SolArkaÇamurluk', 'SağArkaÇamurluk',
  'Bagaj',
];
const MAX_CELL_LENGTH = 2000; // tek hücreye yazılacak metin üst sınırı
const CLIENT_CACHE_TTL = 3600; // saniye — doğrulanmış secret hash'i önbellekte bu kadar tutulur
const MAX_FOLLOWUPS = 5; // uzman ilk kez yanıtladıktan sonra kullanıcının gönderebileceği takip mesajı hakkı
const FOLLOWUP_MAX_LENGTH = 500; // tek takip mesajının üst sınırı (istemcideki sabitle aynı)

// Sheets sekmesi her açıldığında üstte "Danışmanlık" menüsü belirir — uzman
// yanıt hücresini elle silip yeniden yazmak zorunda kalmasın diye eklendi
// (aksi halde önceki yanıtı silmezse yeni yanıtı nereye/nasıl ekleyeceğini
// bilemiyordu, silerse de müşteri tarafında o mesaj sohbetten kaybolurdu).
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('Danışmanlık')
    .addItem('Seçili Satıra Yanıt Ekle', 'addReplyToActiveRow')
    .addToUi();
}

// Aktif hücrenin bulunduğu satıra ("Araç Öneri", "Alış Değerlendirme" veya
// "Satış Değerlendirme" sayfasında) yeni bir uzman yanıtı ekler: önceki yanıt SİLİNMEZ, boş satırla
// ayrılmış şekilde altına eklenir ve durum HAZIR'a çekilir. Sonuç, istemcide
// (bkz. useConversationHistory.ts#splitExpertBlocks) her yanıtın kendi ayrı
// mesaj balonu olarak görünmesidir — uzmanın tek yapması gereken bu menüyü
// kullanıp yeni yanıt metnini yazmak, hücreyle hiç uğraşmasına gerek yok.
function addReplyToActiveRow() {
  const ui = SpreadsheetApp.getUi();
  const sheet = SpreadsheetApp.getActiveSheet();
  const name = sheet.getName();

  let answerCol, statusCol;
  if (name === SHEET_NAME) { answerCol = 14; statusCol = 13; }
  else if (name === EVAL_SHEET_NAME) { answerCol = 8; statusCol = 7; }
  else if (name === SELL_SHEET_NAME) { answerCol = SELL_COL.price; statusCol = SELL_COL.status; }
  else {
    ui.alert('Bu menü yalnızca "Araç Öneri", "Alış Değerlendirme" veya "Satış Değerlendirme" sayfalarında çalışır.');
    return;
  }

  const row = sheet.getActiveCell().getRow();
  if (row < 2) {
    ui.alert('Lütfen bir istek satırı seçin (ilk satır başlık satırıdır).');
    return;
  }

  const result = ui.prompt('Yanıt Ekle', 'Müşteriye gönderilecek yanıtı yazın:', ui.ButtonSet.OK_CANCEL);
  if (result.getSelectedButton() !== ui.Button.OK) return;
  const reply = String(result.getResponseText() || '').trim().slice(0, MAX_CELL_LENGTH);
  if (!reply) return;

  appendExpertReply_(sheet, row, reply);
  ui.alert('Yanıt eklendi, durum HAZIR yapıldı ve bildirim gönderildi.');
}

// Sayfa adına göre durum/yanıt sütunları ve e-postada görünen ad.
function sheetMeta_(name) {
  if (name === SHEET_NAME)      return { key: 'suggestion', statusCol: 13, answerCol: 14, label: 'Araç Önerisi' };
  if (name === EVAL_SHEET_NAME) return { key: 'evaluation', statusCol: 7,  answerCol: 8,  label: 'Alış Değerlendirme' };
  if (name === SELL_SHEET_NAME) return { key: 'sell',       statusCol: SELL_COL.status, answerCol: SELL_COL.price, label: 'Satış Değerlendirme' };
  return null;
}

// Uzman yanıtını satıra ekler (menüden de, e-postadaki "Yanıtla" sayfasından
// da bu kullanılır — iki yol birebir aynı davranır).
function appendExpertReply_(sheet, row, reply) {
  const name = sheet.getName();
  const meta = sheetMeta_(name);
  const answerCol = meta.answerCol, statusCol = meta.statusCol;
  // Formül kaçışı BİRLEŞTİRİLMİŞ metne uygulanır; yanıta tek başına
  // sanitizeCell_ uygulansaydı başa eklenen ' işareti, eski yanıtın altına
  // eklenince metnin ortasında görünür kalırdı.
  const cell = sheet.getRange(row, answerCol);
  const existing = String(cell.getValue() || '').trim();
  // Satış satırında tek bir fiyat vardır: yeni yanıt eskisini DÜZELTİR (yerine
  // yazılır). Eskiden altına eklendiği için uygulama "750000\n\n800000"ı tek
  // sayı sanıp "750.000.800.000 TL" gösteriyordu.
  const combined = name === SELL_SHEET_NAME || !existing ? reply : existing + '\n\n' + reply;
  cell.setValue(escapeFormula_(combined));
  sheet.getRange(row, statusCol).setValue('HAZIR');

  // Bildirim burada DOĞRUDAN gönderilir, onSheetEdit tetikleyicisinin bu iki
  // setValue çağrısını yakalamasına güvenilmez: onEdit'in oldValue/value
  // ayrımı script kaynaklı düzenlemelerde (özellikle 2., 3. yanıt gibi zaten
  // bir kez HAZIR olmuş bir satırda) güvenilir çalışmıyordu — kullanıcı ilk
  // yanıttan sonraki bildirimlerin gitmediğini bildirdi. pushSent_ önbellek
  // damgası, onSheetEdit'in aynı düzenlemeyi görüp bildirimi bir daha
  // göndermesini (çift bildirim) engeller.
  const clientId = String(sheet.getRange(row, 2).getValue());
  const token = getPushTokenFor_(clientId);
  if (token) {
    const type = name === EVAL_SHEET_NAME ? 'evaluation' : name === SELL_SHEET_NAME ? 'sell' : 'suggestion';
    const title = name === EVAL_SHEET_NAME ? '🔎 Değerlendirmeniz Hazır!'
      : name === SELL_SHEET_NAME ? '💰 Satış Fiyat Tahminiz Hazır!'
      : '🚗 Öneriniz Hazır!';
    const body = 'Uzmanımız yanıtınızı hazırladı. Görmek için uygulamayı açın.';
    sendExpoPush_(token, title, body, type, clientId);
    CacheService.getScriptCache().put('pushed_' + name + '_' + row, '1', 15);
  }
}

// ───────────────────────────────────────────────────────────
// Uzmana e-posta bildirimi + e-postadan yanıt verme
//
// Yeni istek ya da takip mesajı gelince script sahibinin Gmail'ine e-posta
// gider. Sheets mobil uygulaması özel menüleri ("Danışmanlık") göstermediği
// için e-postadaki "Yanıtla" düğmesi, telefondan yanıt yazılabilen küçük bir
// sayfa açar (doGet → a=reply). Bağlantı, isteğe özel bir HMAC imzası taşır;
// imza yalnızca Script Properties'teki gizli anahtarla üretilebildiği için
// bağlantıyı bilmeyen biri sayfayı açamaz.
//
// İsteğe bağlı Script Properties (Proje ayarları → Komut dosyası özellikleri):
//   NOTIFY_EMAIL — e-postanın gideceği adres (yoksa script sahibinin adresi)
//   WEBAPP_URL   — /exec ile biten web uygulaması adresi (yoksa otomatik)
//   REPLY_SECRET — ilk kullanımda otomatik üretilir, elle girmeye gerek yok
// ───────────────────────────────────────────────────────────

function getNotifyEmail_() {
  return PropertiesService.getScriptProperties().getProperty('NOTIFY_EMAIL')
    || Session.getEffectiveUser().getEmail();
}

function getReplySecret_() {
  const props = PropertiesService.getScriptProperties();
  let secret = props.getProperty('REPLY_SECRET');
  if (!secret) {
    secret = Utilities.getUuid() + Utilities.getUuid();
    props.setProperty('REPLY_SECRET', secret);
  }
  return secret;
}

function replyToken_(key, requestId) {
  const sig = Utilities.computeHmacSha256Signature(key + ':' + requestId, getReplySecret_());
  return sig.map(function (b) { return ('0' + (b & 0xff).toString(16)).slice(-2); }).join('');
}

function isValidReplyToken_(key, requestId, token) {
  const expected = replyToken_(key, requestId);
  const given = String(token || '');
  if (given.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ given.charCodeAt(i);
  return diff === 0;
}

function webAppUrl_() {
  return PropertiesService.getScriptProperties().getProperty('WEBAPP_URL')
    || ScriptApp.getService().getUrl();
}

function replyLink_(key, requestId) {
  return webAppUrl_() + '?a=reply&k=' + key + '&r=' + encodeURIComponent(requestId) +
    '&t=' + replyToken_(key, requestId);
}

function sheetNameForKey_(key) {
  return key === 'suggestion' ? SHEET_NAME : key === 'evaluation' ? EVAL_SHEET_NAME
    : key === 'sell' ? SELL_SHEET_NAME : null;
}

function findRowByRequestId_(sheet, requestId) {
  if (!sheet) return 0;
  const last = sheet.getLastRow();
  if (last < 2) return 0;
  const ids = sheet.getRange(2, 1, last - 1, 1).getValues();
  for (let i = ids.length - 1; i >= 0; i--) {
    if (String(ids[i][0]) === String(requestId)) return i + 2;
  }
  return 0;
}

function htmlEscape_(v) {
  return String(v == null ? '' : v)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

// Satırdaki isteği okunabilir [etiket, değer] listesine çevirir.
function requestFields_(sheet, row) {
  const name = sheet.getName();
  if (name === SHEET_NAME) {
    const v = sheet.getRange(row, 1, 1, 15).getValues()[0];
    return [['İsim', v[2]], ['Bütçe', v[4] + ' TL'], ['Yıl', v[5] + ' – ' + v[6]], ['Marka', v[3]],
      ['Kasa', v[7]], ['Yakıt', v[8]], ['Vites', v[9]], ['Kullanım amacı', v[10]]];
  }
  if (name === EVAL_SHEET_NAME) {
    const v = sheet.getRange(row, 1, 1, 9).getValues()[0];
    return [['İsim', v[2]], ['İlan no', v[3]], ['Mesaj', v[4]]];
  }
  ensureSellColumns_(sheet);
  const v = sheet.getRange(row, 1, 1, SELL_NUM_COLS).getValues()[0];
  const damaged = [];
  SELL_PANEL_COLUMNS.forEach(function (key, idx) {
    const s = String(sellPanel_(v, idx) || 'Orijinal');
    if (s !== 'Orijinal') damaged.push(key + ': ' + s);
  });
  return [['İsim', v[2]], ['Araç', v[3] + ' ' + v[4] + ' ' + v[5]], ['Yıl', v[6]], ['Kilometre', v[7]],
    ['Vites', sellVal_(v, 'gear') || 'Belirtilmedi'], ['Cam tavan', sellVal_(v, 'sunroof') || 'Belirtilmedi'],
    ['Kaporta', damaged.length ? damaged.join(', ') : 'Tamamı orijinal'], ['Ağır hasar kaydı', sellVal_(v, 'heavy')]];
}

// kind: 'new' (yeni istek) | 'followup' (takip mesajı). E-posta gönderilemezse
// istek yine kaydedilmiş olur — kullanıcı tarafını asla bozmaz.
function notifyExpert_(sheet, row, kind, followUpText) {
  try {
    const meta = sheetMeta_(sheet.getName());
    const requestId = String(sheet.getRange(row, 1).getValue());
    const fields = requestFields_(sheet, row);
    const person = String(fields[0][1] || 'Belirtilmedi');
    const subject = (kind === 'followup' ? '💬 Takip mesajı · ' : '🆕 Yeni istek · ') + meta.label + ' · ' + person;

    const rowsHtml = fields.map(function (f) {
      return '<tr><td style="padding:6px 12px 6px 0;color:#5B6577;vertical-align:top;white-space:nowrap">' +
        htmlEscape_(f[0]) + '</td><td style="padding:6px 0;color:#0D1520;white-space:pre-wrap">' +
        htmlEscape_(f[1]) + '</td></tr>';
    }).join('');
    const followHtml = kind === 'followup'
      ? '<div style="margin:0 0 16px;padding:12px 14px;background:#FFF7E6;border-radius:10px;color:#0D1520;white-space:pre-wrap"><b>Yeni mesaj:</b><br>' + htmlEscape_(followUpText) + '</div>'
      : '';
    const sheetUrl = getSS_().getUrl() + '#gid=' + sheet.getSheetId() + '&range=A' + row;

    const html =
      '<div style="font-family:Arial,sans-serif;max-width:560px">' +
      '<h2 style="color:#0A2552;margin:0 0 14px">' + htmlEscape_(meta.label) + (kind === 'followup' ? ' — takip mesajı' : ' — yeni istek') + '</h2>' +
      followHtml +
      '<table style="border-collapse:collapse;font-size:14px;margin-bottom:20px">' + rowsHtml + '</table>' +
      '<a href="' + htmlEscape_(replyLink_(meta.key, requestId)) + '" style="display:inline-block;background:#0A2552;color:#fff;text-decoration:none;padding:12px 22px;border-radius:10px;font-weight:bold">Yanıtla</a>' +
      '&nbsp;&nbsp;<a href="' + htmlEscape_(sheetUrl) + '" style="color:#1A4A8A">Sheets\'te aç</a>' +
      '<p style="color:#8A93A3;font-size:12px;margin-top:22px">Bu bağlantı yalnızca bu isteğe yanıt yazmaya yarar; kimseyle paylaşmayın.</p>' +
      '</div>';

    MailApp.sendEmail({ to: getNotifyEmail_(), subject: subject, htmlBody: html, name: 'OtoHead Danışmanlık' });
  } catch (err) {
    Logger.log('notifyExpert_ hatası: ' + err.message);
  }
}

// E-postadaki "Yanıtla" bağlantısının açtığı sayfa.
function renderReplyPage_(p) {
  const key = String(p.k || ''), requestId = String(p.r || ''), token = String(p.t || '');
  const sheetName = sheetNameForKey_(key);
  if (!sheetName || !/^[0-9a-f-]{36}$/i.test(requestId) || !isValidReplyToken_(key, requestId, token)) {
    return ContentService.createTextOutput('Geçersiz bağlantı.');
  }
  const sheet = getSS_().getSheetByName(sheetName);
  const row = findRowByRequestId_(sheet, requestId);
  if (!row) return ContentService.createTextOutput('İstek bulunamadı (silinmiş olabilir).');

  const meta = sheetMeta_(sheetName);
  const status = String(sheet.getRange(row, meta.statusCol).getValue() || '');
  const answer = String(sheet.getRange(row, meta.answerCol).getValue() || '');
  const fields = requestFields_(sheet, row);
  const isSell = sheetName === SELL_SHEET_NAME;

  const fieldsHtml = fields.map(function (f) {
    return '<div class="f"><span>' + htmlEscape_(f[0]) + '</span><p>' + htmlEscape_(f[1]) + '</p></div>';
  }).join('');
  const answerHtml = answer
    ? '<div class="prev"><span>' + (isSell ? 'Mevcut fiyat tahmini' : 'Önceki yanıtlar') + '</span><p>' + htmlEscape_(answer) + '</p></div>'
    : '';

  const html = '<!doctype html><html><head><meta charset="utf-8">' +
    '<style>' +
    'body{font-family:-apple-system,Roboto,Arial,sans-serif;background:#F4F1E8;margin:0;padding:18px;color:#0D1520}' +
    '.card{background:#fff;border-radius:16px;padding:18px;max-width:560px;margin:0 auto;box-shadow:0 6px 20px rgba(10,37,82,.08)}' +
    'h1{font-size:20px;color:#0A2552;margin:0 0 4px}.st{font-size:13px;color:#5B6577;margin-bottom:14px}' +
    '.f{border-top:1px solid #EDF2F7;padding:8px 0}.f span,.prev span{font-size:12px;color:#5B6577;text-transform:uppercase;letter-spacing:.5px}' +
    '.f p,.prev p{margin:3px 0 0;white-space:pre-wrap;font-size:15px}' +
    '.prev{background:#F0F4FA;border-radius:12px;padding:10px 12px;margin:12px 0}' +
    'textarea{width:100%;box-sizing:border-box;min-height:160px;border:1.5px solid #CBD5E0;border-radius:12px;padding:12px;font-size:16px;font-family:inherit;margin-top:12px}' +
    'button{width:100%;margin-top:12px;background:#0A2552;color:#fff;border:0;border-radius:12px;padding:14px;font-size:16px;font-weight:bold}' +
    'button:disabled{opacity:.6}.msg{margin-top:12px;font-size:15px}' +
    '</style></head><body><div class="card">' +
    '<h1>' + htmlEscape_(meta.label) + '</h1><div class="st">Durum: ' + htmlEscape_(status || 'BEKLİYOR') + '</div>' +
    fieldsHtml + answerHtml +
    (status === 'İPTAL'
      ? '<p class="msg">Bu istek kullanıcı tarafından iptal edilmiş.</p>'
      : '<textarea id="t" maxlength="' + MAX_CELL_LENGTH + '" placeholder="' + (isSell ? 'Tahmini fiyatı yazın (yenisi eskisinin yerine geçer)' : 'Müşteriye gönderilecek yanıtı yazın') + '"></textarea>' +
        '<button id="b" onclick="send()">Yanıtı Gönder</button><div class="msg" id="m"></div>') +
    '</div><script>' +
    'function send(){var t=document.getElementById("t").value.trim();if(!t)return;var b=document.getElementById("b");b.disabled=true;b.textContent="Gönderiliyor...";' +
    'google.script.run.withSuccessHandler(function(r){if(r&&r.ok){document.getElementById("m").textContent="✅ Yanıt eklendi, kullanıcıya bildirim gönderildi.";document.getElementById("t").value="";b.textContent="Gönderildi";}else{document.getElementById("m").textContent="⚠️ "+((r&&r.error)||"Gönderilemedi.");b.disabled=false;b.textContent="Yanıtı Gönder";}})' +
    '.withFailureHandler(function(e){document.getElementById("m").textContent="⚠️ "+e.message;b.disabled=false;b.textContent="Yanıtı Gönder";})' +
    '.submitMailReply(' + JSON.stringify(key) + ',' + JSON.stringify(requestId) + ',' + JSON.stringify(token) + ',t);}' +
    '</script></body></html>';

  return HtmlService.createHtmlOutput(html)
    .setTitle('OtoHead · Yanıtla')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

// Yanıt sayfasından google.script.run ile çağrılır. İmza burada YENİDEN
// doğrulanır — sayfadaki değerlere güvenilmez.
function submitMailReply(key, requestId, token, text) {
  const sheetName = sheetNameForKey_(String(key));
  if (!sheetName || !/^[0-9a-f-]{36}$/i.test(String(requestId)) || !isValidReplyToken_(String(key), String(requestId), token)) {
    return { ok: false, error: 'Geçersiz bağlantı.' };
  }
  const reply = String(text || '').trim().slice(0, MAX_CELL_LENGTH);
  if (!reply) return { ok: false, error: 'Yanıt boş olamaz.' };

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return { ok: false, error: 'Sunucu meşgul, tekrar deneyin.' };
  try {
    const sheet = getSS_().getSheetByName(sheetName);
    const row = findRowByRequestId_(sheet, requestId);
    if (!row) return { ok: false, error: 'İstek bulunamadı.' };
    const status = String(sheet.getRange(row, sheetMeta_(sheetName).statusCol).getValue() || '');
    if (status === 'İPTAL') return { ok: false, error: 'Bu istek iptal edilmiş.' };
    appendExpertReply_(sheet, row, reply);
    return { ok: true };
  } finally {
    lock.releaseLock();
  }
}

// Kurulumdan sonra editörde BİR KEZ çalıştırın: e-posta iznini onaylatır ve
// kendinize örnek bir e-posta gönderir (son satırdaki Araç Öneri isteğiyle).
function testExpertEmail() {
  const sheet = getSS_().getSheetByName(SHEET_NAME);
  const last = sheet.getLastRow();
  Logger.log('E-posta adresi: ' + getNotifyEmail_());
  Logger.log('Web uygulaması adresi: ' + webAppUrl_());
  if (!/\/exec$/.test(webAppUrl_())) {
    Logger.log('⚠️ Adres /exec ile bitmiyor — "Yanıtla" bağlantıları çalışmaz. Proje ayarları → ' +
      'Komut dosyası özellikleri → WEBAPP_URL olarak uygulamanın kullandığı /exec adresini ekleyin.');
  }
  if (last < 2) { Logger.log('Araç Öneri sayfasında satır yok, örnek e-posta gönderilmedi.'); return; }
  notifyExpert_(sheet, last, 'new');
  Logger.log('Örnek e-posta gönderildi.');
}

function testAccess() {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    Logger.log('Spreadsheet: ' + ss.getName());
  } catch (e) {
    Logger.log('Hata: ' + e.message);
  }
}
function testSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheets = ss.getSheets();
  sheets.forEach(s => Logger.log(s.getName()));
}

// Her çalıştırmada tek bir kez açılır (global değişken her istekte sıfırlanır).
let ss_ = null;
function getSS_() {
  if (!ss_) ss_ = SpreadsheetApp.getActiveSpreadsheet();
  return ss_;
}

// ───────────────────────────────────────────────────────────
// Kimlik doğrulama — her clientId'nin KENDİNE ÖZEL bir secret'ı var.
// Secret'ın kendisi saklanmaz, yalnızca SHA-256 hash'i (Clients sayfası).
// Doğrulama sonucu CacheService'te tutulur: sonraki isteklerde Clients
// sayfası okunmaz (istek başına ~1-2 sn tasarruf).
// ───────────────────────────────────────────────────────────

function getClientsSheet_() {
  const ss = getSS_();
  let sheet = ss.getSheetByName(CLIENTS_SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(CLIENTS_SHEET_NAME);
    sheet.appendRow(['clientId', 'secretHash', 'createdAt', 'pushToken']);
  }
  return sheet;
}

function hash_(value) {
  const bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(value), Utilities.Charset.UTF_8);
  return bytes.map(b => ((b < 0 ? b + 256 : b).toString(16)).padStart(2, '0')).join('');
}

// Uygulama clientId'yi uuidv4 ile üretir; yalnızca harf/rakam/tire kabul edilir.
// Eskiden yalnızca uzunluk kontrol ediliyordu ve register ucu clientId'yi
// sanitizeCell_ olmadan Clients sayfasına yazıyordu — "=IMAGE(...)" gibi bir
// kimlikle Sheets'e formül enjekte edilebiliyordu.
function isValidId_(clientId) {
  return typeof clientId === 'string' && /^[A-Za-z0-9-]{8,100}$/.test(clientId);
}

function clientCacheKey_(clientId) {
  return 'c_' + clientId;
}

// Yalnızca ilk iki sütunu (clientId, secretHash) okur.
function findClientRow_(sheet, clientId) {
  const last = sheet.getLastRow();
  if (last < 2) return null;
  const values = sheet.getRange(2, 1, last - 1, 2).getValues();
  for (let i = 0; i < values.length; i++) {
    if (values[i][0] === clientId) return { rowIndex: i + 2, secretHash: String(values[i][1]) };
  }
  return null;
}

// Basit global hız sınırlama — register herkese açık olmak zorunda
// (henüz kimlik yok), spam kayıt oluşturmayı zorlaştırmak için.
function checkRegisterRateLimit_() {
  const cache = CacheService.getScriptCache();
  const key = 'register_count_' + Math.floor(Date.now() / 60000); // dakikalık pencere
  const current = Number(cache.get(key) || '0');
  if (current >= 30) return false; // dakikada en fazla 30 yeni kayıt
  cache.put(key, String(current + 1), 90);
  return true;
}

// Kimlik doğrulanmış uçlar (check/checkEval/submit/evalSubmit) için de basit
// bir hız sınırı — yalnızca register korunuyordu, kimliği geçerli ama bozuk/
// döngüye girmiş bir istemci sayfayı gereksiz yere zorlayabilirdi.
function checkActionRateLimit_(clientId, action, maxPerMinute) {
  const cache = CacheService.getScriptCache();
  const key = 'act_' + action + '_' + clientId + '_' + Math.floor(Date.now() / 60000);
  const current = Number(cache.get(key) || '0');
  if (current >= maxPerMinute) return false;
  cache.put(key, String(current + 1), 90);
  return true;
}

function registerClient_(clientId) {
  if (!isValidId_(clientId)) return null;
  if (!checkRegisterRateLimit_()) return null;

  // Aynı anda gelen iki kayıt isteği aynı clientId için iki satır açmasın.
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return null;
  try {
    const sheet = getClientsSheet_();
    if (findClientRow_(sheet, clientId)) return null; // bu clientId zaten kayıtlı, tekrar secret verilmez

    const secret = Utilities.getUuid() + Utilities.getUuid();
    const secretHash = hash_(secret);
    sheet.appendRow([clientId, secretHash, new Date().toLocaleString('tr-TR')]);
    CacheService.getScriptCache().put(clientCacheKey_(clientId), secretHash, CLIENT_CACHE_TTL);
    return secret;
  } finally {
    lock.releaseLock();
  }
}

function isValidClient_(clientId, secret) {
  if (!isValidId_(clientId) || !secret) return false;
  const secretHash = hash_(secret);
  const cache = CacheService.getScriptCache();
  const key = clientCacheKey_(clientId);

  let stored = cache.get(key);
  if (!stored) {
    const row = findClientRow_(getClientsSheet_(), clientId);
    if (!row) return false;
    stored = row.secretHash;
    cache.put(key, stored, CLIENT_CACHE_TTL);
  }
  return stored === secretHash;
}

// ───────────────────────────────────────────────────────────
// Google Sheets formula/CSV injection koruması (SEC-016).
// Hücre değeri '=', '+', '-' veya '@' ile başlıyorsa Sheets bunu
// formül sanıp çalıştırabilir — başına tek tırnak ekleyerek metne çeviriyoruz.
// ───────────────────────────────────────────────────────────
// sanitizeCell_'ın kısaltma YAPMAYAN hâli — mevcut hücre metnine ekleme yapılan
// yerler için (takip mesajı, uzmanın ek yanıtı). Hücre okununca baştaki tek
// tırnak düşer; "- Toyota Corolla" gibi tireyle başlayan bir metne ekleme yapıp
// geri yazınca Sheets onu formül sanıp hücreyi #ERROR! yapıyordu.
function escapeFormula_(value) {
  const s = String(value == null ? '' : value);
  return /^[=+\-@\t\r]/.test(s) ? "'" + s : s;
}

function sanitizeCell_(value) {
  let s = String(value == null ? '' : value);
  if (s.length > MAX_CELL_LENGTH) s = s.slice(0, MAX_CELL_LENGTH);
  // '=', '+', '-', '@' yanında satır başındaki sekme/satır sonu karakterleri de
  // bazı elektronik tablolarda formül olarak yorumlanabilir (OWASP CSV injection).
  return /^[=+\-@\t\r]/.test(s) ? "'" + s : s;
}

function doPost(e) {
  try {
    const data = JSON.parse(e.postData.contents);
    const action = data.action;

    if (action === 'register') {
      const secret = registerClient_(data.clientId);
      if (!secret) return response({ success: false, error: 'Kayıt oluşturulamadı.' });
      return response({ success: true, clientId: data.clientId, secret });
    }

    if (!isValidClient_(data.clientId, data.secret)) {
      return response({ success: false, error: 'Yetkisiz istek.' });
    }

    // Gönderim uçları dakikada birkaç istekle sınırlı; durum sorguları daha
    // sık olabilir (uygulama odağa her dönüşte/bildirimde sorar).
    if ((action === 'submit' || action === 'evalSubmit' || action === 'sellSubmit' || action === 'followUp') && !checkActionRateLimit_(data.clientId, 'submit', 5)) {
      return response({ success: false, error: 'Çok fazla istek. Lütfen biraz sonra tekrar deneyin.' });
    }
    if ((action === 'check' || action === 'checkEval' || action === 'checkSell' || action === 'history' || action === 'records') && !checkActionRateLimit_(data.clientId, 'check', 30)) {
      return response({ success: false, error: 'Çok fazla istek. Lütfen biraz sonra tekrar deneyin.' });
    }
    // Kalan kimlik-doğrulamalı uçlar da (durum/token yazan, iptal eden) bir hız
    // sınırına bağlı olmalı — aksi halde kimliği geçerli ama bozuk/kötü niyetli
    // bir istemci bu yazma uçlarını spam'leyip sayfayı gereksiz zorlayabilirdi.
    // 30/dk normal kullanımda asla aşılmaz (bunlar seyrek, UI tetikli aksiyonlar).
    if ((action === 'markSeen' || action === 'setPushToken' || action === 'cancel' || action === 'cancelEval' || action === 'cancelSell') && !checkActionRateLimit_(data.clientId, 'misc', 30)) {
      return response({ success: false, error: 'Çok fazla istek. Lütfen biraz sonra tekrar deneyin.' });
    }

    if (action === 'submit') {
      return handleSubmit(data);
    }
    if (action === 'evalSubmit') {
      return handleEvalSubmit(data);
    }
    if (action === 'sellSubmit') {
      return handleSellSubmit(data);
    }
    if (action === 'followUp') {
      return handleFollowUp(data);
    }

    if (action === 'markSeen') {
      return handleMarkSeen(data);
    }

    if (action === 'setPushToken') {
      return handleSetPushToken(data);
    }

    // Durum sorguları (check/checkEval) eskiden doGet ile, secret sorgu
    // dizesinde (URL'de) gönderiliyordu — Google'ın erişim günlüklerinde tam
    // URL görünebilir. Artık diğer her şey gibi POST gövdesinde gidiyor.
    if (action === 'check') {
      return handleCheck(data.clientId);
    }
    if (action === 'checkEval') {
      return handleSimpleCheck({ clientId: data.clientId }, EVAL_SHEET_NAME);
    }
    if (action === 'checkSell') {
      return handleSellCheck(data);
    }

    // Kullanıcı "Yeni Öneri İste" dediğinde eski cevap yalnızca yerelde
    // gizleniyordu (dismissed), sunucudaki satır hep duruyor — geçmiş
    // isteklerini (ve uzman cevaplarını) görebilsinler diye bu liste eklendi.
    if (action === 'history') {
      return handleHistory(data);
    }
    if (action === 'records') {
      return handleRecords(data);
    }

    // Kullanıcı bekleyen (henüz uzman yanıtlamadığı) bir isteğini geri çekip
    // yenisini gönderebilsin diye — eskiden bekleyen bir istek asla iptal
    // edilemiyordu, uzman hiç yanıtlamazsa kullanıcı sonsuza kadar kilitli kalırdı.
    if (action === 'cancel') {
      return handleCancel(data, SHEET_NAME, findRowByClientId, 13);
    }
    if (action === 'cancelEval') {
      return handleCancel(data, EVAL_SHEET_NAME, findLastEvalRow_, 7);
    }
    if (action === 'cancelSell') {
      return handleCancel(data, SELL_SHEET_NAME, findLastSellRow_, SELL_COL.status);
    }

    return response({ success: false, error: 'Geçersiz aksiyon.' });

  } catch (err) {
    Logger.log('doPost hatası: ' + err.message);
    return response({ success: false, error: 'Sunucu hatası.' });
  }
}

// check/checkEval artık doPost üzerinden gidiyor (bkz. yukarıdaki not) — bu uç
// nokta artık istemci tarafından kullanılmıyor, yalnızca geriye dönük/manuel
// test amaçlı basit bir hata döndürür.
function doGet(e) {
  const p = (e && e.parameter) || {};
  if (p.a === 'reply') return renderReplyPage_(p);
  return response({ success: false, error: 'Bu uç nokta artık kullanılmıyor.' });
}

function handleSubmit(data) {
  const sheet = getSS_().getSheetByName(SHEET_NAME);

  if (!data.clientId || !data.budget || !data.yearMin || !data.yearMax) {
    return response({ success: false, error: 'Zorunlu alanlar eksik.' });
  }

  // Kontrol + ekleme atomik olsun: iki eşzamanlı gönderim çift kayıt açmasın.
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) {
    return response({ success: false, error: 'Sunucu meşgul, lütfen tekrar deneyin.' });
  }
  try {
    const existing = findRowByClientId(sheet, data.clientId);
    if (existing && (existing.status === 'BEKLİYOR' || existing.status === 'HAZIR')) {
      return response({ success: false, error: 'Zaten aktif bir öneriniz var.' });
    }

    const requestId = Utilities.getUuid();
    const now = new Date().toLocaleString('tr-TR');

    sheet.appendRow([
      requestId,
      sanitizeCell_(data.clientId),
      sanitizeCell_(data.name || 'Belirtilmedi'),
      sanitizeCell_(data.brand || 'Belirtilmedi'),
      sanitizeCell_(data.budget),
      sanitizeCell_(data.yearMin),
      sanitizeCell_(data.yearMax),
      sanitizeCell_(data.caseType || 'Belirtilmedi'),
      sanitizeCell_(data.fuel || 'Belirtilmedi'),
      sanitizeCell_(data.gear || 'Belirtilmedi'),
      sanitizeCell_(data.description || 'Belirtilmedi'),
      now,
      'BEKLİYOR',
      '',
      MAX_FOLLOWUPS
    ]);
    notifyExpert_(sheet, sheet.getLastRow(), 'new');

    return response({ success: true, requestId });
  } finally {
    lock.releaseLock();
  }
}

function handleCheck(clientId) {
  const sheet = getSS_().getSheetByName(SHEET_NAME);
  const row = findRowByClientId(sheet, clientId);

  if (!row) {
    return response({ success: true, status: 'YOK' });
  }

  // Uzman durumu HAZIR yapıp öneri metnini yazmayı unutursa (ya da sırayla ters
  // girerse) istemciye boş bir "hazır" cevap gitmesin — metin gelene kadar hâlâ
  // bekleniyor gibi göster.
  const isHazirButEmpty = row.status === 'HAZIR' && !String(row.recommendation || '').trim();
  const status = isHazirButEmpty ? 'BEKLİYOR' : row.status;

  return response({
    success: true,
    status: status,
    recommendation: row.recommendation || null,
    requestId: row.requestId,
    budget: row.budget,
    yearMin: row.yearMin,
    yearMax: row.yearMax,
    fuel: row.fuel,
    caseType: row.caseType,
    createdAt: row.createdAt,
    name: row.name || null,
    brand: row.brand || null,
    remaining: row.remaining === '' ? null : Number(row.remaining),
  });
}

// data.target 'evaluation' ise Alış Değerlendirme sayfasındaki son satırı, yoksa
// (varsayılan) Araç Öneri sayfasındaki satırı GÖRÜLDÜ yapar. Eskiden yalnızca
// öneri sayfası destekleniyordu; değerlendirmelerin "görüldü" diye bir durumu
// hiç olmadığı için HAZIR sonrası yeni istek göndermek için handleEvalSubmit
// yalnızca BEKLİYOR'u engelliyordu (HAZIR'ı değil) — artık ikisi de aynı
// şekilde çalışıyor.
function handleMarkSeen(data) {
  const isEval = data.target === 'evaluation';
  const isSell = data.target === 'sell';
  const sheetName = isSell ? SELL_SHEET_NAME : isEval ? EVAL_SHEET_NAME : SHEET_NAME;
  const statusCol = isSell ? SELL_COL.status : isEval ? 7 : 13;
  const sheet = getSS_().getSheetByName(sheetName);
  const row = isSell ? findLastSellRow_(sheet, data.clientId)
    : isEval ? findLastEvalRow_(sheet, data.clientId)
    : findRowByClientId(sheet, data.clientId);

  if (row && row.status === 'HAZIR') {
    sheet.getRange(row.rowIndex, statusCol).setValue('GÖRÜLDÜ');
    return response({ success: true });
  }

  return response({ success: false, error: 'Kayıt bulunamadı.' });
}

// Bir kullanıcının SON (en yeni) satırını döndürür — "Yeni Öneri İste" sonrası
// eski satır değil, yeni istek görünsün. Önce yalnızca clientId sütunu okunur,
// sonra tek satır çekilir (tüm tabloyu okumaz).
function findRowByClientId(sheet, clientId) {
  const last = sheet.getLastRow();
  if (last < 2) return null;

  const ids = sheet.getRange(2, 2, last - 1, 1).getValues();
  for (let i = ids.length - 1; i >= 0; i--) {
    if (String(ids[i][0]) === String(clientId)) {
      const rowIndex = i + 2;
      const v = sheet.getRange(rowIndex, 1, 1, 15).getValues()[0];
      return {
        rowIndex: rowIndex,
        requestId: v[0],
        clientId: v[1],
        name: v[2],
        brand: v[3],
        budget: v[4],
        yearMin: v[5],
        yearMax: v[6],
        caseType: v[7],
        fuel: v[8],
        gear: v[9],
        description: v[10],
        createdAt: v[11],
        status: v[12],
        recommendation: v[13],
        remaining: v[14],
      };
    }
  }
  return null;
}

function response(data) {
  return ContentService
    .createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}

// Yalnızca hâlâ BEKLİYOR durumundaki bir isteği iptal eder (uzman zaten
// yanıtladıysa — HAZIR/GÖRÜLDÜ — iptal anlamsız, kullanıcı cevabı görüp
// "Yeni İstek Gönder" ile devam etmeli). İptal edilen satır 'İPTAL EDİLDİ'
// durumuna geçer ki handleSubmit/handleEvalSubmit'in "zaten aktif bir isteğiniz
// var" kontrolü onu bir daha engellemesin.
function handleCancel(data, sheetName, findRowFn, statusCol) {
  const sheet = getSS_().getSheetByName(sheetName);
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) {
    return response({ success: false, error: 'Sunucu meşgul, lütfen tekrar deneyin.' });
  }
  try {
    const row = findRowFn(sheet, data.clientId);
    if (!row) return response({ success: false, error: 'Kayıt bulunamadı.' });
    if (row.status !== 'BEKLİYOR') {
      return response({ success: false, error: 'Yalnızca bekleyen bir istek iptal edilebilir.' });
    }
    // Uzman en az bir kez yanıtladıysa satır yalnızca takip mesajı yüzünden
    // BEKLİYOR'dadır — iptal, yanıtlanmış danışmanlığın tamamını "İptal Edildi"
    // gösterirdi. (answer: Değerlendirme, recommendation: Araç Öneri, price: Satış)
    if (String(row.answer || row.recommendation || row.price || '').trim()) {
      return response({ success: false, error: 'Yanıtlanmış bir istek iptal edilemez.' });
    }
    sheet.getRange(row.rowIndex, statusCol).setValue('İPTAL EDİLDİ');
    return response({ success: true });
  } finally {
    lock.releaseLock();
  }
}

function handleEvalSubmit(data) {
  const sheet = getSS_().getSheetByName(EVAL_SHEET_NAME);
  if (!data.clientId || !data.message) {
    return response({ success: false, error: 'Zorunlu alanlar eksik.' });
  }

  // Kontrol + ekleme atomik olsun: aynı anda gelen iki istek çift kayıt açmasın.
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) {
    return response({ success: false, error: 'Sunucu meşgul, lütfen tekrar deneyin.' });
  }
  try {
    // handleSubmit (Araç Öneri) ile aynı kural: HAZIR durumundaki bir istek de
    // henüz "görüldü" işaretlenmemiş demektir — yeni istek onu ezmesin.
    const existing = findLastEvalRow_(sheet, data.clientId);
    const existingStatus = existing ? (existing.status || 'BEKLİYOR') : null;
    if (existingStatus === 'BEKLİYOR' || existingStatus === 'HAZIR') {
      return response({ success: false, error: 'Zaten aktif bir isteğiniz var.' });
    }

    const requestId = Utilities.getUuid();
    const now = new Date().toLocaleString('tr-TR');
    sheet.appendRow([
      requestId,
      sanitizeCell_(data.clientId),
      sanitizeCell_(data.name || 'Belirtilmedi'),
      sanitizeCell_(data.ilanNo || 'Belirtilmedi'),
      sanitizeCell_(data.message),
      now,
      'BEKLİYOR',
      '',
      MAX_FOLLOWUPS
    ]);
    notifyExpert_(sheet, sheet.getLastRow(), 'new');
    return response({ success: true, requestId });
  } finally {
    lock.releaseLock();
  }
}

// Bir kullanıcının SON değerlendirme satırını (7 sütun) döndürür; yalnızca
// clientId sütununu tarayıp tek satır okur.
function findLastEvalRow_(sheet, clientId) {
  if (!sheet) return null;
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return null;

  const ids = sheet.getRange(2, 2, lastRow - 1, 1).getValues();
  for (let i = ids.length - 1; i >= 0; i--) {
    if (String(ids[i][0]) === String(clientId)) {
      const v = sheet.getRange(i + 2, 1, 1, 9).getValues()[0];
      return {
        rowIndex: i + 2,
        requestId: v[0],
        name: v[2],
        ilanNo: v[3],
        message: v[4],
        createdAt: v[5],
        status: v[6],
        answer: v[7],
        remaining: v[8],
      };
    }
  }
  return null;
}

// Kullanıcının SON değerlendirme satırını döndürür (yalnızca clientId
// sütununu tarayıp tek satır okur).
function handleSimpleCheck(data, sheetName) {
  const row = findLastEvalRow_(getSS_().getSheetByName(sheetName), data.clientId);
  if (!row) {
    return response({ success: true, status: 'YOK' });
  }
  // handleCheck ile aynı koruma: HAZIR ama yanıt metni boşsa BEKLİYOR göster.
  const rawStatus = row.status || 'BEKLİYOR';
  const isHazirButEmpty = rawStatus === 'HAZIR' && !String(row.answer || '').trim();
  return response({
    success:   true,
    status:    isHazirButEmpty ? 'BEKLİYOR' : rawStatus,
    answer:    row.answer || null,
    ilanNo:    row.ilanNo || null,
    message:   row.message || null,
    requestId: row.requestId || null,
    createdAt: row.createdAt || null,
    name:      row.name || null,
    remaining: row.remaining === '' ? null : Number(row.remaining),
  });
}

// "Satacağım Araç" (Satış Değerlendirme) akışı — kriterlere göre öneri/
// alış değerlendirmesinden ayrı, tek seferlik bir fiyat tahmini isteği:
// takip mesajı/Mesajlar YOK, yalnızca gönder → bekle → uzman tahmini
// fiyatı yazar → kullanıcı görür.
// "Satış Değerlendirme" sayfası ilk fiyat tahmini isteğinde otomatik oluşturulur
// (Clients sayfasının getClientsSheet_() ile aynı desen) — kullanıcının
// elle, doğru sütun sırasıyla bir sayfa açması gerekmez.
// Vites ve cam tavan sonradan eklendi (kullanıcı isteğiyle KM'nin yanına).
// Eski sürüm uygulamalardan gelen isteklerde bu iki hücre "Belirtilmedi" olur.
// Sütun düzeni (1'den başlar). Vites/CamTavan KM'nin hemen yanında (I/J):
//   A RequestID  B ClientID  C İsim  D Marka  E Model  F Paket  G Yıl  H KM
//   I Vites  J CamTavan  K–U kaporta (11 parça)  V AğırHasarlı  W Tarih
//   X Durum  Y TahminiFiyat
// Bu numaralar TEK yerde tutulur; tüm okuma/yazma buradan geçer.
const SELL_COL = {
  gear: 9, sunroof: 10, panelStart: 11, heavy: 22, created: 23, status: 24, price: 25,
};
const SELL_NUM_COLS = 25;

// Satırdan (0'dan başlayan dizi) alan okumak için.
function sellVal_(v, key) { return v[SELL_COL[key] - 1]; }
function sellPanel_(v, idx) { return v[SELL_COL.panelStart - 1 + idx]; }

// Eski düzenden (Vites/CamTavan hiç yok ya da tablonun sonunda X/Y'de)
// yeni düzene BİR KEZ taşır: H'nin sağına iki sütun eklenir — başlıklar ve
// tüm veriler kendiliğinden sağa kayar — eski X/Y'deki değerler I/J'ye
// kopyalanır ve sondaki eski sütunlar silinir. Sonraki çağrılarda yalnızca
// I1 hücresini okur.
function ensureSellColumns_(sheet) {
  if (!sheet) return sheet;
  if (String(sheet.getRange(1, SELL_COL.gear).getValue()) === 'Vites') return sheet;

  const lock = LockService.getScriptLock();
  const ownLock = !lock.hasLock();
  if (ownLock && !lock.tryLock(15000)) return sheet;
  try {
    // Kilit beklenirken başka bir istek taşımış olabilir.
    if (String(sheet.getRange(1, SELL_COL.gear).getValue()) === 'Vites') return sheet;

    // Eski uzantı: X1/Y1 = Vites/CamTavan (2026-11-19 sürümü).
    const oldExt = sheet.getMaxColumns() >= 25 &&
      String(sheet.getRange(1, 24).getValue()) === 'Vites';

    sheet.insertColumnsAfter(8, 2);
    sheet.getRange(1, SELL_COL.gear, 1, 2).setValues([['Vites', 'CamTavan']]);

    const last = sheet.getLastRow();
    if (oldExt) {
      // Ekleme sonrası eski X/Y → Z/AA (26/27) oldu.
      if (last >= 2) {
        const vals = sheet.getRange(2, 26, last - 1, 2).getValues()
          .map(r => [r[0] || 'Belirtilmedi', r[1] || 'Belirtilmedi']);
        sheet.getRange(2, SELL_COL.gear, last - 1, 2).setValues(vals);
      }
      sheet.deleteColumns(26, 2);
    } else if (last >= 2) {
      const fill = [];
      for (let i = 0; i < last - 1; i++) fill.push(['Belirtilmedi', 'Belirtilmedi']);
      sheet.getRange(2, SELL_COL.gear, last - 1, 2).setValues(fill);
    }
    Logger.log('Satış Değerlendirme sütunları yeni düzene taşındı (' + (oldExt ? 'X/Y → I/J' : 'I/J eklendi') + ').');
  } finally {
    if (ownLock) lock.releaseLock();
  }
  return sheet;
}

function getSellSheet_() {
  const ss = getSS_();
  let sheet = ss.getSheetByName(SELL_SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SELL_SHEET_NAME);
    const headers = ['RequestID', 'ClientID', 'İsim', 'Marka', 'Model', 'Paket', 'Yıl', 'KM', 'Vites', 'CamTavan']
      .concat(SELL_PANEL_COLUMNS)
      .concat(['AğırHasarlı', 'Tarih', 'Durum', 'TahminiFiyat']);
    sheet.appendRow(headers);
    return sheet;
  }
  return ensureSellColumns_(sheet);
}

// Yalnızca izin verilen değerler yazılır; başka bir şey gelirse "Belirtilmedi".
function oneOf_(value, allowed) {
  const v = String(value || '').trim();
  return allowed.indexOf(v) >= 0 ? v : 'Belirtilmedi';
}

function handleSellSubmit(data) {
  const sheet = getSellSheet_();
  if (!data.clientId || !data.brand || !data.model || !data.year || !data.km) {
    return response({ success: false, error: 'Zorunlu alanlar eksik.' });
  }

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) {
    return response({ success: false, error: 'Sunucu meşgul, lütfen tekrar deneyin.' });
  }
  try {
    const existing = findLastSellRow_(sheet, data.clientId);
    if (existing && (existing.status === 'BEKLİYOR' || existing.status === 'HAZIR')) {
      return response({ success: false, error: 'Zaten aktif bir fiyat tahmini isteğiniz var.' });
    }

    const requestId = Utilities.getUuid();
    const now = new Date().toLocaleString('tr-TR');
    const panels = data.panels || {};

    const row = [
      requestId,
      sanitizeCell_(data.clientId),
      sanitizeCell_(data.name || 'Belirtilmedi'),
      sanitizeCell_(data.brand),
      sanitizeCell_(data.model),
      sanitizeCell_(data.package || 'Belirtilmedi'),
      sanitizeCell_(data.year),
      sanitizeCell_(data.km),
      oneOf_(data.gear, ['Otomatik', 'Manuel']),
      oneOf_(data.sunroof, ['Var', 'Yok']),
    ];
    SELL_PANEL_COLUMNS.forEach(function (key) {
      row.push(sanitizeCell_(panels[key] || 'Orijinal'));
    });
    row.push(data.heavyDamage ? 'Evet' : 'Hayır');
    row.push(now);
    row.push('BEKLİYOR');
    row.push('');

    sheet.appendRow(row);
    notifyExpert_(sheet, sheet.getLastRow(), 'new');
    return response({ success: true, requestId: requestId });
  } finally {
    lock.releaseLock();
  }
}

// Bir kullanıcının SON satış-tahmini satırını (SELL_NUM_COLS sütun) döndürür.
function findLastSellRow_(sheet, clientId) {
  if (!sheet) return null;
  ensureSellColumns_(sheet);
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return null;

  const ids = sheet.getRange(2, 2, lastRow - 1, 1).getValues();
  for (let i = ids.length - 1; i >= 0; i--) {
    if (String(ids[i][0]) === String(clientId)) {
      const v = sheet.getRange(i + 2, 1, 1, SELL_NUM_COLS).getValues()[0];
      const panels = {};
      SELL_PANEL_COLUMNS.forEach(function (key, idx) { panels[key] = sellPanel_(v, idx); });
      return {
        rowIndex:    i + 2,
        requestId:   v[0],
        name:        v[2],
        brand:       v[3],
        model:       v[4],
        package:     v[5],
        year:        v[6],
        km:          v[7],
        panels:      panels,
        heavyDamage: sellVal_(v, 'heavy'),
        createdAt:   sellVal_(v, 'created'),
        status:      sellVal_(v, 'status'),
        price:       sellVal_(v, 'price'),
        gear:        sellVal_(v, 'gear'),
        sunroof:     sellVal_(v, 'sunroof'),
      };
    }
  }
  return null;
}

function handleSellCheck(data) {
  const row = findLastSellRow_(getSS_().getSheetByName(SELL_SHEET_NAME), data.clientId);
  if (!row) return response({ success: true, status: 'YOK' });

  // handleCheck/handleSimpleCheck ile aynı koruma: HAZIR ama fiyat boşsa BEKLİYOR göster.
  const rawStatus = row.status || 'BEKLİYOR';
  const isHazirButEmpty = rawStatus === 'HAZIR' && !String(row.price || '').trim();
  return response({
    success:     true,
    status:      isHazirButEmpty ? 'BEKLİYOR' : rawStatus,
    price:       row.price || null,
    requestId:   row.requestId || null,
    name:        row.name || null,
    brand:       row.brand || null,
    model:       row.model || null,
    package:     row.package || null,
    year:        row.year || null,
    km:          row.km || null,
    panels:      row.panels,
    heavyDamage: row.heavyDamage === 'Evet',
    gear:        row.gear || null,
    sunroof:     row.sunroof || null,
    createdAt:   row.createdAt || null,
  });
}

// Uzman ilk yanıtını verdikten sonra kullanıcının "Mesajlar" ekranından
// doğrudan gönderebildiği takip mesajı — yeni bir istek/satır açmaz, MEVCUT
// son satırın açıklama/mesaj hücresine eklenir ve durumu tekrar BEKLİYOR'a
// çeker (uzman Sheets'te yeni mesajı fark edip normal HAZIR/cevap akışıyla
// yanıtlar — cevabı eski yanıtın ÜZERİNE değil ALTINA yazması beklenir, bu
// kısım elle yapılan bir alışkanlık, kodun zorlayabileceği bir şey değil).
// Yalnızca uzman en az bir kez yanıtlamışsa (HAZIR/GÖRÜLDÜ) ve kalan mesaj
// hakkı varsa (MAX_FOLLOWUPS'tan başlar, her gönderimde 1 azalır) çalışır.
function handleFollowUp(data) {
  const isEval = data.target === 'evaluation';
  const sheetName = isEval ? EVAL_SHEET_NAME : SHEET_NAME;
  const descCol = isEval ? 5 : 11;
  const statusCol = isEval ? 7 : 13;
  const remainingCol = isEval ? 9 : 15;
  const findFn = isEval ? findLastEvalRow_ : findRowByClientId;

  const rawMessage = String(data.message || '').trim();
  if (!rawMessage) return response({ success: false, error: 'Mesaj boş olamaz.' });
  // İstemcideki FOLLOWUP_MAX_LENGTH ile aynı sınır — sunucu tarafında da uygulanır.
  if (rawMessage.length > FOLLOWUP_MAX_LENGTH) {
    return response({ success: false, error: 'Mesaj en fazla ' + FOLLOWUP_MAX_LENGTH + ' karakter olabilir.' });
  }
  const message = sanitizeCell_(rawMessage);

  const sheet = getSS_().getSheetByName(sheetName);
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) {
    return response({ success: false, error: 'Sunucu meşgul, lütfen tekrar deneyin.' });
  }
  try {
    const row = findFn(sheet, data.clientId);
    if (!row) return response({ success: false, error: 'Kayıt bulunamadı.' });
    if (row.status !== 'HAZIR' && row.status !== 'GÖRÜLDÜ') {
      return response({ success: false, error: 'Henüz yanıtlanmamış bir isteğe takip mesajı gönderilemez.' });
    }
    const remaining = row.remaining === '' || row.remaining == null ? 0 : Number(row.remaining);
    if (!remaining || remaining <= 0) {
      return response({ success: false, error: 'Mesaj hakkınız kalmadı.' });
    }

    const existingText = String((isEval ? row.message : row.description) || '');
    const stamp = new Date().toLocaleString('tr-TR');
    const newText = existingText + '\n\n[Takip mesajı - ' + stamp + ']\n' + message;

    sheet.getRange(row.rowIndex, descCol).setValue(escapeFormula_(newText));
    sheet.getRange(row.rowIndex, statusCol).setValue('BEKLİYOR');
    sheet.getRange(row.rowIndex, remainingCol).setValue(remaining - 1);
    notifyExpert_(sheet, row.rowIndex, 'followup', rawMessage);

    return response({ success: true, remaining: remaining - 1 });
  } finally {
    lock.releaseLock();
  }
}

// Bir clientId'ye ait EN FAZLA `limit` satırı, en yeniden en eskiye doğru
// döndürür (yalnızca clientId sütununu tarayıp eşleşen satırları okur —
// tüm tabloyu okumaz). findRowByClientId/findLastEvalRow_'un çoğul hâli.
function collectRowsByClientId_(sheet, clientId, numCols, limit) {
  if (!sheet) return [];
  const last = sheet.getLastRow();
  if (last < 2) return [];

  const ids = sheet.getRange(2, 2, last - 1, 1).getValues();
  const rowIndexes = [];
  for (let i = ids.length - 1; i >= 0 && rowIndexes.length < limit; i--) {
    if (String(ids[i][0]) === String(clientId)) rowIndexes.push(i + 2);
  }
  return rowIndexes.map(rowIndex => sheet.getRange(rowIndex, 1, 1, numCols).getValues()[0]);
}

const HISTORY_LIMIT = 20;

// "Yeni Öneri İste"/"Yeni İstek Gönder" sonrası eski cevap yalnızca yerelde
// (dismissedSuggestion/dismissedEvaluation) gizlenir, sunucudaki satır hep
// kalır — kullanıcı geçmiş uzman cevaplarını buradan görebilsin diye eklendi.
// Yalnızca uzmanın gerçekten yanıtladığı (HAZIR/GÖRÜLDÜ) kayıtlar listelenir;
// hâlâ BEKLİYOR olan (aktif) istek zaten normal check/checkEval ile görünür.
function handleHistory(data) {
  const isEval = data.target === 'evaluation';
  const sheetName = isEval ? EVAL_SHEET_NAME : SHEET_NAME;
  const numCols = isEval ? 9 : 15;
  const sheet = getSS_().getSheetByName(sheetName);
  const rows = collectRowsByClientId_(sheet, data.clientId, numCols, HISTORY_LIMIT);

  const items = rows
    .map(v => isEval ? {
      requestId: v[0], name: v[2] || null, ilanNo: v[3] || null, message: v[4] || null,
      createdAt: v[5], status: v[6], answer: v[7] || null,
    } : {
      requestId: v[0], budget: v[4], yearMin: v[5], yearMax: v[6],
      caseType: v[7], fuel: v[8], gear: v[9], description: v[10],
      createdAt: v[11], status: v[12], recommendation: v[13] || null,
      name: v[2] || null, brand: v[3] || null,
    })
    // BEKLİYOR olan bir satır normalde listelenmez (henüz yanıtlanmamış aktif
    // istek, zaten check/checkEval ekranında görünür) — ANCAK daha önce en az
    // bir kez yanıtlanmış (uzmanın cevabı dolu) bir satır, kullanıcı takip
    // mesajı gönderdiği için BEKLİYOR'a dönmüş olabilir; bu durumda satırı
    // geçmişten düşürürsek gönderilen mesaj sohbetten kaybolmuş gibi görünür.
    .filter(item => {
      if (item.status === 'HAZIR' || item.status === 'GÖRÜLDÜ') return true;
      const answered = isEval ? item.answer : item.recommendation;
      return item.status === 'BEKLİYOR' && !!answered;
    });

  return response({ success: true, items: items });
}

const RECORDS_LIMIT = 50;

// Tarih hücresi ya string olarak ("8.11.2026 12:34:56", toLocaleString('tr-TR'))
// ya da Sheets onu otomatik tarihe çevirdiyse Date olarak gelir — üç sayfanın
// kayıtlarını tek listede sıralayabilmek için ikisini de epoch'a çevirir.
function toEpoch_(v) {
  if (v instanceof Date) return v.getTime();
  const m = String(v || '').match(/(\d{1,2})\.(\d{1,2})\.(\d{4})\s+(\d{1,2}):(\d{2})(?::(\d{2}))?/);
  if (!m) {
    // Betik ortamı tr-TR biçimini desteklemeyip "11/8/2026, 12:34:56 PM" gibi
    // yazdıysa sıralama tümden bozulmasın — genel ayrıştırıcıya düş.
    const parsed = Date.parse(String(v || ''));
    return isNaN(parsed) ? 0 : parsed;
  }
  return new Date(+m[3], +m[2] - 1, +m[1], +m[4], +m[5], +(m[6] || 0)).getTime();
}

function displayDate_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, 'Europe/Istanbul', 'dd.MM.yyyy HH:mm');
  return String(v || '');
}

// Uzman HAZIR yapıp yanıtı henüz yazmadıysa istemciye boş bir "yanıtlandı"
// göstermeyelim (handleCheck ile aynı kural); boş durum BEKLİYOR sayılır.
function recordStatus_(status, answer) {
  const s = String(status || '') || 'BEKLİYOR';
  if (s === 'HAZIR' && !String(answer == null ? '' : answer).trim()) return 'BEKLİYOR';
  return s;
}

// "Danışmanlık Kayıtlarım" ekranı — kullanıcının üç akıştaki (Kriterlere Göre
// Bul, Alacağım Araç, Satacağım Araç) TÜM isteklerini, uzman henüz yanıtlamamış
// (BEKLİYOR) ya da iptal edilmiş olanlar dahil, en yeniden eskiye tek listede
// döndürür. handleHistory yalnızca yanıtlanmış kayıtları verdiği için (Mesajlar
// ekranı) kullanıcı gönderdiği ama henüz cevaplanmamış isteğini hiçbir yerde
// göremiyordu.
function handleRecords(data) {
  const ss = getSS_();
  const items = [];

  collectRowsByClientId_(ss.getSheetByName(SHEET_NAME), data.clientId, 15, RECORDS_LIMIT)
    .forEach(function (v) {
      items.push({
        type: 'suggestion', requestId: String(v[0]), name: v[2] ? String(v[2]) : null,
        createdAt: displayDate_(v[11]), createdAtMs: toEpoch_(v[11]),
        status: recordStatus_(v[12], v[13]), answer: v[13] === '' ? null : String(v[13]),
        remaining: v[14] === '' ? null : Number(v[14]),
        details: {
          brand: String(v[3] || ''), budget: String(v[4] || ''), yearMin: String(v[5] || ''),
          yearMax: String(v[6] || ''), caseType: String(v[7] || ''), fuel: String(v[8] || ''),
          gear: String(v[9] || ''), message: String(v[10] || ''),
        },
      });
    });

  collectRowsByClientId_(ss.getSheetByName(EVAL_SHEET_NAME), data.clientId, 9, RECORDS_LIMIT)
    .forEach(function (v) {
      items.push({
        type: 'evaluation', requestId: String(v[0]), name: v[2] ? String(v[2]) : null,
        createdAt: displayDate_(v[5]), createdAtMs: toEpoch_(v[5]),
        status: recordStatus_(v[6], v[7]), answer: v[7] === '' ? null : String(v[7]),
        remaining: v[8] === '' ? null : Number(v[8]),
        details: { ilanNo: String(v[3] || ''), message: String(v[4] || '') },
      });
    });

  collectRowsByClientId_(ensureSellColumns_(ss.getSheetByName(SELL_SHEET_NAME)), data.clientId, SELL_NUM_COLS, RECORDS_LIMIT)
    .forEach(function (v) {
      const panels = {};
      SELL_PANEL_COLUMNS.forEach(function (key, idx) { panels[key] = String(sellPanel_(v, idx) || 'Orijinal'); });
      const created = sellVal_(v, 'created'), price = sellVal_(v, 'price');
      items.push({
        type: 'sell', requestId: String(v[0]), name: v[2] ? String(v[2]) : null,
        createdAt: displayDate_(created), createdAtMs: toEpoch_(created),
        status: recordStatus_(sellVal_(v, 'status'), price), answer: price === '' ? null : String(price),
        details: {
          brand: String(v[3] || ''), model: String(v[4] || ''), package: String(v[5] || ''),
          year: String(v[6] || ''), km: String(v[7] || ''),
          heavyDamage: sellVal_(v, 'heavy') === 'Evet', panels: panels,
          gear: String(sellVal_(v, 'gear') || ''), sunroof: String(sellVal_(v, 'sunroof') || ''),
        },
      });
    });

  items.sort(function (a, b) { return b.createdAtMs - a.createdAtMs; });
  return response({ success: true, items: items.slice(0, RECORDS_LIMIT) });
}

// ───────────────────────────────────────────────────────────
// Push bildirimi — uzman cevabı hazırladığında (durum sütunu HAZIR olunca)
// kullanıcının telefonuna Expo push servisiyle bildirim gönderilir.
// ───────────────────────────────────────────────────────────

const PUSH_COLUMN = 4; // Clients sayfasında pushToken sütunu (D)

function isExpoPushToken_(token) {
  return typeof token === 'string' && token.length <= 200 &&
    /^Expo(nent)?PushToken\[[^\]]+\]$/.test(token);
}

function handleSetPushToken(data) {
  if (!isExpoPushToken_(data.pushToken)) {
    return response({ success: false, error: 'Geçersiz bildirim adresi.' });
  }
  const row = findClientRow_(getClientsSheet_(), data.clientId);
  if (!row) return response({ success: false, error: 'Kayıt bulunamadı.' });
  getClientsSheet_().getRange(row.rowIndex, PUSH_COLUMN).setValue(data.pushToken);
  return response({ success: true });
}

function getPushTokenFor_(clientId) {
  const sheet = getClientsSheet_();
  const row = findClientRow_(sheet, clientId);
  if (!row) return null;
  const token = sheet.getRange(row.rowIndex, PUSH_COLUMN).getValue();
  return isExpoPushToken_(token) ? token : null;
}

// clientId verilirse ve Expo "DeviceNotRegistered" derse (uygulama silinmiş/
// token artık geçersiz), o cihazın kayıtlı push token'ı temizlenir — aksi
// halde her HAZIR olayında aynı ölü token'a boşuna istek atılmaya devam ederdi.
function sendExpoPush_(token, title, body, type, clientId) {
  const res = UrlFetchApp.fetch('https://exp.host/--/api/v2/push/send', {
    method: 'post',
    contentType: 'application/json',
    payload: JSON.stringify({ to: token, title: title, body: body, sound: 'default', data: { type: type } }),
    muteHttpExceptions: true,
  });
  const text = res.getContentText();
  Logger.log('Push yanıtı: ' + res.getResponseCode() + ' ' + text);
  try {
    const parsed = JSON.parse(text);
    const ticket = parsed && parsed.data;
    const errorCode = ticket && ticket.details && ticket.details.error;
    if (ticket && ticket.status === 'error' && errorCode === 'DeviceNotRegistered' && clientId) {
      const row = findClientRow_(getClientsSheet_(), String(clientId));
      if (row) getClientsSheet_().getRange(row.rowIndex, PUSH_COLUMN).setValue('');
    }
  } catch (err) {
    // Push yanıtı ayrıştırılamadı — sessizce geç, bu bilgi olmadan da devam edilebilir.
  }
}

// Kurulabilir (installable) düzenleme tetikleyicisi — basit onEdit tetikleyicisi
// dış servise (UrlFetchApp) erişemediği için setupTriggers() ile kurulur.
//
// İki durumda da bildirim gönderilebilir (uzmanın hangi sırayla doldurduğu
// önemli değil): (1) durum sütunu HAZIR'a çekilir VE yanıt hücresi zaten
// doluysa, (2) durum zaten HAZIR iken yanıt hücresi sonradan doldurulursa.
// Yanıt hâlâ boşsa (durum önce, metin sonra girilecekse) bildirim atlanır —
// istemci de aynı şekilde boş bir "hazır" göstermez (bkz. handleCheck).
//
// Çok satırlı düzenlemeyi (birden çok hücre yapıştırma) de destekler — tek
// hücrelik varsayımla yazılmış eski hâli, bir sütuna birden fazla durumu aynı
// anda yapıştırınca hiçbirine bildirim göndermiyordu. Çoklu düzenlemede
// e.oldValue verilmediği için (Sheets kısıtı) her satır yalnızca GÜNCEL
// durumuna bakılarak değerlendirilir; bu, aynı satıra ikinci kez dokunulmadıkça
// zaten HAZIR olan bir satırın nadiren tekrar bildirim üretmesi anlamına
// gelebilir (kabul edilebilir, tek satırlık düzenlemede olmaz).
function onSheetEdit(e) {
  try {
    if (!e || !e.range) return;
    const sheet = e.range.getSheet();
    const name = sheet.getName();

    let statusCol, answerCol, title, body, type;
    if (name === SHEET_NAME) {
      statusCol = 13; answerCol = 14; type = 'suggestion';
      title = '🚗 Öneriniz Hazır!';
      body = 'Uzmanımız araç önerinizi hazırladı. Görmek için uygulamayı açın.';
    } else if (name === EVAL_SHEET_NAME) {
      statusCol = 7; answerCol = 8; type = 'evaluation';
      title = '🔎 Değerlendirmeniz Hazır!';
      body = 'Uzmanımız yanıtınızı hazırladı. Görmek için uygulamayı açın.';
    } else if (name === SELL_SHEET_NAME) {
      statusCol = SELL_COL.status; answerCol = SELL_COL.price; type = 'sell';
      title = '💰 Satış Fiyat Tahminiz Hazır!';
      body = 'Uzmanımız yanıtınızı hazırladı. Görmek için uygulamayı açın.';
    } else {
      return;
    }

    const editedCol = e.range.getColumn();
    const numCols = e.range.getNumColumns();
    const touchesStatus = editedCol <= statusCol && statusCol <= editedCol + numCols - 1;
    const touchesAnswer  = editedCol <= answerCol && answerCol <= editedCol + numCols - 1;
    if (!touchesStatus && !touchesAnswer) return;

    const numRows = e.range.getNumRows();
    const isSingleCell = numRows === 1 && numCols === 1;

    for (let i = 0; i < numRows; i++) {
      const row = e.range.getRow() + i;

      if (isSingleCell) {
        // Tek hücre: eski/yeni değeri e.oldValue/e.value'dan biliyoruz, gereksiz
        // (zaten HAZIR olan bir satıra dokunmadan) tekrar bildirim göndermeyiz.
        const isStatusEdit = editedCol === statusCol && String(e.value) === 'HAZIR' && String(e.oldValue) !== 'HAZIR';
        const isAnswerEdit  = editedCol === answerCol;
        if (!isStatusEdit && !isAnswerEdit) continue;
      }

      const currentStatus = String(sheet.getRange(row, statusCol).getValue());
      if (currentStatus !== 'HAZIR') continue;
      const answer = String(sheet.getRange(row, answerCol).getValue() || '');
      if (!answer.trim()) continue;

      // "Danışmanlık" menüsündeki addReplyToActiveRow bildirimi zaten kendi
      // gönderdiyse (bkz. orada bırakılan pushed_ damgası), bu tetikleyici
      // aynı düzenlemeyi ikinci kez görüp çift bildirim göndermesin.
      if (CacheService.getScriptCache().get('pushed_' + name + '_' + row)) continue;

      const clientId = String(sheet.getRange(row, 2).getValue());
      const token = getPushTokenFor_(clientId);
      if (token) sendExpoPush_(token, title, body, type, clientId);
    }
  } catch (err) {
    Logger.log('onSheetEdit hatası: ' + err.message);
  }
}

// Bir kez elle çalıştırın (Apps Script editöründe fonksiyon seçip ▶ Çalıştır).
// İstenen izinleri onaylayın. Tekrar çalıştırmak güvenlidir, çift tetikleyici oluşturmaz.
function setupTriggers() {
  ScriptApp.getProjectTriggers().forEach(t => {
    if (t.getHandlerFunction() === 'onSheetEdit') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('onSheetEdit')
    .forSpreadsheet(SPREADSHEET_ID)
    .onEdit()
    .create();
  Logger.log('Tetikleyici kuruldu.');
}
