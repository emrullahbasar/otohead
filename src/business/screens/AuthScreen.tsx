// İşletme hesabı: oluştur / giriş yap / şifre sıfırla. Hesap e-posta ve
// şifreyle açılır; aynı anda tek telefonda açık kalır. Akış yaygın
// uygulamalardaki gibidir: şifre tekrarı, canlı şifre kuralları, e-posta yazım
// önerisi, ayrı "şifremi unuttum" adımı ve tekrar gönderme bekleme süresi.
import React, { useEffect, useRef, useState } from 'react';
import { View, Text, ScrollView, Pressable, KeyboardAvoidingView, TextInput } from 'react-native';
import { authErrorText, resetPassword, signIn, signUp } from '../cloud';
import { Card, Field, PrimaryButton, Segmented, s, t } from '../ui';
import { CheckIcon } from '../../components/icons';

type Mode = 'signup' | 'signin' | 'reset';

interface Props {
  header: React.ReactNode;
  // Başarılı girişten sonra çağrılır; isNew: yeni hesap mı açıldı.
  onDone: (isNew: boolean) => Promise<void> | void;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const MIN_PASSWORD = 8;
const RESEND_SECONDS = 60;

// Sık yapılan alan adı yazım hataları → öneri ("Bunu mu demek istediniz?").
const DOMAIN_FIX: Record<string, string> = {
  'gmial.com': 'gmail.com', 'gmai.com': 'gmail.com', 'gmal.com': 'gmail.com', 'gamil.com': 'gmail.com',
  'gmail.co': 'gmail.com', 'gmail.cm': 'gmail.com', 'gmail.con': 'gmail.com', 'gnail.com': 'gmail.com',
  'hotmial.com': 'hotmail.com', 'hotmal.com': 'hotmail.com', 'hotmail.co': 'hotmail.com', 'hotmail.con': 'hotmail.com',
  'outlok.com': 'outlook.com', 'outlook.co': 'outlook.com', 'outlook.con': 'outlook.com',
  'yahooo.com': 'yahoo.com', 'yaho.com': 'yahoo.com', 'icloud.co': 'icloud.com', 'iclod.com': 'icloud.com',
};
const suggestEmail = (e: string): string | null => {
  const [user, domain] = e.trim().toLowerCase().split('@');
  return user && domain && DOMAIN_FIX[domain] ? `${user}@${DOMAIN_FIX[domain]}` : null;
};

export default function AuthScreen({ header, onDone }: Props) {
  const [mode, setMode] = useState<Mode>('signup');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [password2, setPassword2] = useState('');
  const [show, setShow] = useState(false);
  const [err, setErr] = useState<{ email?: string; password?: string; password2?: string; general?: string }>({});
  const [busy, setBusy] = useState(false);
  const [resetSent, setResetSent] = useState<string | null>(null);  // gönderilen adres
  const [cooldown, setCooldown] = useState(0);
  const passRef = useRef<TextInput>(null);
  const pass2Ref = useRef<TextInput>(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const id = setTimeout(() => setCooldown(c => c - 1), 1000);
    return () => clearTimeout(id);
  }, [cooldown]);

  const cleanEmail = email.trim().toLowerCase();
  const suggestion = suggestEmail(email);
  const lenOk = password.length >= MIN_PASSWORD;
  const matchOk = password2.length > 0 && password === password2;

  const switchMode = (m: Mode) => { setMode(m); setErr({}); setResetSent(null); };

  const submit = async () => {
    const e: typeof err = {};
    if (!EMAIL_RE.test(cleanEmail)) e.email = 'Geçerli bir e-posta adresi yazın.';
    if (mode === 'signup') {
      if (!lenOk) e.password = `Şifre en az ${MIN_PASSWORD} karakter olmalı.`;
      else if (password !== password2) e.password2 = 'Şifreler aynı değil.';
    } else if (!password) e.password = 'Şifrenizi yazın.';
    setErr(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    try {
      if (mode === 'signup') await signUp(cleanEmail, password);
      else await signIn(cleanEmail, password);
      await onDone(mode === 'signup');
    } catch (ex) {
      const msg = authErrorText(ex);
      if (/e-posta adresi/.test(msg)) setErr({ email: msg });
      else if (/Şifre en az/.test(msg)) setErr({ password: msg });
      else setErr({ general: msg });
    } finally {
      setBusy(false);
    }
  };

  const sendReset = async () => {
    if (!EMAIL_RE.test(cleanEmail)) { setErr({ email: 'Geçerli bir e-posta adresi yazın.' }); return; }
    setBusy(true);
    try {
      await resetPassword(cleanEmail);
      setResetSent(cleanEmail);
      setCooldown(RESEND_SECONDS);
      setErr({});
    } catch (ex) {
      setErr({ general: authErrorText(ex) });
    } finally {
      setBusy(false);
    }
  };

  const emailField = (
    <>
      <Field label="E-posta" placeholder="ornek@isletme.com" value={email}
        onChangeText={v => { setEmail(v); if (err.email || err.general) setErr({}); }}
        error={err.email} keyboardType="email-address" autoCapitalize="none" autoCorrect={false}
        autoComplete="email" textContentType={mode === 'signup' ? 'emailAddress' : 'username'}
        returnKeyType={mode === 'reset' ? 'send' : 'next'}
        onSubmitEditing={() => (mode === 'reset' ? sendReset() : passRef.current?.focus())} blurOnSubmit={mode === 'reset'} />
      {suggestion && !err.email ? (
        <Pressable onPress={() => setEmail(suggestion)} hitSlop={6} style={{ marginTop: -6, marginBottom: t.spacing.sm }}>
          <Text style={{ fontSize: 13.5, color: t.color.text.secondary }}>
            Bunu mu demek istediniz: <Text style={{ color: t.color.brand.primary, fontWeight: '700', textDecorationLine: 'underline' }}>{suggestion}</Text>?
          </Text>
        </Pressable>
      ) : null}
    </>
  );

  const generalError = err.general ? (
    <View style={{ backgroundColor: t.color.danger.bg, borderColor: t.color.danger.border, borderWidth: 1, borderRadius: t.radius.md, padding: t.spacing.md, marginBottom: t.spacing.sm }}>
      <Text style={{ color: t.color.danger.default, fontWeight: '600' }}>{err.general}</Text>
    </View>
  ) : null;

  // ── Şifremi unuttum ──
  if (mode === 'reset') {
    return (
      <KeyboardAvoidingView style={s.screen} behavior="padding">
        {header}
        <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
          <Text style={st.title}>Şifrenizi sıfırlayın</Text>
          {resetSent ? (
            <Card>
              <Text style={[s.body, { fontWeight: '700' }]}>E-postanızı kontrol edin</Text>
              <Text style={[s.muted, { marginTop: 6, lineHeight: 20 }]}>
                {resetSent} adresi kayıtlıysa şifre sıfırlama bağlantısı gönderdik. Bağlantıya dokunup yeni şifrenizi belirleyin, sonra buradan giriş yapın.
                {'\n\n'}Birkaç dakika içinde gelmezse gereksiz (spam) klasörünü kontrol edin ve adresi doğru yazdığınızdan emin olun.
              </Text>
            </Card>
          ) : (
            <Text style={[s.muted, { marginBottom: t.spacing.md, lineHeight: 20 }]}>
              Hesabınızın e-posta adresini yazın; yeni şifre belirlemeniz için bir bağlantı gönderelim.
            </Text>
          )}
          {emailField}
          {generalError}
          <PrimaryButton
            title={resetSent ? (cooldown > 0 ? `Tekrar gönder (${cooldown})` : 'Tekrar gönder') : 'Bağlantı gönder'}
            onPress={sendReset} busy={busy} disabled={cooldown > 0} />
          <Pressable onPress={() => switchMode('signin')} hitSlop={8} style={st.linkWrap}>
            <Text style={st.link}>Girişe dön</Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    );
  }

  return (
    <KeyboardAvoidingView style={s.screen} behavior="padding">
      {header}
      <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
        {mode === 'signup' && <Text style={st.step}>ADIM 1 / 2 · HESAP</Text>}
        <Card style={{ backgroundColor: t.color.brand.pale, borderColor: t.color.brand.light }}>
          <Text style={[s.body, { fontWeight: '700', color: t.color.brand.primary }]}>
            {mode === 'signup' ? 'İşletme hesabınızı oluşturun' : 'İşletme hesabınıza giriş yapın'}
          </Text>
          <Text style={[s.muted, { marginTop: 4 }]}>
            Araçlarınız, iş kayıtlarınız ve garantileriniz hesabınızda saklanır; telefonunuz değişse de kaybolmaz.
            Hesabınız aynı anda tek telefonda açık kalır.
          </Text>
        </Card>

        <Segmented value={mode} onChange={m => switchMode(m)}
          options={[{ value: 'signup', label: 'Hesap Oluştur' }, { value: 'signin', label: 'Giriş Yap' }]} />
        <View style={{ height: t.spacing.md }} />

        {emailField}
        <Field ref={passRef} label="Şifre" placeholder={mode === 'signup' ? `En az ${MIN_PASSWORD} karakter` : 'Şifreniz'} value={password}
          onChangeText={v => { setPassword(v); if (err.password || err.password2 || err.general) setErr({}); }}
          error={err.password} secureTextEntry={!show} autoCapitalize="none" autoCorrect={false}
          autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
          textContentType={mode === 'signup' ? 'newPassword' : 'password'}
          returnKeyType={mode === 'signup' ? 'next' : 'done'}
          onSubmitEditing={() => (mode === 'signup' ? pass2Ref.current?.focus() : submit())} blurOnSubmit={mode !== 'signup'} />
        {mode === 'signup' && (
          <Field ref={pass2Ref} label="Şifre (tekrar)" placeholder="Şifrenizi tekrar yazın" value={password2}
            onChangeText={v => { setPassword2(v); if (err.password2 || err.general) setErr({}); }}
            error={err.password2} secureTextEntry={!show} autoCapitalize="none" autoCorrect={false}
            autoComplete="new-password" textContentType="newPassword" returnKeyType="done" onSubmitEditing={submit} />
        )}
        {mode === 'signup' && (password.length > 0 || password2.length > 0) ? (
          <View style={{ gap: 4, marginTop: -4, marginBottom: t.spacing.sm }}>
            <Rule ok={lenOk} text={`En az ${MIN_PASSWORD} karakter`} />
            <Rule ok={matchOk} text="Şifreler aynı" />
          </View>
        ) : null}
        <Pressable onPress={() => setShow(v => !v)} hitSlop={8} style={{ alignSelf: 'flex-start', minHeight: 36, justifyContent: 'center', marginBottom: t.spacing.sm }}>
          <Text style={{ color: t.color.brand.primary, fontWeight: '600', fontSize: 13.5 }}>{show ? 'Şifreyi gizle' : 'Şifreyi göster'}</Text>
        </Pressable>

        {generalError}

        <PrimaryButton title={mode === 'signup' ? 'Devam' : 'Giriş Yap'} onPress={submit} busy={busy} />

        {mode === 'signin' && (
          <Pressable onPress={() => switchMode('reset')} hitSlop={8} style={st.linkWrap}>
            <Text style={st.link}>Şifremi unuttum</Text>
          </Pressable>
        )}
        {mode === 'signup' && (
          <Text style={[s.muted, { textAlign: 'center', marginTop: t.spacing.md, fontSize: 12.5 }]}>
            Sonraki adımda işletme adınızı, telefonunuzu, adresinizi ve logonuzu ekleyeceksiniz.
          </Text>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Rule({ ok, text }: { ok: boolean; text: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <View style={{ width: 16, height: 16, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: ok ? '#12873D' : '#CBD3DE' }}>
        <CheckIcon size={11} color="#FFFFFF" />
      </View>
      <Text style={{ fontSize: 13, color: ok ? '#12673A' : t.color.text.muted }}>{text}</Text>
    </View>
  );
}

const st = {
  title: { fontSize: 24, fontWeight: '800' as const, color: '#0D1520', letterSpacing: -0.4, marginBottom: t.spacing.sm },
  step: { fontSize: 12, fontWeight: '800' as const, letterSpacing: 1.4, color: t.color.text.muted, marginBottom: t.spacing.sm },
  linkWrap: { alignSelf: 'center' as const, minHeight: 44, justifyContent: 'center' as const, paddingHorizontal: 8, marginTop: t.spacing.sm },
  link: { color: t.color.text.secondary, textDecorationLine: 'underline' as const, fontSize: 14.5 },
};
