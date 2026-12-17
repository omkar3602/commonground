import { router, Stack } from 'expo-router';
import { Pressable, Text } from 'react-native';
import { c } from './theme';
import { s } from './ui';

/** Cancel and Save in the navigation bar of an editing sheet. */
export function HeaderSave({ onSave, disabled }: { onSave: () => void; disabled: boolean }) {
  const item = (title: string, onPress: () => void, bold?: boolean, off?: boolean) => (
    <Pressable accessibilityRole="button" hitSlop={10} disabled={off} onPress={onPress} style={{ opacity: off ? 0.4 : 1, paddingHorizontal: 8 }}><Text style={[s.body, { color: c.accent }, bold && { fontWeight: '600' }]}>{title}</Text></Pressable>
  );
  return <Stack.Screen options={{ headerLeft: () => item('Cancel', router.back), headerRight: () => item('Save', onSave, true, disabled) }} />;
}
