import type { SFSymbol } from 'expo-symbols';
import type { Links } from './api';

export const LINKS: { key: keyof Links; label: string; hint: string; icon: SFSymbol; url: (v: string) => string }[] = [
  { key: 'instagram', label: 'Instagram', hint: 'username', icon: 'camera', url: (v) => `https://www.instagram.com/${v}` },
  { key: 'linkedin', label: 'LinkedIn', hint: 'name in your profile address', icon: 'briefcase', url: (v) => `https://www.linkedin.com/in/${v}` },
  { key: 'x', label: 'X', hint: 'username', icon: 'at', url: (v) => `https://x.com/${v}` },
  { key: 'github', label: 'GitHub', hint: 'username', icon: 'chevron.left.forwardslash.chevron.right', url: (v) => `https://github.com/${v}` },
  { key: 'tiktok', label: 'TikTok', hint: 'username', icon: 'music.note', url: (v) => `https://www.tiktok.com/@${v}` },
  { key: 'youtube', label: 'YouTube', hint: 'handle', icon: 'play.rectangle', url: (v) => `https://www.youtube.com/@${v}` },
  { key: 'website', label: 'Website', hint: 'example.com', icon: 'globe', url: (v) => v },
];
