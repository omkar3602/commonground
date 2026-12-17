import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

export const BASE = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8100';

export type Shared = { yours: string; theirs: string };
export type Links = Partial<Record<'instagram' | 'linkedin' | 'x' | 'github' | 'tiktok' | 'youtube' | 'website', string>>;
export type Person = { user_id: string; name: string; bio: string; photo_id: string | null; score: number; shared: Shared[]; distance_m?: number };
export type Me = { id: string; name: string; bio: string; links: Links; photo_id: string | null; interests: string[]; visible_until: string | null };
export type Ev = { id: string; code: string; name: string; ends_at: string };
export type Match = { id: string; user_id: string; name: string; bio: string; links: Links; photo_id: string | null; last_message: string | null };
export type Msg = { id: number; sender: string; body: string; created_at: string; match_id?: string };
export const photoUrl = (id: string) => `${BASE}/photos/${id}`;
export type Push = { type: 'ready' | 'wave' } | { type: 'match'; match_id: string } | ({ type: 'message'; match_id: string } & Msg);

let token: string | null = null;
const KEY = 'cg_token';
// The browser version is only for development; phones use the keychain.
const web = Platform.OS === 'web';

export async function loadToken() {
  token = web ? localStorage.getItem(KEY) : await SecureStore.getItemAsync(KEY);
  return token;
}
export async function saveToken(t: string | null) {
  token = t;
  if (web) t ? localStorage.setItem(KEY, t) : localStorage.removeItem(KEY);
  else if (t) await SecureStore.setItemAsync(KEY, t);
  else await SecureStore.deleteItemAsync(KEY);
}

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function api<T = void>(method: string, path: string, body?: unknown): Promise<T> {
  let r: Response;
  try {
    r = await fetch(BASE + path, {
      method,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, "Can't reach CommonGround. Check your connection.");
  }
  if (r.status === 204) return undefined as T;
  const data = await r.json().catch(() => null);
  if (!r.ok) throw new ApiError(r.status, typeof data?.detail === 'string' ? data.detail : 'Something in there isn’t valid. Check it and try again.');
  return data;
}

/** Live updates. Reconnects by itself; `onPush({type: 'ready'})` fires on every connect, so screens can catch up. */
export function connect(onPush: (p: Push) => void, onSignedOut: () => void) {
  let ws: WebSocket, stopped = false, wait = 1000, timer: ReturnType<typeof setTimeout>;
  const open = () => {
    ws = new WebSocket(BASE.replace(/^http/, 'ws') + '/ws');
    ws.onopen = () => ws.send(JSON.stringify({ token }));
    ws.onmessage = (e) => {
      wait = 1000;
      onPush(JSON.parse(e.data));
    };
    ws.onclose = (e) => {
      if (stopped) return;
      if (e.code === 4401) return onSignedOut();
      timer = setTimeout(open, wait);
      wait = Math.min(wait * 2, 30000);
    };
  };
  open();
  return () => {
    stopped = true;
    clearTimeout(timer);
    ws.close();
  };
}
