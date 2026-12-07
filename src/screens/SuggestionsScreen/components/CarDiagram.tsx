import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, { Path, Ellipse, Rect, Text as SvgText } from 'react-native-svg';
import { tokens } from '../../../config/tokens';
import { SellPanelKey, SellPanelStatus, SellPanels } from '../../../services/suggestionApi';

const t = tokens;

// Kuşbakışı araç şeması — gerçek ekspertiz şablonları gibi: ortada kaput,
// ön cam, tavan, arka cam ve bagaj; iki yanda gövdeye yapışık çamurluk ve
// kapı şeritleri; tekerlek, ayna, far ve stoplar yalnızca görsel. Her parça
// ayrı, dokunulabilir bir Path (yan şeritler parmakla rahat dokunulacak
// genişlikte tutuldu). Dokunulmadıysa (Orijinal) gri, Değişen kırmızı+D,
// Boyalı mavi+B. viewBox 0 0 300 470, önden (üstten) arkaya.

// Sol taraf koordinatları; sağ taraf x → 300 - x ile aynalanır.
const L = 38, R = 78;           // yan şerit (çamurluk/kapı) dış ve iç kenarı
const mirror = (d: string) => d.replace(/(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/g, (_, x, y) => `${300 - Number(x)},${y}`);

const LEFT_PATHS = {
  ÖnÇamurluk: `M${R},38 Q60,38 ${L + 8},62 Q${L},86 ${L},122 L${L},158 L${R},158 Z`,
  ÖnKapı:     `M${L},160 L${R},160 L${R},246 L${L},246 Z`,
  ArkaKapı:   `M${L},248 L${R},248 L${R},334 L${L},334 Z`,
  ArkaÇamurluk: `M${L},336 L${R},336 L${R},434 Q60,434 ${L + 8},410 Q${L},388 ${L},352 Z`,
};

const KAPUT_PATH = 'M82,36 Q150,0 218,36 Q223,92 221,150 L79,150 Q77,92 82,36 Z';
const TAVAN_PATH = 'M96,196 Q150,190 204,196 L204,292 Q150,298 96,292 Z';
const BAGAJ_PATH = 'M79,336 L221,336 Q223,398 218,432 Q150,466 82,432 Q77,398 79,336 Z';

// Yalnızca görsel parçalar
const BODY_OUTLINE = 'M82,33 Q150,-3 218,33 Q241,37 255,62 Q263,86 263,122 L263,352 Q263,388 255,411 Q241,435 218,435 Q150,469 82,435 Q59,435 45,411 Q37,388 37,352 L37,122 Q37,86 45,62 Q59,37 82,33 Z';
const WINDSHIELD = 'M84,154 L216,154 L204,192 L96,192 Z';
const REAR_WINDOW = 'M96,296 L204,296 L216,332 L84,332 Z';
const WHEEL_LEFT = [{ x: 26, y: 70 }, { x: 26, y: 362 }];
const MIRROR_LEFT = 'M38,166 Q22,164 20,176 Q22,186 38,184 Z';

const SIDE_PANEL_PATHS: Record<
  'SolÖnÇamurluk' | 'SağÖnÇamurluk' | 'SolÖnKapı' | 'SağÖnKapı' |
  'SolArkaKapı' | 'SağArkaKapı' | 'SolArkaÇamurluk' | 'SağArkaÇamurluk',
  string
> = {
  SolÖnÇamurluk:   LEFT_PATHS.ÖnÇamurluk,
  SağÖnÇamurluk:   mirror(LEFT_PATHS.ÖnÇamurluk),
  SolÖnKapı:       LEFT_PATHS.ÖnKapı,
  SağÖnKapı:       mirror(LEFT_PATHS.ÖnKapı),
  SolArkaKapı:     LEFT_PATHS.ArkaKapı,
  SağArkaKapı:     mirror(LEFT_PATHS.ArkaKapı),
  SolArkaÇamurluk: LEFT_PATHS.ArkaÇamurluk,
  SağArkaÇamurluk: mirror(LEFT_PATHS.ArkaÇamurluk),
};

const PANEL_LABEL_POS: Record<SellPanelKey, { x: number; y: number }> = {
  Kaput:            { x: 150, y: 96  },
  Tavan:            { x: 150, y: 244 },
  Bagaj:            { x: 150, y: 388 },
  SolÖnÇamurluk:    { x: 59,  y: 112 },
  SağÖnÇamurluk:    { x: 241, y: 112 },
  SolÖnKapı:        { x: 58,  y: 203 },
  SağÖnKapı:        { x: 242, y: 203 },
  SolArkaKapı:      { x: 58,  y: 291 },
  SağArkaKapı:      { x: 242, y: 291 },
  SolArkaÇamurluk:  { x: 59,  y: 380 },
  SağArkaÇamurluk:  { x: 241, y: 380 },
};

const LIGHTS = [
  { cx: 104, cy: 30, rx: 14, ry: 6 }, { cx: 196, cy: 30, rx: 14, ry: 6 },   // far
  { cx: 104, cy: 440, rx: 14, ry: 5 }, { cx: 196, cy: 440, rx: 14, ry: 5 }, // stop
];

const FILL: Record<SellPanelStatus, string> = {
  Orijinal: t.color.bg.muted,
  Değişen:  t.color.danger.default,
  Boyalı:   t.color.info.default,
};
const LABEL: Partial<Record<SellPanelStatus, string>> = { Değişen: 'D', Boyalı: 'B' };

interface Props {
  panels:    SellPanels;
  onPressPanel: (key: SellPanelKey) => void;
}

export function CarDiagram({ panels, onPressPanel }: Props) {
  const renderLabel = (key: SellPanelKey) => {
    const status = panels[key];
    const label = LABEL[status];
    if (!label) return null;
    const pos = PANEL_LABEL_POS[key];
    return (
      <SvgText
        key={`${key}-label`}
        x={pos.x} y={pos.y + 8}
        fontSize={22}
        fontWeight="bold"
        fill="#FFFFFF"
        textAnchor="middle"
      >
        {label}
      </SvgText>
    );
  };

  const renderPanel = (key: SellPanelKey, d: string) => (
    <Path
      key={key}
      d={d}
      fill={FILL[panels[key]]}
      stroke={t.color.bg.surface}
      strokeWidth={3}
      strokeLinejoin="round"
      onPress={() => onPressPanel(key)}
    />
  );

  return (
    <View style={s.wrap}>
      <Svg width="100%" height={380} viewBox="0 0 300 470">
        {/* Tekerlekler gövdenin altından görünür */}
        {WHEEL_LEFT.flatMap((w, i) => [
          <Rect key={`wl${i}`} x={w.x} y={w.y} width={16} height={54} rx={7} fill={t.color.text.primary} opacity={0.75} />,
          <Rect key={`wr${i}`} x={300 - w.x - 16} y={w.y} width={16} height={54} rx={7} fill={t.color.text.primary} opacity={0.75} />,
        ])}
        <Path d={BODY_OUTLINE} fill={t.color.bg.base} stroke={t.color.border.strong} strokeWidth={2} pointerEvents="none" />
        <Path d={MIRROR_LEFT} fill={t.color.border.strong} />
        <Path d={mirror(MIRROR_LEFT)} fill={t.color.border.strong} />

        {renderPanel('SolÖnÇamurluk', SIDE_PANEL_PATHS.SolÖnÇamurluk)}
        {renderPanel('SağÖnÇamurluk', SIDE_PANEL_PATHS.SağÖnÇamurluk)}
        {renderPanel('SolÖnKapı', SIDE_PANEL_PATHS.SolÖnKapı)}
        {renderPanel('SağÖnKapı', SIDE_PANEL_PATHS.SağÖnKapı)}
        {renderPanel('SolArkaKapı', SIDE_PANEL_PATHS.SolArkaKapı)}
        {renderPanel('SağArkaKapı', SIDE_PANEL_PATHS.SağArkaKapı)}
        {renderPanel('SolArkaÇamurluk', SIDE_PANEL_PATHS.SolArkaÇamurluk)}
        {renderPanel('SağArkaÇamurluk', SIDE_PANEL_PATHS.SağArkaÇamurluk)}
        {renderPanel('Kaput', KAPUT_PATH)}
        {renderPanel('Tavan', TAVAN_PATH)}
        {renderPanel('Bagaj', BAGAJ_PATH)}

        {/* Camlar ve lambalar (dokunulmaz) */}
        <Path d={WINDSHIELD} fill="#C9D6E6" pointerEvents="none" />
        <Path d={REAR_WINDOW} fill="#C9D6E6" pointerEvents="none" />
        {LIGHTS.map((l, i) => (
          <Ellipse key={i} cx={l.cx} cy={l.cy} rx={l.rx} ry={l.ry} fill={i < 2 ? '#FFFFFF' : '#E7A3A3'} opacity={0.95} pointerEvents="none" />
        ))}
        {/* Kapı kolları */}
        {[234, 322].flatMap(y => [
          <Rect key={`hl${y}`} x={64} y={y} width={10} height={3} rx={1.5} fill={t.color.text.muted} opacity={0.5} pointerEvents="none" />,
          <Rect key={`hr${y}`} x={226} y={y} width={10} height={3} rx={1.5} fill={t.color.text.muted} opacity={0.5} pointerEvents="none" />,
        ])}

        {(Object.keys(PANEL_LABEL_POS) as SellPanelKey[]).map(key => renderLabel(key))}
      </Svg>
      <View style={s.legend}>
        <LegendDot color={t.color.bg.muted} label="Orijinal" />
        <LegendDot color={t.color.danger.default} label="Değişen (D)" />
        <LegendDot color={t.color.info.default} label="Boyalı (B)" />
      </View>
    </View>
  );
}

function LegendDot({ color, label }: { color: string; label: string }) {
  return (
    <View style={s.legendItem}>
      <View style={[s.legendDot, { backgroundColor: color }]} />
      <Text style={s.legendText}>{label}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: {
    alignItems: 'center',
  },
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: t.spacing.md,
    marginTop: t.spacing.sm,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  legendText: {
    ...t.typography.caption,
    color: t.color.text.muted,
  },
});
