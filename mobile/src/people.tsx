import { router } from 'expo-router';
import { Text, View } from 'react-native';
import { Person } from './api';
import { open } from './session';
import { Avatar, reason, Row, s, Section } from './ui';

export const away = (m?: number) => (m === undefined ? '' : m < 500 ? 'In your area' : `About ${m / 1000} km`);

export function PeopleList({ people, title, waveBack }: { people: Person[]; title?: string; waveBack?: boolean }) {
  return (
    <Section title={title}>
      {people.map((p) => (
        <Row key={p.user_id} title={p.name} detail={p.shared.map(reason).join(', ')} left={<Avatar id={p.photo_id} name={p.name} />}
          right={<Text style={s.small}>{away(p.distance_m)}</Text>}
          onPress={() => { open.person = { ...p, waveBack }; router.push('/person'); }} />
      ))}
    </Section>
  );
}
