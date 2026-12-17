import { useMemo, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { CATALOG, clean, nice } from './catalog';
import { c } from './theme';
import { buzz, Chip, Icon, s, say } from './ui';

export const MOST = 20;

/** Pick from ready-made interests, or add your own. `value` holds cleaned (lower case) names. */
export function InterestPicker({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const [text, setText] = useState(''), [openGroup, setOpenGroup] = useState<string | null>(CATALOG[0].title);
  const q = clean(text);
  const toggle = (name: string) => {
    if (value.includes(name)) return onChange(value.filter((x) => x !== name));
    if (value.length >= MOST) return say(`${MOST} is the most you can pick`, 'Remove one to add another.');
    onChange([...value, name]);
  };
  const found = useMemo(() => (q ? CATALOG.flatMap((g) => g.items).filter((i) => i.toLowerCase().includes(q)) : []), [q]);
  const canAdd = q.length >= 2 && q.length <= 40 && !value.includes(q);
  const add = () => {
    if (!canAdd) return;
    toggle(q);
    setText('');
  };
  return (
    <View style={{ gap: 20 }}>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <View style={[s.row, { flex: 1, backgroundColor: c.fill, borderRadius: 12, paddingHorizontal: 12, gap: 8 }]}>
          <Icon name="magnifyingglass" size={17} color={c.soft} />
          <TextInput accessibilityLabel="Search or add your own" placeholder="Search or add your own" placeholderTextColor={c.soft} value={text} onChangeText={setText}
            onSubmitEditing={add} submitBehavior="submit" returnKeyType="done" autoCapitalize="none" maxLength={40} clearButtonMode="while-editing" style={[s.body, { flex: 1, padding: 0 }]} />
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={`Add ${text || 'your own interest'}`} disabled={!canAdd} onPress={() => { buzz.press(); add(); }}
          style={({ pressed }) => [s.row, { backgroundColor: c.accent, borderRadius: 12, gap: 5, opacity: !canAdd ? 0.35 : pressed ? 0.7 : 1 }]}>
          <Icon name="plus" size={15} color={c.onAccent} />
          <Text style={[s.buttonText, { color: c.onAccent }]}>Add</Text>
        </Pressable>
      </View>

      {q ? (
        found.length ? <View style={s.chips}>{found.map((i) => <Chip key={i} text={i} on={value.includes(i.toLowerCase())} onPress={() => toggle(i.toLowerCase())} />)}</View>
          : <Text style={s.small}>Not in the list. Tap Add to use “{nice(q)}”.</Text>
      ) : (
        <>
          <View style={{ gap: 10 }}>
            <Text style={s.small}>{value.length ? `${value.length} of ${MOST} picked. Tap one to remove it.` : 'Pick a few. Specific ones start better conversations.'}</Text>
            {!!value.length && <View style={s.chips}>{value.map((v) => <Chip key={v} text={`${nice(v)}  ×`} on onPress={() => toggle(v)} />)}</View>}
          </View>
          <View style={s.section}>
            {CATALOG.map((g, n) => {
              const isOpen = openGroup === g.title, picked = g.items.filter((i) => value.includes(i.toLowerCase())).length;
              return (
                <View key={g.title}>
                  {n > 0 && <View style={s.line} />}
                  <Pressable accessibilityRole="button" accessibilityState={{ expanded: isOpen }} onPress={() => { buzz.tap(); setOpenGroup(isOpen ? null : g.title); }} style={({ pressed }) => [s.row, pressed && { backgroundColor: c.fill }]}>
                    <Text style={{ fontSize: 20 }}>{g.icon}</Text>
                    <Text style={[s.body, { flex: 1 }]}>{g.title}</Text>
                    {!!picked && <Text style={[s.small, { color: c.accent, fontWeight: '600' }]}>{picked}</Text>}
                    <Icon name={isOpen ? 'chevron.up' : 'chevron.down'} size={13} color={c.faint} />
                  </Pressable>
                  {isOpen && <View style={[s.chips, { paddingHorizontal: 16, paddingBottom: 16, paddingTop: 4 }]}>{g.items.map((i) => <Chip key={i} text={i} on={value.includes(i.toLowerCase())} onPress={() => toggle(i.toLowerCase())} />)}</View>}
                </View>
              );
            })}
          </View>
        </>
      )}
    </View>
  );
}
