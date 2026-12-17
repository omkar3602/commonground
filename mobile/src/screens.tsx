import * as Location from 'expo-location';
import { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, Pressable, RefreshControl, ScrollView, Switch, Text, TextInput, View } from 'react-native';
import { api, ApiError, Ev, Match, Me, Msg, Person, saveToken } from './api';
import { toCell } from './grid';
import { Button, c, Field, Note, PersonCard, s, Safety } from './ui';

const split = (t: string) => t.split(',').map((x) => x.trim()).filter(Boolean);
const time = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

export function SignUp({ onDone }: { onDone: () => void }) {
  const [name, setName] = useState(''), [bio, setBio] = useState(''), [likes, setLikes] = useState('');
  const [adult, setAdult] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState('');
  const go = async () => {
    setBusy(true);
    try {
      const r = await api<{ token: string }>('POST', '/signup', { name, bio, interests: split(likes), adult });
      await saveToken(r.token);
      onDone();
    } catch (e: any) {
      setError(e.message);
      setBusy(false);
    }
  };
  return (
    <ScrollView contentContainerStyle={s.page} keyboardShouldPersistTaps="handled">
      <Text style={s.title}>CommonGround</Text>
      <Note>Find people nearby, or at the same event, who like what you like.</Note>
      <Field label="First name" value={name} onChangeText={setName} maxLength={40} autoComplete="given-name" />
      <Field label="Your interests, separated by commas" value={likes} onChangeText={setLikes} placeholder="bouldering, chess, film photography" autoCapitalize="none" />
      <Field label="About you (optional)" value={bio} onChangeText={setBio} maxLength={200} multiline />
      <View style={s.row}>
        <Text style={[s.body, { flex: 1 }]}>I’m 18 or older</Text>
        <Switch accessibilityLabel="I’m 18 or older" value={adult} onValueChange={setAdult} trackColor={{ true: c.accent, false: "#A9B8B1" }} />
      </View>
      {!!error && <Note bad>{error}</Note>}
      <Button title="Get started" onPress={go} busy={busy} disabled={!name.trim() || !split(likes).length || !adult} />
      <Note>Your phone sends only a rough area, about 500 m across, and only while you’re visible.</Note>
    </ScrollView>
  );
}

/** Loads on mount and whenever `tick` changes (a live update arrived). */
function useLoad<T>(path: string | null, tick: number) {
  const [data, setData] = useState<T | null>(null), [error, setError] = useState(''), [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    if (!path) return;
    setBusy(true);
    try {
      setData(await api<T>('GET', path));
      setError('');
    } catch (e: any) {
      setError(e.message);
    }
    setBusy(false);
  }, [path]);
  useEffect(() => { load(); }, [load, tick]);
  return { data, error, busy, load, setData };
}

function People({ list, reload, openChat, waveBack }: { list: Person[]; reload: () => void; openChat: (matchId: string) => void; waveBack?: boolean }) {
  const [waved, setWaved] = useState<string[]>([]), [error, setError] = useState('');
  const wave = async (p: Person) => {
    try {
      const r = await api<{ match_id: string | null }>('POST', `/people/${p.user_id}/wave`);
      setWaved((w) => [...w, p.user_id]);
      setError('');
      if (r.match_id) openChat(r.match_id);
    } catch (e: any) {
      setError(e.status === 404 ? `${p.name} isn’t around any more.` : e.message);
    }
  };
  return (
    <>
      {!!error && <Note bad>{error}</Note>}
      {list.map((p) => <PersonCard key={p.user_id} p={p} waveBack={waveBack} waved={waved.includes(p.user_id)} onWave={() => wave(p)} onGone={reload} />)}
    </>
  );
}

export function Nearby({ tick, openChat }: { tick: number; openChat: (m: string) => void }) {
  const me = useLoad<Me>('/me', tick);
  const until = me.data?.visible_until;
  const people = useLoad<Person[]>(until ? '/nearby' : null, tick);
  const [busy, setBusy] = useState(false), [error, setError] = useState('');

  const appear = async () => {
    setBusy(true);
    setError('');
    try {
      const ok = await Location.requestForegroundPermissionsAsync();
      if (!ok.granted) throw new Error('CommonGround needs your location to find people nearby. You can allow it in Settings, or use Events instead.');
      const at = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      await api('PUT', '/presence', { ...toCell(at.coords.latitude, at.coords.longitude), minutes: 60 });
      await me.load();
      await people.load();
    } catch (e: any) {
      setError(e.message);
    }
    setBusy(false);
  };
  const hide = () => api('DELETE', '/presence').then(me.load, (e) => setError(e.message));

  return (
    <ScrollView contentContainerStyle={s.page} refreshControl={<RefreshControl refreshing={people.busy} onRefresh={until ? appear : me.load} />}>
      <Text style={s.title}>Nearby</Text>
      {until ? (
        <View style={s.row}>
          <Text style={[s.body, { flex: 1 }]}>Visible until {time(until)}</Text>
          <Button kind="plain" title="Hide me" onPress={hide} />
        </View>
      ) : (
        <View style={s.card}>
          <Text style={s.body}>You’re hidden. Become visible for an hour to see people around you, and let them see you.</Text>
          <Button title="I’m around" onPress={appear} busy={busy} />
        </View>
      )}
      {!!(error || me.error || people.error) && <Note bad>{error || me.error || people.error}</Note>}
      {until && people.data && <People list={people.data} reload={people.load} openChat={openChat} />}
      {until && people.data?.length === 0 && <Note>Nobody nearby shares your interests right now. Pull down to look again, or add more interests in You.</Note>}
    </ScrollView>
  );
}

export function Events({ tick, openChat }: { tick: number; openChat: (m: string) => void }) {
  const events = useLoad<Ev[]>('/events', tick);
  const [open, setOpen] = useState<Ev | null>(null), [code, setCode] = useState(''), [name, setName] = useState(''), [error, setError] = useState('');
  const people = useLoad<Person[]>(open ? `/events/${open.id}/people` : null, tick);
  const enter = async (path: string, body: object) => {
    try {
      const e = await api<Ev>('POST', path, body);
      setCode(''); setName(''); setError('');
      people.setData(null);
      setOpen(e);
      events.load();
    } catch (e: any) {
      setError(e.message);
    }
  };
  if (open)
    return (
      <ScrollView contentContainerStyle={s.page} refreshControl={<RefreshControl refreshing={people.busy} onRefresh={people.load} />}>
        <View style={{ alignItems: 'flex-start' }}><Button kind="plain" title="‹ Events" onPress={() => setOpen(null)} /></View>
        <Text style={s.title}>{open.name}</Text>
        <Note>Code {open.code}. Share it with people at the event. Ends {new Date(open.ends_at).toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' })}.</Note>
        {!!people.error && <Note bad>{people.error}</Note>}
        {people.data && <People list={people.data} reload={people.load} openChat={openChat} />}
        {people.data?.length === 0 && <Note>Nobody here shares your interests yet.</Note>}
        <Button kind="bad" title="Leave event" onPress={() => api('DELETE', `/events/${open.id}/me`).then(() => { setOpen(null); events.load(); }, (e) => setError(e.message))} />
      </ScrollView>
    );
  return (
    <ScrollView contentContainerStyle={s.page} keyboardShouldPersistTaps="handled">
      <Text style={s.title}>Events</Text>
      <Note>See who at the same event shares your interests. This doesn’t use your location.</Note>
      {events.data?.map((e) => (
        <Pressable key={e.id} accessibilityRole="button" style={s.card} onPress={() => { people.setData(null); setOpen(e); }}>
          <Text style={s.name}>{e.name}</Text>
          <Text style={s.small}>Code {e.code}</Text>
        </Pressable>
      ))}
      <Field label="Event code" value={code} onChangeText={setCode} autoCapitalize="characters" autoCorrect={false} maxLength={12} />
      <Button title="Join" disabled={!code.trim()} onPress={() => enter('/events/join', { code })} />
      <Field label="Or start one: event name" value={name} onChangeText={setName} maxLength={80} />
      <Button title="Create event" disabled={!name.trim()} onPress={() => enter('/events', { name, hours: 12 })} />
      {!!(error || events.error) && <Note bad>{error || events.error}</Note>}
    </ScrollView>
  );
}

export function Chats({ tick, openChat }: { tick: number; openChat: (m: string) => void }) {
  const waves = useLoad<Person[]>('/waves', tick), matches = useLoad<Match[]>('/matches', tick);
  return (
    <ScrollView contentContainerStyle={s.page} refreshControl={<RefreshControl refreshing={matches.busy} onRefresh={() => { waves.load(); matches.load(); }} />}>
      <Text style={s.title}>Chats</Text>
      {!!waves.data?.length && <Text style={s.label}>Waved at you</Text>}
      {waves.data && <People list={waves.data} waveBack reload={waves.load} openChat={openChat} />}
      {matches.data?.map((m) => (
        <Pressable key={m.id} accessibilityRole="button" style={s.card} onPress={() => openChat(m.id)}>
          <Text style={s.name}>{m.name}</Text>
          <Text style={s.small} numberOfLines={1}>{m.last_message ?? 'You both waved. Say hello.'}</Text>
        </Pressable>
      ))}
      {!!(matches.error || waves.error) && <Note bad>{matches.error || waves.error}</Note>}
      {matches.data?.length === 0 && waves.data?.length === 0 && <Note>When you and someone else both wave, your chat shows up here.</Note>}
    </ScrollView>
  );
}

export function Chat({ matchId, me, tick, incoming, onBack }: { matchId: string; me: string; tick: number; incoming: Msg | null; onBack: () => void }) {
  const history = useLoad<Msg[]>(`/matches/${matchId}/messages`, tick);
  const matches = useLoad<Match[]>('/matches', 0);
  const who = matches.data?.find((m) => m.id === matchId);
  const [extra, setExtra] = useState<Msg[]>([]), [text, setText] = useState(''), [more, setMore] = useState(false), [error, setError] = useState('');
  const list = useRef<FlatList<Msg>>(null);
  useEffect(() => { if (incoming?.match_id === matchId) setExtra((x) => [...x, incoming]); }, [incoming, matchId]);
  const all = [...new Map([...(history.data ?? []), ...extra].map((m) => [m.id, m])).values()].sort((a, b) => b.id - a.id);
  const send = async () => {
    const body = text.trim();
    if (!body) return;
    setText('');
    try {
      const m = await api<Msg>('POST', `/matches/${matchId}/messages`, { body });
      setExtra((x) => [...x, m]);
      setError('');
    } catch (e: any) {
      setText(body);
      setError((e as ApiError).status === 404 ? 'This chat has ended.' : e.message);
    }
  };
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[s.row, { padding: 8, borderBottomWidth: 1, borderColor: c.line }]}>
        <Button kind="plain" title="‹ Back" onPress={onBack} />
        <Text style={s.name} numberOfLines={1}>{who?.name ?? ''}</Text>
        <Button kind="plain" title={more ? 'Close' : 'More'} onPress={() => setMore(!more)} />
      </View>
      {more && who && <View style={{ padding: 16 }}><Safety userId={who.user_id} name={who.name} onGone={onBack} /></View>}
      <FlatList ref={list} inverted data={all} keyExtractor={(m) => String(m.id)} contentContainerStyle={{ padding: 16, gap: 8 }}
        renderItem={({ item }) => {
          const mine = item.sender === me;
          return (
            <View style={{ alignSelf: mine ? 'flex-end' : 'flex-start', maxWidth: '80%', backgroundColor: mine ? c.accent : c.card, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 10 }}>
              <Text style={[s.body, mine && { color: '#fff' }]}>{item.body}</Text>
            </View>
          );
        }} />
      {!!(error || history.error) && <View style={{ paddingHorizontal: 16 }}><Note bad>{error || 'This chat has ended.'}</Note></View>}
      <View style={[s.row, { padding: 12 }]}>
        <TextInput accessibilityLabel="Message" value={text} onChangeText={setText} placeholder="Message" placeholderTextColor="#7C8E87" maxLength={2000} style={[s.input, { flex: 1 }]} onSubmitEditing={send} submitBehavior="submit" />
        <Button title="Send" onPress={send} disabled={!text.trim()} />
      </View>
    </KeyboardAvoidingView>
  );
}

export function You({ onSignedOut }: { onSignedOut: () => void }) {
  const me = useLoad<Me>('/me', 0);
  const [name, setName] = useState(''), [bio, setBio] = useState(''), [likes, setLikes] = useState(''), [note, setNote] = useState(''), [error, setError] = useState(''), [sure, setSure] = useState(false);
  useEffect(() => {
    if (me.data) { setName(me.data.name); setBio(me.data.bio); setLikes(me.data.interests.join(', ')); }
  }, [me.data]);
  const save = () => api('PUT', '/me', { name, bio, interests: split(likes) }).then(() => { setNote('Saved'); setError(''); }, (e) => { setNote(''); setError(e.message); });
  return (
    <ScrollView contentContainerStyle={s.page} keyboardShouldPersistTaps="handled">
      <Text style={s.title}>You</Text>
      <Field label="First name" value={name} onChangeText={setName} maxLength={40} />
      <Field label="Your interests, separated by commas" value={likes} onChangeText={setLikes} autoCapitalize="none" multiline />
      <Field label="About you" value={bio} onChangeText={setBio} maxLength={200} multiline />
      <Button title="Save" onPress={save} disabled={!name.trim() || !split(likes).length} />
      {!!note && <Note>{note}</Note>}
      {!!(error || me.error) && <Note bad>{error || me.error}</Note>}
      {sure ? (
        <View style={s.card}>
          <Text style={s.body}>This deletes your profile, waves and chats for good.</Text>
          <Button kind="bad" title="Delete everything" onPress={() => api('DELETE', '/me').then(onSignedOut, (e) => setError(e.message))} />
          <Button kind="plain" title="Keep my account" onPress={() => setSure(false)} />
        </View>
      ) : (
        <Button kind="plain" title="Delete my account" onPress={() => setSure(true)} />
      )}
    </ScrollView>
  );
}
