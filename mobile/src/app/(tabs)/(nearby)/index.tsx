import * as Location from 'expo-location';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { Radar } from '../../../Logo';
import { api, Person } from '../../../api';
import { toCell } from '../../../grid';
import { PeopleList } from '../../../people';
import { useLoad, useSession } from '../../../session';
import { c } from '../../../theme';
import { Avatar, Button, Empty, Icon, s, useBusy } from '../../../ui';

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
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: c.cell, borderRadius: 16, borderCurve: 'continuous', paddingVertical: 12, paddingHorizontal: 14 }}>
            <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: c.live }} />
            <Text style={[s.body, { flex: 1 }]}>Visible until <Text style={{ fontWeight: '700' }}>{until.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</Text></Text>
            <Pressable accessibilityRole="button" onPress={hide} hitSlop={8}><Text style={{ fontSize: 15, fontWeight: '600', color: c.accent }}>Hide me</Text></Pressable>
          </View>
          {!!people.error && <Text style={[s.small, { color: c.red }]}>{people.error}</Text>}
          {!!people.data?.length && <PeopleList title={`${people.data.length} ${people.data.length === 1 ? 'person' : 'people'} around you`} people={people.data} />}
          {people.data?.length === 0 && <Empty icon="person.2" title="Quiet around here" text="No one nearby shares your interests right now. Pull down to look again, or add a few more interests." />}
        </>
      ) : (
        <View style={{ alignItems: 'center', gap: 14, paddingTop: 36 }}>
          <Radar size={220}>{me ? <Avatar id={me.photo_id} name={me.name} size={76} /> : <Icon name="location.fill" size={40} />}</Radar>
          <Text style={[s.title, { fontSize: 28, textAlign: 'center' }]}>See who’s around</Text>
          <Text style={[s.body, { color: c.soft, textAlign: 'center', maxWidth: 320 }]}>For the next hour, people nearby who like what you like can find you. They see a rough distance, never where you are.</Text>
          <View style={{ alignSelf: 'stretch', marginTop: 8 }}><Button title="I’m around" icon="location.fill" onPress={show} busy={busy} /></View>
        </View>
      )}
    </ScrollView>
  );
}
