// Uygulama genelinde kullanılan çizgi ikonlar (emoji yerine). Hepsi 24×24
// viewBox, yuvarlak uçlu, aynı çizgi kalınlığıyla çizilir ki yan yana
// durduklarında tutarlı görünsünler.
import React from 'react';
import Svg, { Path, Circle, Rect } from 'react-native-svg';

export interface IconProps {
  size?: number;
  color?: string;
  strokeWidth?: number;
}

const base = (size: number) => ({ width: size, height: size, viewBox: '0 0 24 24', fill: 'none' as const });
const line = (color: string, w: number) => ({ stroke: color, strokeWidth: w, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const });

export const HomeIcon = ({ size = 24, color = '#0F2D52', strokeWidth = 1.9 }: IconProps) => (
  <Svg {...base(size)}>
    <Path d="M3.5 10.5 12 3.8l8.5 6.7V19a1.5 1.5 0 0 1-1.5 1.5h-4.2v-6h-5.6v6H5a1.5 1.5 0 0 1-1.5-1.5z" {...line(color, strokeWidth)} />
  </Svg>
);

export const FuelIcon = ({ size = 24, color = '#0F2D52', strokeWidth = 1.9 }: IconProps) => (
  <Svg {...base(size)}>
    <Path d="M5 20.5V5a1.5 1.5 0 0 1 1.5-1.5h6A1.5 1.5 0 0 1 14 5v15.5M3.5 20.5h12M7.5 7.5h4" {...line(color, strokeWidth)} />
    <Path d="M14 10h1.5a1.5 1.5 0 0 1 1.5 1.5V16a1.5 1.5 0 0 0 3 0V8.6a2 2 0 0 0-.6-1.4L17 5" {...line(color, strokeWidth)} />
  </Svg>
);

export const CarIcon = ({ size = 24, color = '#0F2D52', strokeWidth = 1.9 }: IconProps) => (
  <Svg {...base(size)}>
    <Path d="M4 16.5v-4.2l1.8-4.6A2 2 0 0 1 7.7 6.4h8.6a2 2 0 0 1 1.9 1.3l1.8 4.6v4.2a1 1 0 0 1-1 1h-1.5M7.5 17.5H5a1 1 0 0 1-1-1M10 17.5h4M4.5 12.3h15" {...line(color, strokeWidth)} />
    <Circle cx="8.7" cy="17.5" r="1.7" {...line(color, strokeWidth)} />
    <Circle cx="15.3" cy="17.5" r="1.7" {...line(color, strokeWidth)} />
  </Svg>
);

export const ChatIcon = ({ size = 24, color = '#0F2D52', strokeWidth = 1.9 }: IconProps) => (
  <Svg {...base(size)}>
    <Path d="M20.5 11.6a8.3 8.3 0 0 1-12.2 7.3L3.5 20.5l1.6-4.5A8.3 8.3 0 1 1 20.5 11.6z" {...line(color, strokeWidth)} />
    <Path d="M8.5 10.3h7M8.5 13.5h4.5" {...line(color, strokeWidth)} />
  </Svg>
);

export const ShieldIcon = ({ size = 22, color = '#0F2D52', strokeWidth = 1.9 }: IconProps) => (
  <Svg {...base(size)}>
    <Path d="M12 3.5 5 6.2v5.2c0 4.3 2.9 7.7 7 9.1 4.1-1.4 7-4.8 7-9.1V6.2z" {...line(color, strokeWidth)} />
    <Path d="m9 12 2.2 2.2L15.3 10" {...line(color, strokeWidth)} />
  </Svg>
);

export const GaugeIcon = ({ size = 22, color = '#0F2D52', strokeWidth = 1.9 }: IconProps) => (
  <Svg {...base(size)}>
    <Path d="M4.2 17.5a8.5 8.5 0 1 1 15.6 0" {...line(color, strokeWidth)} />
    <Path d="m12 13.5 3.5-4" {...line(color, strokeWidth)} />
    <Circle cx="12" cy="13.8" r="1.3" {...line(color, strokeWidth)} />
  </Svg>
);

export const WrenchIcon = ({ size = 22, color = '#0F2D52', strokeWidth = 1.9 }: IconProps) => (
  <Svg {...base(size)}>
    <Path d="M14.7 6.3a4 4 0 0 0-5.3 5.2l-5.6 5.6a1.8 1.8 0 0 0 2.6 2.6l5.6-5.6a4 4 0 0 0 5.2-5.3l-2.4 2.4-2.5-.6-.6-2.5z" {...line(color, strokeWidth)} />
  </Svg>
);

export const DocumentIcon = ({ size = 22, color = '#0F2D52', strokeWidth = 1.9 }: IconProps) => (
  <Svg {...base(size)}>
    <Path d="M14 3.5H7A1.5 1.5 0 0 0 5.5 5v14A1.5 1.5 0 0 0 7 20.5h10a1.5 1.5 0 0 0 1.5-1.5V8z" {...line(color, strokeWidth)} />
    <Path d="M14 3.5V8h4.5M9 12.5h6M9 16h6" {...line(color, strokeWidth)} />
  </Svg>
);

export const TireIcon = ({ size = 22, color = '#0F2D52', strokeWidth = 1.9 }: IconProps) => (
  <Svg {...base(size)}>
    <Circle cx="12" cy="12" r="8.5" {...line(color, strokeWidth)} />
    <Circle cx="12" cy="12" r="3.5" {...line(color, strokeWidth)} />
    <Path d="M12 3.5v5M12 15.5v5M3.5 12h5M15.5 12h5" {...line(color, strokeWidth)} />
  </Svg>
);

export const BatteryIcon = ({ size = 22, color = '#0F2D52', strokeWidth = 1.9 }: IconProps) => (
  <Svg {...base(size)}>
    <Rect x="3.5" y="7" width="17" height="12" rx="1.8" {...line(color, strokeWidth)} />
    <Path d="M7.5 7V5h2v2M14.5 7V5h2v2M7 13h3M15.5 11.5v3M14 13h3" {...line(color, strokeWidth)} />
  </Svg>
);

export const CalendarIcon = ({ size = 20, color = '#0F2D52', strokeWidth = 1.9 }: IconProps) => (
  <Svg {...base(size)}>
    <Rect x="3.5" y="5" width="17" height="15.5" rx="2" {...line(color, strokeWidth)} />
    <Path d="M3.5 10h17M8 3.5v3M16 3.5v3" {...line(color, strokeWidth)} />
  </Svg>
);

export const PlusIcon = ({ size = 20, color = '#0F2D52', strokeWidth = 2.2 }: IconProps) => (
  <Svg {...base(size)}>
    <Path d="M12 5v14M5 12h14" {...line(color, strokeWidth)} />
  </Svg>
);

export const ChevronRightIcon = ({ size = 18, color = '#616C7B', strokeWidth = 2 }: IconProps) => (
  <Svg {...base(size)}>
    <Path d="m9.5 6 6 6-6 6" {...line(color, strokeWidth)} />
  </Svg>
);

export const ChevronDownIcon = ({ size = 18, color = '#616C7B', strokeWidth = 2 }: IconProps) => (
  <Svg {...base(size)}>
    <Path d="m6 9.5 6 6 6-6" {...line(color, strokeWidth)} />
  </Svg>
);

export const ArrowDownIcon = ({ size = 14, color = '#12873D', strokeWidth = 2.2 }: IconProps) => (
  <Svg {...base(size)}>
    <Path d="M12 5v14M6 13l6 6 6-6" {...line(color, strokeWidth)} />
  </Svg>
);

export const ArrowUpIcon = ({ size = 14, color = '#B26205', strokeWidth = 2.2 }: IconProps) => (
  <Svg {...base(size)}>
    <Path d="M12 19V5M6 11l6-6 6 6" {...line(color, strokeWidth)} />
  </Svg>
);

export const CameraIcon = ({ size = 22, color = '#0F2D52', strokeWidth = 1.9 }: IconProps) => (
  <Svg {...base(size)}>
    <Path d="M4 8.5A1.5 1.5 0 0 1 5.5 7h2.3l1.5-2.2h5.4L16.2 7h2.3A1.5 1.5 0 0 1 20 8.5v9.5a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18z" {...line(color, strokeWidth)} />
    <Circle cx="12" cy="13" r="3.6" {...line(color, strokeWidth)} />
  </Svg>
);

export const CheckIcon = ({ size = 16, color = '#FFFFFF', strokeWidth = 2.6 }: IconProps) => (
  <Svg {...base(size)}>
    <Path d="m5 12.5 4.5 4.5L19 7.5" {...line(color, strokeWidth)} />
  </Svg>
);

export const CheckCircleIcon = ({ size = 48, color = '#12873D', strokeWidth = 1.8 }: IconProps) => (
  <Svg {...base(size)}>
    <Circle cx="12" cy="12" r="9" {...line(color, strokeWidth)} />
    <Path d="m8 12.3 2.8 2.8L16.2 9.6" {...line(color, strokeWidth)} />
  </Svg>
);

export const HourglassIcon = ({ size = 48, color = '#B26205', strokeWidth = 1.8 }: IconProps) => (
  <Svg {...base(size)}>
    <Path d="M6.5 3.5h11M6.5 20.5h11M7.5 3.5v2.8a4.5 4.5 0 0 0 2 3.7L12 12l2.5-2a4.5 4.5 0 0 0 2-3.7V3.5M7.5 20.5v-2.8a4.5 4.5 0 0 1 2-3.7L12 12l2.5 2a4.5 4.5 0 0 1 2 3.7v2.8" {...line(color, strokeWidth)} />
  </Svg>
);

export const LockIcon = ({ size = 48, color = '#0F2D52', strokeWidth = 1.8 }: IconProps) => (
  <Svg {...base(size)}>
    <Rect x="4.5" y="10.5" width="15" height="10" rx="2" {...line(color, strokeWidth)} />
    <Path d="M8 10.5V7.5a4 4 0 0 1 8 0v3M12 14.5v2.5" {...line(color, strokeWidth)} />
  </Svg>
);

export const AlertIcon = ({ size = 16, color = '#DC2626', strokeWidth = 2 }: IconProps) => (
  <Svg {...base(size)}>
    <Circle cx="12" cy="12" r="9" {...line(color, strokeWidth)} />
    <Path d="M12 7.5v5.5M12 16.4v.1" {...line(color, strokeWidth)} />
  </Svg>
);

export const ScanIcon = ({ size = 24, color = '#0F2D52', strokeWidth = 1.9 }: IconProps) => (
  <Svg {...base(size)}>
    <Path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2M7.5 12h9" {...line(color, strokeWidth)} />
  </Svg>
);

// Kayıt türüne göre uygun ikon (bilinmeyen/özel türlerde anahtar).
export function RecordTypeIcon({ type, ...p }: IconProps & { type: string }) {
  const t = type.toLocaleLowerCase('tr-TR');
  if (t.includes('kasko') || t.includes('sigorta')) return <ShieldIcon {...p} />;
  if (t.includes('muayene')) return <GaugeIcon {...p} />;
  if (t.includes('lastik') || t.includes('rot')) return <TireIcon {...p} />;
  if (t.includes('akü')) return <BatteryIcon {...p} />;
  return <WrenchIcon {...p} />;
}
