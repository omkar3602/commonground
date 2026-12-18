import { ColorValue, DynamicColorIOS, Platform, PlatformColor } from 'react-native';

// System colours on iOS, so light and dark mode and higher contrast work by themselves.
const sys = (ios: string, other: string): ColorValue => (Platform.OS === 'ios' ? PlatformColor(ios) : other);
export const c = {
  text: sys('label', '#111614'),
  soft: sys('secondaryLabel', '#5B6A64'),
  faint: sys('tertiaryLabel', '#8B9892'),
  page: sys('systemGroupedBackground', '#F6F2EE'),
  cell: sys('secondarySystemGroupedBackground', '#FFFFFF'),
  plain: sys('systemBackground', '#FFFFFF'),
  fill: sys('tertiarySystemFill', '#ECE6E1'),
  bubble: sys('systemGray5', '#EEE8E3'),
  line: sys('separator', '#D5DCD8'),
  red: sys('systemRed', '#C4342B'),
  accent: Platform.OS === 'ios' ? DynamicColorIOS({ light: '#D9542B', dark: '#FF7A4D' }) : '#D9542B',
  tint: Platform.OS === 'ios' ? DynamicColorIOS({ light: '#FCEAE2', dark: '#3B2018' }) : '#FCEAE2',
  live: Platform.OS === 'ios' ? DynamicColorIOS({ light: '#1F9D63', dark: '#3DD68C' }) : '#1F9D63',
  onAccent: Platform.OS === 'ios' ? DynamicColorIOS({ light: '#FFFFFF', dark: '#2A0F05' }) : '#FFFFFF',
};
