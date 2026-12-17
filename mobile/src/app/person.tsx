import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { api } from '../api';
import { away } from '../people';
import { Safety } from '../Safety';
import { open, waved } from '../session';
import { c } from '../theme';
import { Avatar, Button, buzz, Chip, reason, s, say, Section, useBusy } from '../ui';

export default function PersonSheet() {
  const [p] = useState(open.person);
  const [done, setDone] = useState(!!p && waved.has(p.user_id));
  const [busy, run] = useBusy();
  if (!p) return null;
  const wave = () => run(async () => {
    const r = await api<{ match_id: string | null }>('POST', `/people/${p.user_id}/wave`).catch((e) => { if (e.status === 404) { say(`${p.name} isn’t around any more`); return null; } throw e; });
    if (!r) return;
    buzz.done();
    waved.add(p.user_id);
    setDone(true);
    if (r.match_id) { router.back(); router.push({ pathname: '/chat/[id]', params: { id: r.match_id } }); }
  });
  return (
    <ScrollView contentContainerStyle={[s.page, { paddingTop: 32 }]}>
      <View style={{ alignItems: 'center', gap: 8 }}>
        <Avatar id={p.photo_id} name={p.name} size={128} />
        <Text style={{ fontSize: 28, fontWeight: '700', color: c.text }}>{p.name}</Text>
        {p.distance_m !== undefined && <Text style={s.small}>{away(p.distance_m)}</Text>}
        {!!p.bio && <Text style={[s.body, { textAlign: 'center' }]}>{p.bio}</Text>}
      </View>
      <Button title={done ? 'Waved' : p.waveBack ? 'Wave back' : 'Wave'} icon={done ? 'checkmark' : 'hand.wave.fill'} onPress={wave} busy={busy} disabled={done} />
      {!!p.shared.length && <Section title="In common"><View style={[s.chips, { padding: 16 }]}>{p.shared.map((x) => <Chip key={x.yours} text={reason(x)} />)}</View></Section>}
      <Safety userId={p.user_id} name={p.name} onGone={router.back} />
    </ScrollView>
  );
}
