// Yakıt özeti: son iki tam dolum arasından hesaplanan güncel ölçüm (lacivert
// kart) ve önceki ölçümlerle karşılaştırmalı tüketim grafiği. Tüm değerler
// computeAnalysis / consumptionPoints ile aynı formülden gelir; tahmin yoktur.
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, { Circle, Path, Line, Text as SvgText } from 'react-native-svg';
import { FuelAnalysis, FuelRecord } from '../../types';
import { consumptionPoints, lastFullSpan } from '../../utils/fuelUtils';

const NAVY = '#0B2550';
const CREAM = '#F4F1E8';
const MONTHS = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];

interface Props {
  analysis:        FuelAnalysis | null;
  pendingAnalysis: boolean;
  historyLength:   number;
  history:         FuelRecord[];
}

const fmt = (n: number, d: number) => n.toLocaleString('tr-TR', { minimumFractionDigits: d, maximumFractionDigits: d });
const shortDate = (s: string) => {
  const [d, m] = s.split('.').map(Number);
  return `${d} ${MONTHS[m - 1]}`;
};

function Chart({ points }: { points: { value: number; date: string }[] }) {
  const pts = points.slice(-8);
  const W = 320, H = 130, padX = 14, padTop = 22, padBottom = 26;
  // Eksen yalnızca min–max'a sıkıştırılırsa 0,1'lik farklar dağ gibi görünür;
  // en az ±0,75 lt/100 km'lik bir pencere kullanılır ki eğim gerçek farkı yansıtsın.
  const lo = Math.min(...pts.map(p => p.value)), hi = Math.max(...pts.map(p => p.value));
  const mid = (lo + hi) / 2, half = Math.max((hi - lo) / 2 + 0.3, 0.75);
  const min = mid - half, span = half * 2;
  const xy = pts.map((p, i) => [
    padX + (i * (W - padX * 2)) / (pts.length - 1),
    padTop + (1 - (p.value - min) / span) * (H - padTop - padBottom),
  ]);
  // Yumuşak eğri: ardışık noktalar arasında yatay kontrol noktalı kübik Bezier.
  let d = `M${xy[0][0]} ${xy[0][1]}`;
  for (let i = 1; i < xy.length; i++) {
    const [x0, y0] = xy[i - 1], [x1, y1] = xy[i], cx = (x0 + x1) / 2;
    d += ` C${cx} ${y0} ${cx} ${y1} ${x1} ${y1}`;
  }
  const [lx, ly] = xy[xy.length - 1];
  return (
    <View>
      <Svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`}>
        <Line x1={padX} x2={W - padX} y1={H - padBottom + 6} y2={H - padBottom + 6} stroke="#E3E8F0" strokeWidth={1} />
        <Path d={`${d} L${lx} ${H - padBottom + 6} L${xy[0][0]} ${H - padBottom + 6} Z`} fill="rgba(11,37,80,0.06)" />
        <Path d={d} stroke={NAVY} strokeWidth={2.6} fill="none" strokeLinecap="round" />
        {xy.map(([x, y], i) => (
          <Circle key={i} cx={x} cy={y} r={i === xy.length - 1 ? 5 : 3} fill={i === xy.length - 1 ? '#FFFFFF' : NAVY} stroke={NAVY} strokeWidth={i === xy.length - 1 ? 2.6 : 0} />
        ))}
        {pts.length <= 6 && xy.map(([x, y], i) => (
          <SvgText
            key={`t${i}`} x={Math.min(Math.max(x, 16), W - 16)} y={y - 10} fontSize={11.5} textAnchor="middle"
            fill={i === xy.length - 1 ? NAVY : '#5E6878'} fontWeight={i === xy.length - 1 ? '700' : '500'}
          >
            {fmt(pts[i].value, 2)}
          </SvgText>
        ))}
      </Svg>
      <View style={c.axis}>
        {pts.map((p, i) => (
          <Text key={i} style={[c.axisText, i === pts.length - 1 && c.axisTextLast]} numberOfLines={1}>
            {i === 0 || i === pts.length - 1 || pts.length <= 5 ? shortDate(p.date) : ''}
          </Text>
        ))}
      </View>
    </View>
  );
}

export default function FuelAnalysisView({ analysis, pendingAnalysis, historyLength, history }: Props) {
  if (analysis) {
    const span = lastFullSpan(history);
    const points = consumptionPoints(history);
    return (
      <>
        <View style={c.hero}>
          <View style={c.heroTop}>
            <View style={c.dot} />
            <Text style={c.eyebrow}>SON ÖLÇÜM</Text>
            {span && <Text style={c.span} numberOfLines={1}>{shortDate(span.from)} – {shortDate(span.to)}</Text>}
          </View>
          <View style={c.heroMain}>
            <View>
              <Text style={c.big} allowFontScaling={false}>{fmt(analysis.consumptionPer100Km, 2)}</Text>
              <Text style={c.bigUnit}>lt / 100 km ortalama tüketim</Text>
            </View>
          </View>
          <View style={c.statRow}>
            <View style={c.stat}>
              <Text style={c.statValue} allowFontScaling={false}>{fmt(analysis.totalDistance, 0)} km</Text>
              <Text style={c.statLabel}>yol</Text>
            </View>
            <View style={c.statDivider} />
            <View style={c.stat}>
              <Text style={c.statValue} allowFontScaling={false}>{fmt(analysis.totalLiters, 2)} lt</Text>
              <Text style={c.statLabel}>yakıt</Text>
            </View>
            <View style={c.statDivider} />
            <View style={c.stat}>
              <Text style={c.statValue} allowFontScaling={false}>{fmt(analysis.costPerKm, 2)} ₺</Text>
              <Text style={c.statLabel}>km başı</Text>
            </View>
          </View>
          <Text style={c.heroNote}>Son iki tam dolum arası · harcanan {fmt(analysis.totalCost, 2)} ₺</Text>
        </View>

        {points.length >= 2 && (
          <View style={c.chartCard}>
            <Text style={c.chartTitle}>Tüketim</Text>
            <Text style={c.chartSub}>Tam dolumlar arası ölçümler · lt/100 km</Text>
            <Chart points={points} />
          </View>
        )}
      </>
    );
  }

  if (pendingAnalysis || historyLength > 0) {
    return (
      <View style={c.hero}>
        <View style={c.heroTop}>
          <View style={[c.dot, { backgroundColor: '#F0A23B' }]} />
          <Text style={c.eyebrow}>TÜKETİM HESAPLANIYOR</Text>
        </View>
        <Text style={c.pendingTitle}>Bir tam dolum daha</Text>
        <Text style={c.pendingText}>
          Ortalama tüketim, iki tam (depo dolu) dolum arasından hesaplanır. Bir sonraki tam dolumu kaydettiğinde sonuç burada görünür.
        </Text>
      </View>
    );
  }

  return null;
}

const c = StyleSheet.create({
  hero: {
    backgroundColor: NAVY, borderRadius: 28, marginHorizontal: 18, marginTop: 6, padding: 20,
    shadowColor: '#0A1E40', shadowOffset: { width: 0, height: 14 }, shadowOpacity: 0.22, shadowRadius: 22, elevation: 9,
  },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 9, height: 9, borderRadius: 5, backgroundColor: '#3DD68C' },
  eyebrow: { fontSize: 12, fontWeight: '800', letterSpacing: 1.4, color: 'rgba(244,241,232,0.85)' },
  span: { marginLeft: 'auto', fontSize: 13.5, color: 'rgba(244,241,232,0.7)', fontWeight: '500' },
  heroMain: { marginTop: 10 },
  big: { fontSize: 58, lineHeight: 64, fontWeight: '800', color: CREAM, letterSpacing: -2 },
  bigUnit: { fontSize: 14.5, color: 'rgba(244,241,232,0.78)', fontWeight: '500', marginTop: -2 },
  statRow: {
    flexDirection: 'row', marginTop: 18, paddingTop: 16,
    borderTopWidth: 1, borderTopColor: 'rgba(244,241,232,0.14)',
  },
  stat: { flex: 1 },
  statDivider: { width: 1, backgroundColor: 'rgba(244,241,232,0.14)', marginHorizontal: 12 },
  statValue: { fontSize: 19, fontWeight: '800', color: CREAM, letterSpacing: -0.3 },
  statLabel: { fontSize: 13, color: 'rgba(244,241,232,0.7)', marginTop: 2 },
  heroNote: { fontSize: 12.5, color: 'rgba(244,241,232,0.62)', marginTop: 14 },
  pendingTitle: { fontSize: 24, fontWeight: '800', color: CREAM, letterSpacing: -0.4, marginTop: 10 },
  pendingText: { fontSize: 14, color: 'rgba(244,241,232,0.78)', marginTop: 6, lineHeight: 20 },

  chartCard: {
    backgroundColor: '#FFFFFF', borderRadius: 24, borderWidth: 1, borderColor: '#E6EAF0',
    marginHorizontal: 18, marginTop: 14, paddingTop: 16, paddingHorizontal: 16, paddingBottom: 12,
  },
  chartTitle: { fontSize: 19, fontWeight: '800', color: '#0D1520', letterSpacing: -0.3 },
  chartSub: { fontSize: 13, color: '#5E6878', marginTop: 2, marginBottom: 4 },
  axis: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 2, marginTop: -4 },
  axisText: { fontSize: 11.5, color: '#7A8494', minWidth: 30, textAlign: 'center' },
  axisTextLast: { color: '#0D1520', fontWeight: '700' },
});
