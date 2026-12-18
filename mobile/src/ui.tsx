import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { SFSymbol, SymbolView } from 'expo-symbols';
import { ReactNode, useState } from 'react';
import { ActivityIndicator, Alert, Platform, Pressable, StyleSheet, Text, TextInput, TextInputProps, View } from 'react-native';
import { photoUrl, Shared } from './api';
import { nice } from './catalog';
import { c } from './theme';

const phone = Platform.OS !== 'web';
export const buzz = {
  tap: () => { if (phone) Haptics.selectionAsync(); },
  press: () => { if (phone) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); },
  done: () => { if (phone) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); },
};

/** System alert on phones; the browser is only for development. */
export function say(title: string, message?: string) {
  if (phone) Alert.alert(title, message);
  else console.warn(title, message);
}
export function confirm(title: string, message: string, action: string, go: () => void) {
  if (phone) Alert.alert(title, message, [{ text: 'Cancel', style: 'cancel' }, { text: action, style: 'destructive', onPress: go }]);
  else go();
}

export const Icon = ({ name, size = 22, color = c.accent }: { name: SFSymbol; size?: number; color?: any }) => <SymbolView name={name} size={size} tintColor={color} fallback={<View style={{ width: size, height: size }} />} />;

export function Button({ title, icon, onPress, kind = 'filled', busy, disabled }: { title: string; icon?: SFSymbol; onPress: () => void; kind?: 'filled' | 'tinted' | 'plain' | 'danger'; busy?: boolean; disabled?: boolean }) {
  const off = busy || disabled, color = kind === 'filled' ? c.onAccent : kind === 'danger' ? c.red : c.accent;
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled: !!off, busy: !!busy }} disabled={off} onPress={() => { buzz.press(); onPress(); }}
      style={({ pressed }) => [s.button, kind === 'filled' && { backgroundColor: c.accent }, kind === 'tinted' && { backgroundColor: c.fill }, { opacity: off ? 0.4 : pressed ? 0.7 : 1 }]}>
      {busy ? <ActivityIndicator color={color} /> : <>{icon && <Icon name={icon} size={20} color={color} />}<Text style={[s.buttonText, { color }]}>{title}</Text></>}
    </Pressable>
  );
}

/** Placeholder colours for people without a photo, picked from the name so a person keeps theirs. */
const WARM = ['#E0794F', '#D4A24C', '#7FA36B', '#5E9C9A', '#7C83C9', '#C46F9B', '#B9835A'];

export function Avatar({ id, name, size = 52 }: { id: string | null | undefined; name: string; size?: number }) {
  const box = { width: size, height: size, borderRadius: size / 2 };
  return id ? (
    <Image source={photoUrl(id)} style={box} contentFit="cover" transition={150} accessibilityLabel={`Photo of ${name}`} />
  ) : (
    <View style={[box, { backgroundColor: WARM[[...name].reduce((h, ch) => h + ch.charCodeAt(0), 0) % WARM.length], alignItems: 'center', justifyContent: 'center' }]}>
      <Text style={{ fontSize: size * 0.42, fontWeight: '700', color: '#fff' }}>{name.trim().charAt(0).toUpperCase()}</Text>
    </View>
  );
}

/** A grouped list section, like in Settings. */
export function Section({ title, note, children }: { title?: string; note?: string; children: ReactNode }) {
  const rows = (Array.isArray(children) ? children.flat() : [children]).filter(Boolean);
  return (
    <View style={{ gap: 7 }}>
      {title && <Text style={s.sectionTitle} accessibilityRole="header">{title}</Text>}
      <View style={s.section}>
        {rows.map((r, i) => <View key={(r as any)?.key ?? i}>{i > 0 && <View style={s.line} />}{r}</View>)}
      </View>
      {note && <Text style={s.sectionNote}>{note}</Text>}
    </View>
  );
}

export function Row({ title, detail, left, right, onPress, danger, chevron = !!onPress }: { title: string; detail?: string; left?: ReactNode; right?: ReactNode; onPress?: () => void; danger?: boolean; chevron?: boolean }) {
  const body = (
    <>
      {left}
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[s.body, danger && { color: c.red }]}>{title}</Text>
        {!!detail && <Text style={s.small} numberOfLines={2}>{detail}</Text>}
      </View>
      {right}
      {chevron && <Icon name="chevron.right" size={13} color={c.faint} />}
    </>
  );
  return onPress ? <Pressable accessibilityRole="button" onPress={() => { buzz.tap(); onPress(); }} style={({ pressed }) => [s.row, pressed && { backgroundColor: c.fill }]}>{body}</Pressable> : <View style={s.row}>{body}</View>;
}

export function Field({ label, ...p }: { label: string } & TextInputProps) {
  return (
    <View style={[s.row, p.multiline && { alignItems: 'flex-start' }]}>
      <Text style={[s.body, { width: 96 }]}>{label}</Text>
      <TextInput accessibilityLabel={label} placeholderTextColor={c.faint} clearButtonMode="while-editing" {...p} style={[s.body, { flex: 1, padding: 0 }, p.multiline && { minHeight: 66 }]} />
    </View>
  );
}

export const reason = (x: Shared) => (x.yours === x.theirs ? nice(x.yours) : `${nice(x.theirs)} ~ your ${nice(x.yours)}`);

export function Chip({ text, on, onPress, soft, small }: { text: string; on?: boolean; onPress?: () => void; soft?: boolean; small?: boolean }) {
  return (
    <Pressable disabled={!onPress} accessibilityRole={onPress ? 'button' : 'text'} accessibilityState={{ selected: !!on }} onPress={() => { buzz.tap(); onPress?.(); }}
      style={({ pressed }) => [s.chip, { backgroundColor: on ? c.accent : soft ? c.tint : c.fill, opacity: pressed ? 0.7 : 1 }, small && s.chipSmall]}>
      <Text style={{ fontSize: small ? 13 : 15, fontWeight: '600', color: on ? c.onAccent : soft ? c.accent : c.text }}>{text}</Text>
    </Pressable>
  );
}

export function Empty({ icon, title, text, children }: { icon: SFSymbol; title: string; text: string; children?: ReactNode }) {
  return (
    <View style={{ alignItems: 'center', gap: 10, paddingVertical: 48, paddingHorizontal: 24 }}>
      <Icon name={icon} size={46} color={c.faint} />
      <Text style={[s.heading, { textAlign: 'center' }]}>{title}</Text>
      <Text style={[s.body, { color: c.soft, textAlign: 'center' }]}>{text}</Text>
      {children && <View style={{ alignSelf: 'stretch', marginTop: 8 }}>{children}</View>}
    </View>
  );
}

export function useBusy() {
  const [busy, setBusy] = useState(false);
  const run = async (job: () => Promise<unknown>) => {
    setBusy(true);
    try { await job(); } catch (e: any) { say('That didn’t work', e.message); } finally { setBusy(false); }
  };
  return [busy, run] as const;
}

export const s = StyleSheet.create({
  page: { padding: 16, paddingBottom: 40, gap: 24, width: '100%', maxWidth: 640, alignSelf: 'center' },
  button: { minHeight: 50, borderRadius: 14, borderCurve: 'continuous', paddingHorizontal: 20, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center' },
  buttonText: { fontSize: 17, fontWeight: '600' },
  section: { backgroundColor: c.cell, borderRadius: 12, borderCurve: 'continuous', overflow: 'hidden' },
  sectionTitle: { fontSize: 20, fontWeight: '700', color: c.text },
  sectionNote: { fontSize: 13, lineHeight: 18, color: c.soft, paddingHorizontal: 16 },
  line: { height: StyleSheet.hairlineWidth, backgroundColor: c.line, marginLeft: 16 },
  row: { minHeight: 46, paddingHorizontal: 16, paddingVertical: 11, flexDirection: 'row', alignItems: 'center', gap: 12 },
  heading: { fontSize: 20, fontWeight: '700', color: c.text },
  body: { fontSize: 17, lineHeight: 22, color: c.text },
  small: { fontSize: 15, lineHeight: 20, color: c.soft },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderRadius: 18, paddingHorizontal: 13, minHeight: 36, justifyContent: 'center' },
  chipSmall: { minHeight: 26, paddingHorizontal: 10, borderRadius: 13 },
  card: { backgroundColor: c.cell, borderRadius: 18, borderCurve: 'continuous', padding: 14, flexDirection: 'row', gap: 14, alignItems: 'center', boxShadow: '0 1px 3px rgba(60,30,10,0.08)' },
  title: { fontSize: 34, fontWeight: '800', letterSpacing: -0.5, color: c.text },
});
