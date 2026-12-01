// İşletme ekranlarının çizgi ikonları (emoji yerine; her platformda aynı,
// kurumsal görünüm). react-native-svg zaten uygulamada var.
import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

export function CameraIcon({ size = 20, color = '#fff' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z" />
      <Circle cx={12} cy={13.5} r={3.5} />
    </Svg>
  );
}

export function GalleryIcon({ size = 20, color = '#fff' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Rect x={3} y={4} width={18} height={16} rx={2} />
      <Circle cx={9} cy={10} r={1.8} />
      <Path d="M21 16l-5-5-8 9" />
    </Svg>
  );
}

type IconProps = { size?: number; color?: string };
const base = (size: number, color: string) => ({
  width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: color,
  strokeWidth: 1.9, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const,
});

// Alt menü ikonları
export function TodayIcon({ size = 24, color = '#000' }: IconProps) {
  return (
    <Svg {...base(size, color)}>
      <Rect x={3.5} y={5} width={17} height={15} rx={2} />
      <Path d="M3.5 10h17M8 3v4M16 3v4" />
      <Path d="M9 14.5l2 2 4-4" />
    </Svg>
  );
}
export function CarIcon({ size = 24, color = '#000' }: IconProps) {
  return (
    <Svg {...base(size, color)}>
      <Path d="M5 16l1.5-5a2 2 0 0 1 1.9-1.4h7.2a2 2 0 0 1 1.9 1.4L19 16" />
      <Rect x={3.5} y={15} width={17} height={4} rx={1.5} />
      <Circle cx={7.5} cy={19.5} r={1.2} />
      <Circle cx={16.5} cy={19.5} r={1.2} />
    </Svg>
  );
}
export function ShieldIcon({ size = 24, color = '#000' }: IconProps) {
  return (
    <Svg {...base(size, color)}>
      <Path d="M12 3l7 3v5c0 4.5-3 8.3-7 10-4-1.7-7-5.5-7-10V6l7-3z" />
      <Path d="M9 12l2 2 4-4" />
    </Svg>
  );
}
export function StoreIcon({ size = 24, color = '#000' }: IconProps) {
  return (
    <Svg {...base(size, color)}>
      <Path d="M4 9l1.5-5h13L20 9" />
      <Path d="M4 9a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0 2.7 2.7 0 0 0 5.3 0" />
      <Path d="M5 11v9h14v-9M10 20v-5h4v5" />
    </Svg>
  );
}
export function PlusIcon({ size = 26, color = '#fff' }: IconProps) {
  return (
    <Svg {...base(size, color)} strokeWidth={2.4}>
      <Path d="M12 5v14M5 12h14" />
    </Svg>
  );
}
export function ChevronRight({ size = 18, color = '#616C7B' }: IconProps) {
  return (
    <Svg {...base(size, color)}>
      <Path d="M9 6l6 6-6 6" />
    </Svg>
  );
}
