import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { api, connect, loadToken, Me, Msg, saveToken } from './src/api';
import { Chat, Chats, Events, Nearby, SignUp, You } from './src/screens';
import { Button, c, Note, s } from './src/ui';

const TABS = ['Nearby', 'Events', 'Chats', 'You'] as const;

export default function App() {
  const [me, setMe] = useState<string | null>(null), [state, setState] = useState<'loading' | 'out' | 'in' | 'offline'>('loading');
  const [tab, setTab] = useState<(typeof TABS)[number]>('Nearby'), [chat, setChat] = useState<string | null>(null);
  const [tick, setTick] = useState(0), [incoming, setIncoming] = useState<Msg | null>(null), [news, setNews] = useState(false);

  const signedOut = useCallback(async () => {
    await saveToken(null);
    setChat(null);
    setTab('Nearby');
    setState('out');
  }, []);
  const start = useCallback(async () => {
    if (!(await loadToken())) return setState('out');
    try {
      setMe((await api<Me>('GET', '/me')).id);
      setState('in');
    } catch (e: any) {
      if (e.status === 401) signedOut();
      else setState('offline');
    }
  }, [signedOut]);
  useEffect(() => { start(); }, [start]);
  useEffect(() => {
    if (state !== 'in') return;
    return connect((p) => {
      if (p.type === 'message') setIncoming(p);
      if (p.type !== 'ready') setNews(true);
      setTick((t) => t + 1);
    }, signedOut);
  }, [state, signedOut]);

  return (
    <SafeAreaProvider>
      <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
        <StatusBar style="dark" />
        {state === 'out' && <SignUp onDone={start} />}
        {state === 'offline' && <View style={s.page}><Note bad>Can’t reach CommonGround. Check your connection.</Note><Button title="Try again" onPress={start} /></View>}
        {state === 'in' && me && (chat ? (
          <Chat key={chat} matchId={chat} me={me} tick={tick} incoming={incoming} onBack={() => { setChat(null); setNews(false); setTab('Chats'); }} />
        ) : (
          <>
            <View style={{ flex: 1 }}>
              {tab === 'Nearby' && <Nearby tick={tick} openChat={setChat} />}
              {tab === 'Events' && <Events tick={tick} openChat={setChat} />}
              {tab === 'Chats' && <Chats tick={tick} openChat={setChat} />}
              {tab === 'You' && <You onSignedOut={signedOut} />}
            </View>
            <View style={{ flexDirection: 'row', borderTopWidth: 1, borderColor: c.line, backgroundColor: c.card }}>
              {TABS.map((t) => (
                <Pressable key={t} accessibilityRole="tab" accessibilityState={{ selected: t === tab }} onPress={() => { setTab(t); if (t === 'Chats') setNews(false); }}
                  style={{ flex: 1, minHeight: 52, alignItems: 'center', justifyContent: 'center' }}>
                  <Text style={{ fontSize: 15, fontWeight: t === tab ? '700' : '500', color: t === tab ? c.accent : c.soft }}>{t}{t === 'Chats' && news && tab !== 'Chats' ? ' •' : ''}</Text>
                </Pressable>
              ))}
            </View>
          </>
        ))}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
