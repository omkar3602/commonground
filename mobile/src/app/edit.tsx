import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { api, Links } from '../api';
import { HeaderSave } from '../HeaderSave';
import { LINKS } from '../links';
import { useSession } from '../session';
import { buzz, Field, s, Section, useBusy } from '../ui';

export default function Edit() {
  const { me, refreshMe } = useSession();
  const [name, setName] = useState(me?.name ?? ''), [bio, setBio] = useState(me?.bio ?? ''), [links, setLinks] = useState<Links>(me?.links ?? {});
  const [busy, run] = useBusy();
  const save = () => run(async () => {
    await api('PUT', '/me', { name, bio, links, interests: me!.interests });
    await refreshMe();
    buzz.done();
    router.back();
  });
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <HeaderSave onSave={save} disabled={busy || !name.trim()} />
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={s.page} keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive">
        <Section>
          <Field label="First name" value={name} onChangeText={setName} maxLength={40} />
          <Field label="About" placeholder="A line or two about you" value={bio} onChangeText={setBio} maxLength={200} multiline />
        </Section>
        <Section title="Links" note="Type a username or paste your profile’s address. People see these only after you’ve both waved.">
          {LINKS.map((l) => (
            <Field key={l.key} label={l.label} placeholder={l.hint} value={links[l.key] ?? ''} onChangeText={(v) => setLinks({ ...links, [l.key]: v })} autoCapitalize="none" autoCorrect={false}
              maxLength={200} keyboardType={l.key === 'website' ? 'url' : 'default'} />
          ))}
        </Section>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
