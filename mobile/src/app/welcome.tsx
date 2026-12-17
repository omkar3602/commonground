import { useState } from 'react';
import { Pressable, ScrollView, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { api, saveToken } from '../api';
import { InterestPicker } from '../InterestPicker';
import { pickPhoto } from '../photo';
import { useSession } from '../session';
import { c } from '../theme';
import { Button, Field, Icon, Row, s, say, Section, useBusy } from '../ui';

export default function Welcome() {
  const { start } = useSession();
  const [step, setStep] = useState(0), [name, setName] = useState(''), [adult, setAdult] = useState(false), [likes, setLikes] = useState<string[]>([]);
  const [photo, setPhoto] = useState<{ uri: string; base64: string } | null>(null);
  const [busy, run] = useBusy();
  const finish = () => run(async () => {
    const r = await api<{ token: string }>('POST', '/signup', { name, interests: likes, adult });
    await saveToken(r.token);
    // The account exists now, so a failed photo must not stop the sign-up.
    if (photo) await api('PUT', '/me/photo', { image: photo.base64 }).catch(() => say('Your photo didn’t upload', 'You can add it again in You.'));
    await start();
  });
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.page }}>
      <ScrollView contentContainerStyle={[s.page, step === 0 && { flexGrow: 1, justifyContent: 'center' }]} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
        {step === 0 ? (
          <>
            <View style={{ alignItems: 'center', gap: 14 }}>
              <Pressable accessibilityRole="button" accessibilityLabel={photo ? 'Change photo' : 'Add a photo'} onPress={() => run(async () => { const p = await pickPhoto(); if (p) setPhoto(p); })}
                style={{ width: 112, height: 112, borderRadius: 56, overflow: 'hidden', backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center', gap: 4 }}>
                {photo ? <Image source={photo.uri} style={{ width: 112, height: 112 }} /> : <><Icon name="camera.fill" size={30} /><Text style={[s.small, { color: c.accent }]}>Add photo</Text></>}
              </Pressable>
              <Text style={{ fontSize: 34, fontWeight: '700', color: c.text }}>CommonGround</Text>
              <Text style={[s.body, { color: c.soft, textAlign: 'center' }]}>Meet people around you who like what you like.</Text>
            </View>
            <Section note="Your phone shares only a rough area, about 500 m across, and only while you choose to be visible.">
              <Field label="First name" placeholder="Required" value={name} onChangeText={setName} maxLength={40} autoComplete="given-name" textContentType="givenName" />
              <Row title="I’m 18 or older" right={<Switch accessibilityLabel="I’m 18 or older" value={adult} onValueChange={setAdult} trackColor={{ true: c.accent }} />} />
            </Section>
          </>
        ) : (
          <>
            <Text style={{ fontSize: 34, fontWeight: '700', color: c.text }}>What are you into?</Text>
            <InterestPicker value={likes} onChange={setLikes} />
          </>
        )}
      </ScrollView>
      <View style={{ padding: 16, gap: 6, width: '100%', maxWidth: 640, alignSelf: 'center' }}>
        {step === 0 ? <Button title="Continue" onPress={() => setStep(1)} disabled={!name.trim() || !adult} />
          : <><Button title="Get started" onPress={finish} busy={busy} disabled={!likes.length} /><Button kind="plain" title="Back" onPress={() => setStep(0)} disabled={busy} /></>}
      </View>
    </SafeAreaView>
  );
}
