import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, Text } from 'react-native';
import { api, Ev } from '../../../api';
import { useLoad } from '../../../session';
import { c } from '../../../theme';
import { Button, Empty, Field, Icon, Row, s, Section, useBusy } from '../../../ui';

export const when = (iso: string) => new Date(iso).toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' });

export default function Events() {
  const events = useLoad<Ev[]>('/events');
  const [code, setCode] = useState('');
  const [busy, run] = useBusy();
  const join = () => run(async () => {
    const e = await api<Ev>('POST', '/events/join', { code });
    setCode('');
    router.push({ pathname: '/events/[id]', params: { id: e.id } });
  });
  return (
    <>
      <Stack.Screen options={{ headerRight: () => <Pressable accessibilityRole="button" accessibilityLabel="New event" hitSlop={12} onPress={() => router.push('/new-event')} style={{ padding: 6 }}><Icon name="plus" /></Pressable> }} />
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={s.page} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
        <Section title="Join with a code" note="See who at the same event shares your interests. This doesn’t use your location.">
          <Field label="Code" placeholder="ABCD2345" value={code} onChangeText={setCode} autoCapitalize="characters" autoCorrect={false} maxLength={12} returnKeyType="join" onSubmitEditing={() => code.trim() && join()} />
        </Section>
        <Button kind="tinted" title="Join" onPress={join} busy={busy} disabled={!code.trim()} />
        {!!events.error && <Text style={[s.small, { color: c.red }]}>{events.error}</Text>}
        {!!events.data?.length && (
          <Section title="Your events">
            {events.data.map((e) => <Row key={e.id} title={e.name} detail={`Ends ${when(e.ends_at)}`} left={<Icon name="ticket" />} onPress={() => router.push({ pathname: '/events/[id]', params: { id: e.id } })} />)}
          </Section>
        )}
        {events.data?.length === 0 && <Empty icon="ticket" title="No events yet" text="Join one with its code, or start your own with the + button." />}
      </ScrollView>
    </>
  );
}
