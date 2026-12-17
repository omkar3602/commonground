import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView } from 'react-native';
import { api } from '../api';
import { HeaderSave } from '../HeaderSave';
import { InterestPicker } from '../InterestPicker';
import { useSession } from '../session';
import { buzz, s, useBusy } from '../ui';

export default function Interests() {
  const { me, refreshMe } = useSession();
  const [likes, setLikes] = useState(me?.interests ?? []);
  const [busy, run] = useBusy();
  const save = () => run(async () => {
    await api('PUT', '/me', { name: me!.name, bio: me!.bio, links: me!.links, interests: likes });
    await refreshMe();
    buzz.done();
    router.back();
  });
  return (
    <>
      <HeaderSave onSave={save} disabled={busy || !likes.length} />
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={s.page} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"><InterestPicker value={likes} onChange={setLikes} /></ScrollView>
    </>
  );
}
