import { ColorValue, DynamicColorIOS, Platform, PlatformColor } from 'react-native';

// System colours on iOS, so light and dark mode and higher contrast work by themselves.
const sys = (ios: string, other: string): ColorValue => (Platform.OS === 'ios' ? PlatformColor(ios) : other);
export const c = {
  text: sys('label', '#111614'),
  soft: sys('secondaryLabel', '#5B6A64'),
  faint: sys('tertiaryLabel', '#8B9892'),
  page: sys('systemGroupedBackground', '#F2F4F3'),
  cell: sys('secondarySystemGroupedBackground', '#FFFFFF'),
  plain: sys('systemBackground', '#FFFFFF'),
  fill: sys('tertiarySystemFill', '#E6EBE8'),
  bubble: sys('systemGray5', '#E6EBE8'),
  line: sys('separator', '#D5DCD8'),
  red: sys('systemRed', '#C4342B'),
  accent: Platform.OS === 'ios' ? DynamicColorIOS({ light: '#0B7A5B', dark: '#35C295' }) : '#0B7A5B',
  onAccent: Platform.OS === 'ios' ? DynamicColorIOS({ light: '#FFFFFF', dark: '#06231A' }) : '#FFFFFF',
};
