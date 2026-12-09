(function () {
  // Firebase Authentication e-posta işlemleri (e-posta doğrulama, şifre
  // sıfırlama) bu sayfada sonuçlanır. Bağlantıdaki tek kullanımlık kod,
  // Google Identity Toolkit REST API ile doğrulanır. Herkese açık web anahtarı;
  // erişimi Firebase'in kendi kuralları sınırlar.
  var API_KEY = 'AIzaSyCZfXw26QYD3narzLE3SdexC521TswlldE';
  var BASE = 'https://identitytoolkit.googleapis.com/v1/accounts:';
  var MIN = 8;
  var app = document.getElementById('app');
  var q = new URLSearchParams(location.search);
  var mode = q.get('mode'), code = q.get('oobCode');

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function frame() {
    app.textContent = '';
    var b = el('div', 'brand'); var img = el('img'); img.src = '/icon.png'; img.alt = ''; b.appendChild(img); b.appendChild(el('b', null, 'OtoHead'));
    app.appendChild(b);
  }
  function icon(ok) {
    var d = el('div', 'icon ' + (ok ? 'ok' : 'err'));
    d.innerHTML = ok
      ? '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#12873D" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>'
      : '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#B42318" stroke-width="2.4" stroke-linecap="round"><path d="M12 7v6M12 16.5v.5"/></svg>';
    return d;
  }
  function message(ok, title, text) {
    frame(); app.appendChild(icon(ok)); app.appendChild(el('h1', null, title)); app.appendChild(el('p', null, text));
    app.appendChild(el('p', 'muted', 'Bu sayfayı kapatıp OtoHead uygulamasına dönebilirsiniz.'));
  }
  function call(method, body) {
    return fetch(BASE + method + '?key=' + API_KEY, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw (j.error && j.error.message) || 'ERR'; return j; }); });
  }
  function reason(e) {
    if (/EXPIRED_OOB_CODE|INVALID_OOB_CODE/.test(e)) return 'Bağlantının süresi dolmuş ya da daha önce kullanılmış. Uygulamadan yeni bir bağlantı isteyin.';
    if (/WEAK_PASSWORD/.test(e)) return 'Şifre en az ' + MIN + ' karakter olmalı.';
    if (/USER_DISABLED/.test(e)) return 'Bu hesap devre dışı bırakılmış.';
    return 'İşlem tamamlanamadı. İnternet bağlantınızı kontrol edip sayfayı yenileyin.';
  }

  if (!mode || !code) { message(false, 'Bağlantı geçersiz', 'Bu bağlantı eksik görünüyor. E-postadaki bağlantıya yeniden dokunun ya da uygulamadan yeni bir bağlantı isteyin.'); return; }

  if (mode === 'verifyEmail') {
    call('update', { oobCode: code })
      .then(function () { message(true, 'E-postanız doğrulandı', 'Teşekkürler. İşletme hesabınızın e-posta adresi doğrulandı; şifrenizi unutursanız sıfırlama bağlantısı bu adrese gelir.'); })
      .catch(function (e) { message(false, 'Doğrulanamadı', reason(e)); });
    return;
  }

  if (mode === 'resetPassword') {
    call('resetPassword', { oobCode: code })
      .then(function (j) {
        frame();
        app.appendChild(el('h1', null, 'Yeni şifre belirleyin'));
        app.appendChild(el('p', null, (j.email || 'Hesabınız') + ' için yeni bir şifre belirleyin.'));
        var l1 = el('label', null, 'YENİ ŞİFRE'); var p1 = el('input'); p1.type = 'password'; p1.autocomplete = 'new-password'; p1.placeholder = 'En az ' + MIN + ' karakter';
        var l2 = el('label', null, 'YENİ ŞİFRE (TEKRAR)'); var p2 = el('input'); p2.type = 'password'; p2.autocomplete = 'new-password'; p2.placeholder = 'Şifrenizi tekrar yazın';
        var rules = el('div', 'rules'); var r1 = el('div'); r1.appendChild(el('i')); r1.appendChild(document.createTextNode('En az ' + MIN + ' karakter'));
        var r2 = el('div'); r2.appendChild(el('i')); r2.appendChild(document.createTextNode('Şifreler aynı')); rules.appendChild(r1); rules.appendChild(r2);
        var err = el('div', 'error'); var btn = el('button', null, 'Şifreyi kaydet'); btn.type = 'button';
        function check() { r1.className = p1.value.length >= MIN ? 'on' : ''; r2.className = p2.value && p1.value === p2.value ? 'on' : ''; }
        p1.oninput = check; p2.oninput = check;
        btn.onclick = function () {
          err.style.display = 'none';
          if (p1.value.length < MIN) { err.textContent = 'Şifre en az ' + MIN + ' karakter olmalı.'; err.style.display = 'block'; return; }
          if (p1.value !== p2.value) { err.textContent = 'Şifreler aynı değil.'; err.style.display = 'block'; return; }
          btn.disabled = true; btn.textContent = 'Kaydediliyor…';
          call('resetPassword', { oobCode: code, newPassword: p1.value })
            .then(function () { message(true, 'Şifreniz değiştirildi', 'Yeni şifrenizle OtoHead uygulamasından giriş yapabilirsiniz.'); })
            .catch(function (e) { btn.disabled = false; btn.textContent = 'Şifreyi kaydet'; err.textContent = reason(e); err.style.display = 'block'; });
        };
        [l1, p1, l2, p2, rules, err, btn].forEach(function (n) { app.appendChild(n); });
        app.appendChild(el('p', 'muted', 'Bu isteği siz yapmadıysanız sayfayı kapatın; şifreniz değişmez.'));
      })
      .catch(function (e) { message(false, 'Bağlantı kullanılamıyor', reason(e)); });
    return;
  }

  message(false, 'Desteklenmeyen işlem', 'Bu bağlantı türü desteklenmiyor. Yardım için emrullah-basar@outlook.com adresine yazabilirsiniz.');
})();
