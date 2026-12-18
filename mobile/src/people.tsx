import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { Person } from './api';
import { open } from './session';
import { c } from './theme';
import { Avatar, buzz, Chip, Icon, reason, s } from './ui';

export const away = (m?: number) => (m === undefined ? '' : m < 500 ? 'In your area' : `About ${m / 1000} km`);

/** One person as a card: who they are, how far, and what you have in common. */
export function PersonCard({ p, waveBack }: { p: Person; waveBack?: boolean }) {
  const shown = p.shared.slice(0, 3), more = p.shared.length - shown.length;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${p.name}, ${p.shared.length} in common`}
      onPress={() => { buzz.tap(); open.person = { ...p, waveBack }; router.push('/person'); }}
      style={({ pressed }) => [s.card, pressed && { transform: [{ scale: 0.98 }] }]}>
      <View>
        <Avatar id={p.photo_id} name={p.name} size={62} />
        {waveBack && <View style={{ position: 'absolute', right: -4, bottom: -4, backgroundColor: c.accent, borderRadius: 13, padding: 4, borderWidth: 2, borderColor: c.cell }}><Icon name="hand.wave.fill" size={13} color={c.onAccent} /></View>}
      </View>
      <View style={{ flex: 1, gap: 6 }}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
          <Text style={{ fontSize: 18, fontWeight: '700', color: c.text, flexShrink: 1 }} numberOfLines={1}>{p.name}</Text>
          {p.distance_m !== undefined && <Text style={{ fontSize: 13, color: c.soft }}>{away(p.distance_m)}</Text>}
        </View>
        <View style={[s.chips, { gap: 6 }]}>
          {shown.map((x) => <Chip key={x.yours + x.theirs} text={reason(x)} soft small />)}
          {more > 0 && <Chip text={`+${more}`} small />}
        </View>
      </View>
      <Icon name="chevron.right" size={13} color={c.faint} />
    </Pressable>
  );
}

export function PeopleList({ people, title, waveBack }: { people: Person[]; title?: string; waveBack?: boolean }) {
  return (
    <View style={{ gap: 10 }}>
      {title && <Text style={s.sectionTitle} accessibilityRole="header">{title}</Text>}
      {people.map((p) => <PersonCard key={p.user_id} p={p} waveBack={waveBack} />)}
    </View>
  );
}
