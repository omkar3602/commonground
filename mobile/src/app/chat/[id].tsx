import { useHeaderHeight } from 'expo-router/react-navigation';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api, ApiError, Match, Msg } from '../../api';
import { LINKS } from '../../links';
import { Safety } from '../../Safety';
import { useLoad, useSession } from '../../session';
import { c } from '../../theme';
import { Avatar, buzz, Icon, Row, s, say, Section } from '../../ui';

export default function Chat() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { me, incoming } = useSession();
  const history = useLoad<Msg[]>(`/matches/${id}/messages`), matches = useLoad<Match[]>('/matches');
  const who = matches.data?.find((m) => m.id === id);
  const [extra, setExtra] = useState<Msg[]>([]), [text, setText] = useState(''), [info, setInfo] = useState(false);
  const inset = useSafeAreaInsets(), header = useHeaderHeight();
  useEffect(() => { if (incoming?.match_id === id) setExtra((x) => [...x, incoming]); }, [incoming, id]);
  const all = [...new Map([...(history.data ?? []), ...extra].map((m) => [m.id, m])).values()].sort((a, b) => b.id - a.id);
  const send = async () => {
    const body = text.trim();
    if (!body) return;
    setText('');
    buzz.tap();
    try {
      const m = await api<Msg>('POST', `/matches/${id}/messages`, { body });
      setExtra((x) => [...x, m]);
    } catch (e: any) {
      setText(body);
      say((e as ApiError).status === 404 ? 'This chat has ended' : 'Not sent', (e as ApiError).status === 404 ? undefined : e.message);
    }
  };
  const links = LINKS.filter((l) => who?.links[l.key]);
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.plain }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={header}>
      <Stack.Screen options={{
        headerTitle: () => who ? <Pressable accessibilityRole="button" accessibilityLabel={`${who.name}, profile and links`} onPress={() => setInfo(!info)} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Avatar id={who.photo_id} name={who.name} size={30} /><Text style={[s.body, { fontWeight: '600' }]}>{who.name}</Text><Icon name={info ? 'chevron.up' : 'chevron.down'} size={11} color={c.soft} /></Pressable> : null,
      }} />
      {info && who ? (
        <ScrollView style={{ backgroundColor: c.page }} contentContainerStyle={s.page}>
          <View style={{ alignItems: 'center', gap: 8 }}><Avatar id={who.photo_id} name={who.name} size={112} />{!!who.bio && <Text style={[s.body, { textAlign: 'center' }]}>{who.bio}</Text>}</View>
          {links.length > 0 && <Section title="Links">{links.map((l) => <Row key={l.key} title={l.label} detail={who.links[l.key]} left={<Icon name={l.icon} />} onPress={() => Linking.openURL(l.url(who.links[l.key]!)).catch(() => say('Couldn’t open that link'))} />)}</Section>}
          <Safety userId={who.user_id} name={who.name} onGone={router.back} />
        </ScrollView>
      ) : (
        <>
          <FlatList inverted data={all} keyExtractor={(m) => String(m.id)} keyboardDismissMode="interactive" contentContainerStyle={{ padding: 12, gap: 4 }}
            renderItem={({ item }) => {
              const mine = item.sender === me?.id;
              return <View style={{ alignSelf: mine ? 'flex-end' : 'flex-start', maxWidth: '78%', backgroundColor: mine ? c.accent : c.bubble, borderRadius: 19, borderCurve: 'continuous', paddingHorizontal: 14, paddingVertical: 8 }}><Text style={[s.body, mine && { color: c.onAccent }]}>{item.body}</Text></View>;
            }} />
          {history.data?.length === 0 && !extra.length && <Text style={[s.small, { textAlign: 'center', padding: 12 }]}>You both waved. Say hello.</Text>}
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8, paddingHorizontal: 12, paddingTop: 8, paddingBottom: Math.max(inset.bottom, 8) }}>
            <TextInput accessibilityLabel="Message" placeholder="Message" placeholderTextColor={c.faint} value={text} onChangeText={setText} maxLength={2000} multiline
              style={[s.body, { flex: 1, maxHeight: 120, borderWidth: 1, borderColor: c.line, borderRadius: 20, paddingHorizontal: 14, paddingTop: 9, paddingBottom: 9 }]} />
            <Pressable accessibilityRole="button" accessibilityLabel="Send" disabled={!text.trim()} onPress={send} hitSlop={8} style={{ opacity: text.trim() ? 1 : 0.35, paddingBottom: 3 }}><Icon name="arrow.up.circle.fill" size={34} /></Pressable>
          </View>
        </>
      )}
    </KeyboardAvoidingView>
  );
}
