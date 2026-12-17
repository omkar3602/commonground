import { ReactNode, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, TextInputProps, View } from 'react-native';
import { api, Person } from './api';

export const c = { ink: '#12211C', soft: '#566B63', bg: '#F1F5F3', card: '#FFFFFF', line: '#D9E3DE', accent: '#0B6E53', tint: '#DDF0E8', wave: '#FFCB52', bad: '#A93226' };

export function Button({ title, onPress, kind = 'main', busy, disabled }: { title: string; onPress: () => void; kind?: 'main' | 'plain' | 'wave' | 'bad'; busy?: boolean; disabled?: boolean }) {
  const off = busy || disabled;
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled: !!off }} disabled={off} onPress={onPress}
      style={({ pressed }) => [s.button, s[kind], (pressed || off) && { opacity: 0.6 }]}>
      {busy ? <ActivityIndicator color={kind === 'main' ? '#fff' : c.ink} /> : <Text style={[s.buttonText, kind === 'main' && { color: '#fff' }, kind === 'bad' && { color: c.bad }]}>{title}</Text>}
    </Pressable>
  );
}

export function Field({ label, ...p }: { label: string } & TextInputProps) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={s.label}>{label}</Text>
      <TextInput accessibilityLabel={label} placeholderTextColor="#7C8E87" {...p} style={[s.input, p.multiline && { minHeight: 72, textAlignVertical: 'top' }]} />
    </View>
  );
}

export const Note = ({ children, bad }: { children: ReactNode; bad?: boolean }) => <Text style={[s.note, bad && { color: c.bad }]}>{children}</Text>;

export function away(m?: number) {
  if (m === undefined) return null;
  return m < 500 ? 'In your area' : `About ${m / 1000} km away`;
}

/** Someone you could meet: why you match, a wave, and block or report behind "More". */
export function PersonCard({ p, waved, onWave, onGone, waveBack }: { p: Person; waved: boolean; onWave: () => Promise<void>; onGone: () => void; waveBack?: boolean }) {
  const [more, setMore] = useState(false);
  const [busy, setBusy] = useState(false);
  return (
    <View style={s.card}>
      <View style={s.row}>
        <Text style={s.name}>{p.name}</Text>
        <Text style={s.small}>{away(p.distance_m)}</Text>
      </View>
      {!!p.bio && <Text style={s.body}>{p.bio}</Text>}
      <View style={s.chips}>
        {p.shared.map((x) => (
          <View key={x.yours} style={s.chip}>
            <Text style={s.chipText}>{x.yours === x.theirs ? x.yours : `${x.theirs} ≈ your ${x.yours}`}</Text>
          </View>
        ))}
      </View>
      <View style={s.row}>
        <Button kind="wave" title={waved ? 'Waved' : waveBack ? 'Wave back' : 'Wave'} disabled={waved} busy={busy}
          onPress={async () => { setBusy(true); await onWave(); setBusy(false); }} />
        <Button kind="plain" title={more ? 'Close' : 'More'} onPress={() => setMore(!more)} />
      </View>
      {more && <Safety userId={p.user_id} name={p.name} onGone={onGone} />}
    </View>
  );
}

export function Safety({ userId, name, onGone }: { userId: string; name: string; onGone: () => void }) {
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const go = (path: string, body?: object) => api('POST', `/people/${userId}/${path}`, body).then(onGone, (e) => setError(e.message));
  return (
    <View style={s.safety}>
      <Text style={s.small}>Blocking removes your chat and hides you from each other. {name} isn’t told.</Text>
      <Button kind="bad" title={`Block ${name}`} onPress={() => go('block')} />
      <Field label="What happened? (to report)" value={reason} onChangeText={setReason} maxLength={500} multiline />
      <Button kind="bad" title="Report and block" disabled={!reason.trim()} onPress={() => go('report', { reason })} />
      {!!error && <Note bad>{error}</Note>}
    </View>
  );
}

export const s = StyleSheet.create({
  button: { minHeight: 46, paddingHorizontal: 18, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  main: { backgroundColor: c.accent },
  plain: { backgroundColor: 'transparent' },
  wave: { backgroundColor: c.wave },
  bad: { borderWidth: 1, borderColor: c.bad },
  buttonText: { fontSize: 16, fontWeight: '600', color: c.ink },
  label: { fontSize: 14, fontWeight: '600', color: c.ink },
  input: { backgroundColor: c.card, borderWidth: 1, borderColor: c.line, borderRadius: 12, padding: 12, fontSize: 16, color: c.ink },
  note: { fontSize: 15, lineHeight: 21, color: c.soft },
  card: { backgroundColor: c.card, borderRadius: 16, padding: 16, gap: 12, borderWidth: 1, borderColor: c.line },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  name: { fontSize: 20, fontWeight: '700', color: c.ink, flexShrink: 1 },
  small: { fontSize: 14, color: c.soft },
  body: { fontSize: 16, lineHeight: 22, color: c.ink },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { backgroundColor: c.tint, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6 },
  chipText: { fontSize: 14, color: c.accent, fontWeight: '600' },
  safety: { gap: 12, borderTopWidth: 1, borderColor: c.line, paddingTop: 12 },
  title: { fontSize: 30, fontWeight: '800', color: c.ink, letterSpacing: -0.5 },
  page: { padding: 20, gap: 16, width: '100%', maxWidth: 560, alignSelf: 'center' },
});
