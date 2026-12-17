import { router, useFocusEffect } from 'expo-router';
import { RefreshControl, ScrollView, Text } from 'react-native';
import { Match, Person } from '../../../api';
import { PeopleList } from '../../../people';
import { useLoad, useSession } from '../../../session';
import { c } from '../../../theme';
import { Avatar, Empty, Row, s, Section } from '../../../ui';

export default function Chats() {
  const { seen } = useSession();
  const waves = useLoad<Person[]>('/waves'), matches = useLoad<Match[]>('/matches');
  useFocusEffect(seen);
  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={s.page} refreshControl={<RefreshControl refreshing={matches.pulling} onRefresh={() => matches.pull(waves.load)} />}>
      {!!(matches.error || waves.error) && <Text style={[s.small, { color: c.red }]}>{matches.error || waves.error}</Text>}
      {!!waves.data?.length && <PeopleList title="Waved at you" people={waves.data} waveBack />}
      {!!matches.data?.length && (
        <Section title={waves.data?.length ? 'Chats' : undefined}>
          {matches.data.map((m) => <Row key={m.id} title={m.name} detail={m.last_message ?? 'You both waved. Say hello.'} left={<Avatar id={m.photo_id} name={m.name} />} onPress={() => router.push({ pathname: '/chat/[id]', params: { id: m.id } })} />)}
        </Section>
      )}
      {matches.data?.length === 0 && waves.data?.length === 0 && <Empty icon="hand.wave" title="No chats yet" text="When you and someone else both wave, you can talk here." />}
    </ScrollView>
  );
}
