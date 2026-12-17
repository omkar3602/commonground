import * as Location from 'expo-location';
import { RefreshControl, ScrollView, Text } from 'react-native';
import { api, Person } from '../../../api';
import { toCell } from '../../../grid';
import { PeopleList } from '../../../people';
import { useLoad, useSession } from '../../../session';
import { c } from '../../../theme';
import { Button, Empty, Icon, Row, s, Section, useBusy } from '../../../ui';

async function appear() {
  if (!(await Location.requestForegroundPermissionsAsync()).granted) throw new Error('Allow location in Settings to find people nearby. Events work without it.');
  const { coords } = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
  await api('PUT', '/presence', { ...toCell(coords.latitude, coords.longitude), minutes: 60 });
}

export default function Nearby() {
  const { me, refreshMe } = useSession();
  const until = me?.visible_until && new Date(me.visible_until) > new Date() ? new Date(me.visible_until) : null;
  const people = useLoad<Person[]>(until ? '/nearby' : null);
  const [busy, run] = useBusy();
  const show = () => run(async () => { await appear(); await refreshMe(); });
  const hide = () => run(async () => { await api('DELETE', '/presence'); await refreshMe(); });
  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={s.page}
      refreshControl={until ? <RefreshControl refreshing={people.pulling} onRefresh={() => people.pull(async () => { await appear(); await refreshMe(); })} /> : undefined}>
      {until ? (
        <>
          <Section note="Pull down to update your area and look again.">
            <Row title="You’re visible" detail={`Until ${until.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`} left={<Icon name="eye.fill" />} />
            <Row title="Hide me now" onPress={hide} chevron={false} danger />
          </Section>
          {!!people.error && <Text style={[s.small, { color: c.red }]}>{people.error}</Text>}
          {!!people.data?.length && <PeopleList title="Around you" people={people.data} />}
          {people.data?.length === 0 && <Empty icon="person.2" title="Nobody yet" text="No one around you shares your interests right now. Adding a few more interests helps." />}
        </>
      ) : (
        <Empty icon="location.circle" title="See who’s around" text="You’ll be visible for an hour. People see your rough distance, never where you are.">
          <Button title="I’m around" icon="location.fill" onPress={show} busy={busy} />
        </Empty>
      )}
    </ScrollView>
  );
}
