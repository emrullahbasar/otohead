(function () {
  'use strict';
  var PROJECT = 'otohead-39e51';
  var API_KEY = 'AIzaSyCZfXw26QYD3narzLE3SdexC521TswlldE'; // herkese açık web anahtarı; erişimi güvenlik kuralları sınırlar
  // Yalnızca bu projenin Storage'ı (firestore.rules#storageUrl ve CSP img-src ile aynı kapsam).
  var STORAGE_PREFIX = 'https://firebasestorage.googleapis.com/v0/b/' + PROJECT + '.firebasestorage.app/o/';
  function isOwnStorageUrl(u) {
    // Önek + nesne adı; nesne adında ham '/' olamaz (getDownloadURL hepsini %2F yapar),
    // böylece '/o/../../başka-bucket/…' ile yol atlanamaz.
    return typeof u === 'string' && u.indexOf(STORAGE_PREFIX) === 0 && u.indexOf('/', STORAGE_PREFIX.length) === -1;
  }
  var APP_STORE = 'https://apps.apple.com/app/id6818459446';
  var PLAY_STORE = 'https://play.google.com/store/apps/details?id=com.emrullah4.otohead';
  var MONTHS = ['Ocak','Şubat','Mart','Nisan','Mayıs','Haziran','Temmuz','Ağustos','Eylül','Ekim','Kasım','Aralık'];
  var app = document.getElementById('app');

  // Tüm metinler textContent ile yazılır (HTML enjeksiyonu yok).
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function add(p) { for (var i = 1; i < arguments.length; i++) if (arguments[i]) p.appendChild(arguments[i]); return p; }

  function val(f) {
    if (!f) return null;
    if ('stringValue' in f) return f.stringValue;
    if ('integerValue' in f) return Number(f.integerValue);
    if ('doubleValue' in f) return f.doubleValue;
    if ('booleanValue' in f) return f.booleanValue;
    if ('nullValue' in f) return null;
    if ('timestampValue' in f) return f.timestampValue;
    if ('mapValue' in f) { var o = {}, m = f.mapValue.fields || {}; for (var k in m) o[k] = val(m[k]); return o; }
    if ('arrayValue' in f) return (f.arrayValue.values || []).map(val);
    return null;
  }
  function num(n) { return n == null || n === '' ? '' : Number(n).toLocaleString('tr-TR'); }
  function tl(n) { return n ? num(n) + ' ₺' : ''; }
  function dLong(iso) { if (!iso) return ''; var p = iso.split('-'); return Number(p[2]) + ' ' + MONTHS[Number(p[1]) - 1] + ' ' + p[0]; }
  function dShort(iso) { if (!iso) return ''; var p = iso.split('-'); return p[2] + '.' + p[1] + '.' + p[0]; }
  function digits(phone) { var d = String(phone || '').replace(/\D/g, ''); if (d.length === 12 && d.indexOf('90') === 0) d = d.slice(2); if (d.length === 11 && d[0] === '0') d = d.slice(1); return d; }
  function plateFmt(p) { var m = /^(\d{2})([A-Z]{1,3})(\d{2,4})$/.exec(p || ''); return m ? m[1] + ' ' + m[2] + ' ' + m[3] : (p || ''); }
  function wSummary(w) { var a = []; if (w.months) a.push(w.months % 12 === 0 ? (w.months / 12) + ' yıl' : w.months + ' ay'); if (w.km) a.push(num(w.km) + ' km'); return a.join(' / '); }
  function storeLink() { var ua = navigator.userAgent || ''; return /iPhone|iPad|iPod/i.test(ua) ? APP_STORE : /Android/i.test(ua) ? PLAY_STORE : APP_STORE; }
  function line(k, v, cls) { var l = el('div', 'line' + (cls ? ' ' + cls : '')); add(l, el('span', null, k), el('b', null, v)); return l; }
  function icon(path) { var s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('fill', 'none'); s.setAttribute('stroke', 'currentColor'); s.setAttribute('stroke-width', '2'); s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round'); var p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', path); s.appendChild(p); return s; }

  function state(title, text) { app.textContent = ''; var s = el('div', 'state'); add(s, el('b', null, title), el('span', null, text)); var b = el('p', 'brand'); var a = el('a', null, 'OtoHead'); a.href = '/'; add(b, a); add(app, s, b); }

  var m = /^\/r\/([0-9a-f]{32,64})\/?$/.exec(location.pathname);
  if (!m) { state('Rapor bulunamadı', 'Bağlantı eksik ya da hatalı görünüyor. Servisinizden bağlantıyı yeniden göndermesini isteyin.'); return; }
  var token = m[1];

  fetch('https://firestore.googleapis.com/v1/projects/' + PROJECT + '/databases/(default)/documents/reports/' + token + '?key=' + API_KEY)
    .then(function (r) { if (r.status === 404 || r.status === 403) throw 'missing'; if (!r.ok) throw 'net'; return r.json(); })
    .then(function (doc) { var d = {}; var f = doc.fields || {}; for (var k in f) d[k] = val(f[k]); render(d); })
    .catch(function (e) {
      if (e === 'missing') state('Rapor bulunamadı', 'Bu servis raporu kaldırılmış olabilir. Servisinizle iletişime geçin.');
      else state('Rapor yüklenemedi', 'İnternet bağlantınızı kontrol edip sayfayı yenileyin.');
    });

  function render(d) {
    var biz = d.biz || {}, v = d.vehicle || {}, job = d.job || {};
    document.title = 'Servis Raporu · ' + (biz.name || 'OtoHead');
    app.textContent = '';
    var paper = el('article', 'paper');

    // İşletme başlığı
    var head = el('header', 'head');
    if (isOwnStorageUrl(biz.logoUrl)) { var lg = el('img', 'logo'); lg.src = biz.logoUrl; lg.alt = biz.name || ''; head.appendChild(lg); }
    add(head, el('div', 'bizname', biz.name), biz.address && el('div', 'bizinfo', biz.address), biz.phone && el('div', 'bizinfo', biz.phone));
    var ph = digits(biz.phone);
    if (ph.length === 10) {
      var c = el('div', 'contact');
      var call = el('a'); call.href = 'tel:0' + ph; add(call, icon('M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z'), el('span', null, 'Ara'));
      var wa = el('a'); wa.href = 'https://wa.me/90' + ph; wa.target = '_blank'; wa.rel = 'noopener'; add(wa, icon('M21 11.5a8.4 8.4 0 0 1-12.4 7.4L3 21l2.1-5.4A8.4 8.4 0 1 1 21 11.5z'), el('span', null, 'WhatsApp'));
      add(c, call, wa); head.appendChild(c);
    }
    paper.appendChild(head);

    var body = el('div', 'body');
    body.appendChild(el('h1', null, 'Servis Raporu'));
    var meta = el('div', 'meta');
    var pl = el('span', 'plate'); add(pl, el('span', 'tr', 'TR'), el('span', 'no', plateFmt(v.plate)));
    add(meta, pl, el('span', null, [v.brand, v.model].filter(Boolean).join(' ')));
    add(body, meta, el('div', 'sub', dLong(job.date) + (job.km ? '  ·  ' + num(job.km) + ' km' : '')));

    // İşlemler
    body.appendChild(el('div', 'h', 'Yapılan işlemler'));
    (job.operations || []).forEach(function (o) {
      var row = el('div', 'op'); var t = el('div');
      add(t, el('b', null, o.title), o.part && el('span', null, 'Parça: ' + o.part));
      add(row, el('span', 'chk', '✓'), t); body.appendChild(row);
    });

    // Fotoğraflar
    var photos = (job.photos || []).filter(isOwnStorageUrl);
    if (photos.length) {
      body.appendChild(el('div', 'h', 'Fotoğraflar'));
      var g = el('div', 'photos');
      photos.forEach(function (u, i) {
        var b = el('button'); b.type = 'button'; b.setAttribute('aria-label', 'Fotoğraf ' + (i + 1) + ', büyütmek için dokunun');
        var im = el('img'); im.src = u; im.loading = 'lazy'; im.alt = 'Servis fotoğrafı ' + (i + 1);
        b.appendChild(im); b.onclick = function () { openViewer(u); }; g.appendChild(b);
      });
      body.appendChild(g);
    }

    // Ücret
    var split = (job.costMode || 'split') === 'split';
    var total = split ? (job.laborCost || 0) + (job.partsCost || 0) : (job.totalCost || 0);
    if (total > 0) {
      body.appendChild(el('div', 'h', 'Ücret'));
      var box = el('div', 'box');
      if (split && job.laborCost) box.appendChild(line('İşçilik', tl(job.laborCost)));
      if (split && job.partsCost) box.appendChild(line('Parça', tl(job.partsCost)));
      box.appendChild(line('Toplam', tl(total), split ? 'total' : ''));
      body.appendChild(box);
    }

    if (job.note) { add(body, el('div', 'h', 'Usta notu'), el('div', 'box note', job.note)); }

    // Kontrol sonuçları: yalnızca acil / takip edilmesi gerekenler gelir.
    var issues = (job.inspection || []).filter(function (i) { return i && (i.status === 'urgent' || i.status === 'watch'); });
    if (issues.length) {
      body.appendChild(el('div', 'h', 'Kontrol sonuçları'));
      var cb = el('div', 'box checks');
      issues.sort(function (a, b) { return (a.status === 'urgent' ? 0 : 1) - (b.status === 'urgent' ? 0 : 1); });
      issues.forEach(function (i) {
        var row = el('div', 'chk-row'); var tx = el('div');
        var due = i.status === 'watch' ? 'Sonraki bakımda bakılacak' : '';
        add(tx, el('b', null, i.label), i.note && el('span', null, i.note), due && el('span', 'due', due));
        add(row, el('span', 'tag ' + (i.status === 'urgent' ? 'urgent' : 'watch'), i.status === 'urgent' ? 'Acil' : 'Takip'), tx);
        cb.appendChild(row);
      });
      cb.appendChild(el('p', 'disc', 'Kontroller gözle yapılmıştır; ayrıntılı test yapılmamıştır.'));
      body.appendChild(cb);
    }

    // Garanti (yalnızca başlatıldıysa)
    var w = job.warranty;
    if (w && w.description) {
      var wb = el('section', 'warranty');
      add(wb, el('div', 't', 'Garanti Belgesi'), el('div', 'd', w.description), line('Süre', wSummary(w)), line('Başlangıç', dShort(job.date)));
      if (w.endDate) wb.appendChild(line('Bitiş tarihi', dShort(w.endDate)));
      if (w.endKm) wb.appendChild(line('Kilometre sınırı', num(w.endKm) + ' km'));
      body.appendChild(wb);
    }

    // Sonraki bakım
    var n = job.nextService;
    if (n && (n.date || n.km)) {
      var nb = el('section', 'next');
      add(nb, el('div', 't', 'Sonraki bakım'), el('div', 'v', [n.date && dLong(n.date), n.km && num(n.km) + ' km'].filter(Boolean).join('  veya  ')), el('div', 's', 'Hangisi önce gelirse.'));
      body.appendChild(nb);
    }

    // OtoHead'e ekle
    var cta = el('section', 'cta');
    var go = el('a', null, 'OtoHead\'i İndir'); go.href = storeLink();
    add(cta, el('div', 't', 'Bu kaydı kaybetmeyin'), el('div', 's', 'Servis kaydınızı' + (w && w.description ? ' ve garantinizi' : '') + ' OtoHead\'de saklayın; bakım zamanı gelince size hatırlatalım.'), go);
    body.appendChild(cta);

    add(body, el('p', 'thanks', biz.thankYou || 'Bizi tercih ettiğiniz için teşekkür ederiz.'), el('p', 'from', biz.name));
    paper.appendChild(body);
    app.appendChild(paper);
    var br = el('p', 'brand'); br.appendChild(document.createTextNode('Bu rapor ')); var a = el('a', null, 'OtoHead'); a.href = '/'; br.appendChild(a); br.appendChild(document.createTextNode(' ile oluşturuldu.'));
    app.appendChild(br);
  }

  var viewer = document.getElementById('viewer');
  function openViewer(u) { viewer.querySelector('img').src = u; viewer.classList.add('on'); }
  document.getElementById('close').onclick = function () { viewer.classList.remove('on'); };
  viewer.onclick = function (e) { if (e.target === viewer) viewer.classList.remove('on'); };
})();
