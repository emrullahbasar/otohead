// İşletme ekranlarının ortak parçaları — uygulamanın geri kalanıyla aynı
// tasarım dili (tokens), alan altı hata deseni (danışmanlık formlarıyla aynı).
import React, { forwardRef } from 'react';
import {
  View, Text, TextInput, Pressable, StyleSheet, TextInputProps, ActivityIndicator, ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { tokens } from '../config/tokens';

export const t = tokens;

export function TopBar({ title, subtitle, onBack, right }: {
  title: string; subtitle?: string; onBack?: () => void; right?: React.ReactNode;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[s.topBar, { paddingTop: insets.top + 10 }]}>
      {onBack ? (
        <Pressable onPress={onBack} hitSlop={12} accessibilityRole="button" accessibilityLabel="Geri" style={s.back}>
          <Text style={s.backText}>‹ Geri</Text>
        </Pressable>
      ) : null}
      <View style={{ flex: 1 }}>
        <Text style={s.topTitle} numberOfLines={1} accessibilityRole="header">{title}</Text>
        {subtitle ? <Text style={s.topSub} numberOfLines={1}>{subtitle}</Text> : null}
      </View>
      {right}
    </View>
  );
}

export function Card({ children, style }: { children: React.ReactNode; style?: ViewStyle | ViewStyle[] }) {
  return <View style={[s.card, style as ViewStyle]}>{children}</View>;
}

export function SectionTitle({ children, right }: { children: string; right?: React.ReactNode }) {
  return (
    <View style={s.sectionRow}>
      <Text style={s.sectionTitle}>{children.toLocaleUpperCase('tr-TR')}</Text>
      {right}
    </View>
  );
}

interface FieldProps extends TextInputProps {
  label?: string;
  error?: string;
  hint?: string;
  optional?: boolean;
}

export const Field = forwardRef<TextInput, FieldProps>(({ label, error, hint, optional, style, ...rest }, ref) => (
  <View style={{ marginBottom: t.spacing.md }}>
    {label ? (
      <Text style={s.label}>
        {label.toLocaleUpperCase('tr-TR')}
        {optional ? <Text style={s.optional}>  (isteğe bağlı)</Text> : null}
      </Text>
    ) : null}
    <TextInput
      ref={ref}
      placeholderTextColor={t.color.text.muted}
      style={[s.input, rest.multiline && s.multiline, !!error && s.inputError, style]}
      {...rest}
    />
    {error ? (
      <Text style={s.error} accessibilityRole="alert" accessibilityLiveRegion="polite">{error}</Text>
    ) : hint ? <Text style={s.hint}>{hint}</Text> : null}
  </View>
));

export function PrimaryButton({ title, onPress, busy, disabled, style }: {
  title: string; onPress: () => void; busy?: boolean; disabled?: boolean; style?: ViewStyle;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={busy || disabled}
      accessibilityRole="button"
      style={({ pressed }) => [s.primary, (pressed || busy) && { opacity: 0.85 }, disabled && { opacity: 0.5 }, style]}
    >
      {busy ? <ActivityIndicator color="#fff" /> : <Text style={s.primaryText}>{title}</Text>}
    </Pressable>
  );
}

export function SecondaryButton({ title, onPress, tone = 'default', style }: {
  title: string; onPress: () => void; tone?: 'default' | 'danger' | 'brand'; style?: ViewStyle;
}) {
  const color = tone === 'danger' ? t.color.danger.default : tone === 'brand' ? t.color.brand.primary : t.color.text.secondary;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [s.secondary, pressed && { opacity: 0.6 }, style]}
    >
      <Text style={[s.secondaryText, { color }]}>{title}</Text>
    </Pressable>
  );
}

export function Pill({ text, tone = 'muted' }: { text: string; tone?: 'muted' | 'success' | 'warning' | 'brand' | 'danger' }) {
  const map = {
    muted:   { bg: t.color.bg.muted, fg: t.color.text.muted },
    success: { bg: t.color.success.bg, fg: t.color.success.default },
    warning: { bg: t.color.warning.bg, fg: t.color.warning.default },
    danger:  { bg: t.color.danger.bg, fg: t.color.danger.default },
    brand:   { bg: t.color.brand.light, fg: t.color.brand.primary },
  }[tone];
  return (
    <View style={[s.pill, { backgroundColor: map.bg }]}>
      <Text style={[s.pillText, { color: map.fg }]}>{text}</Text>
    </View>
  );
}

export function Segmented<T extends string>({ options, value, onChange }: {
  options: { value: T; label: string }[]; value: T; onChange: (v: T) => void;
}) {
  return (
    <View style={s.seg} accessibilityRole="radiogroup">
      {options.map(o => {
        const active = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            accessibilityRole="radio"
            accessibilityState={{ selected: active }}
            style={[s.segItem, active && s.segItemActive]}
          >
            <Text style={[s.segText, active && s.segTextActive]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: t.color.bg.base },
  content: { padding: t.spacing.base, paddingBottom: 48 },
  topBar: {
    flexDirection: 'row', alignItems: 'center', gap: t.spacing.md,
    paddingHorizontal: t.spacing.base, paddingBottom: t.spacing.md,
    backgroundColor: t.color.bg.surface, borderBottomWidth: 1, borderBottomColor: t.color.border.divider,
  },
  back: { paddingVertical: 4, paddingRight: 4 },
  backText: { ...t.typography.body, color: t.color.brand.primary, fontWeight: '600' },
  topTitle: { ...t.typography.h2, color: t.color.text.primary },
  topSub: { ...t.typography.caption, color: t.color.text.muted },
  card: {
    backgroundColor: t.color.bg.surface, borderRadius: t.radius.lg, borderWidth: 1,
    borderColor: t.color.border.default, padding: t.spacing.base, marginBottom: t.spacing.md,
  },
  sectionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: t.spacing.sm, marginBottom: t.spacing.sm },
  sectionTitle: { ...t.typography.overline, color: t.color.text.muted },
  label: { ...t.typography.label, color: t.color.text.secondary, marginBottom: 6 },
  optional: { fontWeight: '400', color: t.color.text.muted },
  input: {
    borderWidth: 1, borderColor: t.color.border.default, borderRadius: t.radius.md,
    paddingHorizontal: t.spacing.md, paddingVertical: 11, fontSize: 15,
    backgroundColor: t.color.bg.surface, color: t.color.text.primary,
  },
  multiline: { minHeight: 84, textAlignVertical: 'top' },
  inputError: { borderColor: t.color.danger.default, backgroundColor: t.color.danger.bg },
  error: { ...t.typography.caption, color: t.color.danger.default, fontWeight: '600', marginTop: 4, marginHorizontal: 2 },
  hint: { ...t.typography.caption, color: t.color.text.muted, marginTop: 4, marginHorizontal: 2 },
  primary: {
    height: 52, borderRadius: t.radius.lg, backgroundColor: t.color.brand.primary,
    alignItems: 'center', justifyContent: 'center', marginTop: t.spacing.sm,
  },
  primaryText: { ...t.typography.button, fontSize: 16, color: t.color.text.inverse },
  secondary: { height: 46, alignItems: 'center', justifyContent: 'center' },
  secondaryText: { ...t.typography.button },
  pill: { borderRadius: t.radius.full, paddingHorizontal: 10, paddingVertical: 3, flexShrink: 0 },
  pillText: { fontSize: 12, fontWeight: '600', lineHeight: 16 },
  seg: {
    flexDirection: 'row', backgroundColor: t.color.bg.muted, borderRadius: t.radius.md, padding: 3,
  },
  segItem: { flex: 1, height: 38, borderRadius: t.radius.sm, alignItems: 'center', justifyContent: 'center' },
  segItemActive: { backgroundColor: t.color.bg.surface, ...t.elevation.sm },
  segText: { fontSize: 14, fontWeight: '600', color: t.color.text.muted },
  segTextActive: { color: t.color.brand.primary },
  empty: { ...t.typography.body, color: t.color.text.muted, textAlign: 'center', marginVertical: t.spacing.xl },
  row: { flexDirection: 'row', alignItems: 'center' },
  muted: { ...t.typography.bodySm, color: t.color.text.muted },
  body: { ...t.typography.body, color: t.color.text.primary },
});
