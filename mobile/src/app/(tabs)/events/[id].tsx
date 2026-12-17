import { router, Stack, useLocalSearchParams } from 'expo-router';
import { RefreshControl, ScrollView, Share, Text } from 'react-native';
import { api, Ev, Person } from '../../../api';
import { PeopleList } from '../../../people';
import { useLoad } from '../../../session';
import { c } from '../../../theme';
import { confirm, Empty, Icon, Row, s, Section, useBusy } from '../../../ui';
import { when } from './index';

export default function EventScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const events = useLoad<Ev[]>('/events'), people = useLoad<Person[]>(`/events/${id}/people`);
  const ev = events.data?.find((e) => e.id === id);
  const [, run] = useBusy();
  return (
    <>
      <Stack.Screen options={{ title: ev?.name ?? '' }} />
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={s.page} refreshControl={<RefreshControl refreshing={people.pulling} onRefresh={() => people.pull()} />}>
        {ev && (
          <Section>
            <Row title={ev.code} detail={`Event code. Ends ${when(ev.ends_at)}`} left={<Icon name="number" />} />
            <Row title="Share the code" left={<Icon name="square.and.arrow.up" />} chevron={false} onPress={() => run(() => Share.share({ message: `Join “${ev.name}” on CommonGround with code ${ev.code}` }))} />
          </Section>
        )}
        {!!people.error && <Text style={[s.small, { color: c.red }]}>{people.error}</Text>}
        {!!people.data?.length && <PeopleList title="You have something in common" people={people.data} />}
        {people.data?.length === 0 && <Empty icon="person.2" title="Nobody yet" text="When someone here shares your interests, they’ll show up." />}
        <Section><Row title="Leave event" danger chevron={false} onPress={() => confirm('Leave this event?', 'People here won’t see you any more.', 'Leave', () => run(async () => { await api('DELETE', `/events/${id}/me`); router.back(); }))} /></Section>
      </ScrollView>
    </>
  );
}
