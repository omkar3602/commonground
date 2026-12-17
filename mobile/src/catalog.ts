import data from './catalog.json';

// Ready-made interests, specific on purpose: "bouldering" starts a better conversation than "sports".
// catalog.json is a copy of server/app/catalog.json, which also says which ones count as related.
export const CATALOG: { title: string; icon: string; items: string[] }[] = data.groups;

const NICE = new Map(CATALOG.flatMap((g) => g.items.map((i) => [i.toLowerCase(), i] as const)));
/** The server stores interests in lower case; show them the way people write them. */
export const nice = (name: string) => NICE.get(name) ?? name.charAt(0).toUpperCase() + name.slice(1);
export const clean = (name: string) => name.toLowerCase().split(/\s+/).filter(Boolean).join(' ');
