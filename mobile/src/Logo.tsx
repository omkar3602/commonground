import { View } from 'react-native';
import { c } from './theme';

/** Two circles that overlap: the common ground. */
export function Logo({ size = 64 }: { size?: number }) {
  const d = size * 0.7;
  return (
    <View style={{ width: size * 1.3, height: size, alignItems: 'center', justifyContent: 'center' }} accessibilityElementsHidden importantForAccessibility="no">
      <View style={{ position: 'absolute', left: 0, width: d, height: d, borderRadius: d / 2, backgroundColor: c.accent, opacity: 0.9 }} />
      <View style={{ position: 'absolute', right: 0, width: d, height: d, borderRadius: d / 2, backgroundColor: '#F2B134', opacity: 0.85 }} />
    </View>
  );
}

/** Rings around a point, for "see who's around". */
export function Radar({ size = 200, children }: { size?: number; children?: React.ReactNode }) {
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      {[1, 0.7, 0.42].map((k) => <View key={k} style={{ position: 'absolute', width: size * k, height: size * k, borderRadius: size * k / 2, backgroundColor: c.accent, opacity: k === 1 ? 0.06 : k === 0.7 ? 0.1 : 0.18 }} />)}
      {children}
    </View>
  );
}
