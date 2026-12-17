import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView } from 'react-native';
import { api, Ev } from '../api';
import { Button, Chip, Field, s, Section, useBusy } from '../ui';
import { View } from 'react-native';

const LENGTHS = [[3, '3 hours'], [6, '6 hours'], [12, '12 hours'], [24, '1 day'], [72, '3 days']] as const;

export default function NewEvent() {
  const [name, setName] = useState(''), [hours, setHours] = useState(6);
  const [busy, run] = useBusy();
  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={s.page} keyboardShouldPersistTaps="handled">
      <Section><Field label="Name" placeholder="Photo walk" value={name} onChangeText={setName} maxLength={80} autoFocus /></Section>
      <View style={s.chips}>{LENGTHS.map(([h, t]) => <Chip key={h} text={t} on={h === hours} onPress={() => setHours(h)} />)}</View>
      <Button title="Create event" busy={busy} disabled={!name.trim()} onPress={() => run(async () => {
        const e = await api<Ev>('POST', '/events', { name, hours });
        router.back();
        router.push({ pathname: '/events/[id]', params: { id: e.id } });
      })} />
    </ScrollView>
  );
}
