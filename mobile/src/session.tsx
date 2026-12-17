import { createContext, ReactNode, useCallback, useContext, useEffect, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { api, connect, loadToken, Me, Msg, Person, saveToken } from './api';
import { registerForPush } from './notifications';
import { buzz } from './ui';

type Session = { state: 'loading' | 'out' | 'in' | 'offline'; me: Me | null; tick: number; incoming: Msg | null; news: number; start: () => Promise<void>; refreshMe: () => Promise<void>; signedOut: () => Promise<void>; seen: () => void };
const Ctx = createContext<Session>(null as any);
export const useSession = () => useContext(Ctx);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<Session['state']>('loading'), [me, setMe] = useState<Me | null>(null);
  const [tick, setTick] = useState(0), [incoming, setIncoming] = useState<Msg | null>(null), [news, setNews] = useState(0);
  const signedOut = useCallback(async () => { await saveToken(null); setMe(null); setNews(0); setState('out'); }, []);
  const refreshMe = useCallback(async () => setMe(await api<Me>('GET', '/me')), []);
  const seen = useCallback(() => setNews(0), []);
  const start = useCallback(async () => {
    if (!(await loadToken())) return setState('out');
    try { await refreshMe(); setState('in'); } catch (e: any) { if (e.status === 401) await signedOut(); else setState('offline'); }
  }, [refreshMe, signedOut]);
  useEffect(() => { start(); }, [start]);
  useEffect(() => { if (state === 'in') registerForPush(); }, [state]);
  useEffect(() => {
    if (state !== 'in') return;
    return connect((p) => {
      if (p.type === 'message') setIncoming(p);
      if (p.type === 'wave' || p.type === 'match') { buzz.done(); setNews((n) => n + 1); }
      setTick((t) => t + 1);
    }, signedOut);
  }, [state, signedOut]);
  return <Ctx value={{ state, me, tick, incoming, news, start, refreshMe, signedOut, seen }}>{children}</Ctx>;
}

/** Loads when the screen comes into view, when a live update arrives, and on pull to refresh. */
export function useLoad<T>(path: string | null) {
  const { tick } = useSession();
  const [data, setData] = useState<T | null>(null), [error, setError] = useState(''), [pulling, setPulling] = useState(false);
  const load = useCallback(async () => {
    if (!path) return;
    try { setData(await api<T>('GET', path)); setError(''); } catch (e: any) { setError(e.message); }
  }, [path]);
  useFocusEffect(useCallback(() => { load(); }, [load, tick]));
  const pull = useCallback(async (first?: () => Promise<unknown>) => { setPulling(true); try { await first?.(); } catch {} await load(); setPulling(false); }, [load]);
  return { data, error, load, pulling, pull };
}

/** The person whose sheet is open. Passed in memory, so profiles never end up in a link. */
export const open: { person: (Person & { waveBack?: boolean }) | null } = { person: null };
/** People waved at since the app started, so the button stays "Waved". */
export const waved = new Set<string>();
