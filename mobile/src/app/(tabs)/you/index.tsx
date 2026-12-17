import { router } from 'expo-router';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { api } from '../../../api';
import { nice } from '../../../catalog';
import { LINKS } from '../../../links';
import { pickPhoto } from '../../../photo';
import { useSession } from '../../../session';
import { c } from '../../../theme';
import { Avatar, buzz, Chip, confirm, Icon, Row, s, Section, useBusy } from '../../../ui';

export default function You() {
  const { me, refreshMe, signedOut } = useSession();
  const [busy, run] = useBusy();
  if (!me) return null;
  const links = LINKS.filter((l) => me.links[l.key]);
  const photo = () => run(async () => {
    const p = await pickPhoto();
    if (!p) return;
    await api('PUT', '/me/photo', { image: p.base64 });
    await refreshMe();
    buzz.done();
  });
  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={s.page}>
      <View style={{ alignItems: 'center', gap: 8 }}>
        <Pressable accessibilityRole="button" accessibilityLabel={me.photo_id ? 'Change photo' : 'Add a photo'} onPress={photo} disabled={busy} style={({ pressed }) => ({ opacity: busy || pressed ? 0.6 : 1, alignItems: 'center', gap: 8 })}>
          <Avatar id={me.photo_id} name={me.name} size={112} />
          <Text style={[s.small, { color: c.accent }]}>{busy ? 'Working…' : me.photo_id ? 'Change photo' : 'Add photo'}</Text>
        </Pressable>
        <Text style={{ fontSize: 28, fontWeight: '700', color: c.text }}>{me.name}</Text>
        {!!me.bio && <Text style={[s.body, { color: c.soft, textAlign: 'center' }]}>{me.bio}</Text>}
      </View>
      <Section title="Interests">
        <View style={[s.chips, { padding: 16 }]}>{me.interests.map((i) => <Chip key={i} text={nice(i)} />)}</View>
        <Row title="Change interests" left={<Icon name="sparkles" />} onPress={() => router.push('/interests')} />
      </Section>
      <Section title="Profile" note="People see your links only after you’ve both waved.">
        {links.map((l) => <Row key={l.key} title={l.label} detail={me.links[l.key]} left={<Icon name={l.icon} />} />)}
        <Row title={links.length ? 'Edit name, about and links' : 'Add about and social links'} left={<Icon name="pencil" />} onPress={() => router.push('/edit')} />
      </Section>
      <Section>
        {me.photo_id && <Row title="Remove photo" danger chevron={false} onPress={() => confirm('Remove your photo?', 'People will see your initial instead.', 'Remove', () => run(async () => { await api('DELETE', '/me/photo'); await refreshMe(); }))} />}
        <Row title="Delete account" danger chevron={false} onPress={() => confirm('Delete your account?', 'Your profile, photo, waves and chats are gone for good.', 'Delete', () => run(async () => { await api('DELETE', '/me'); await signedOut(); }))} />
      </Section>
    </ScrollView>
  );
}
