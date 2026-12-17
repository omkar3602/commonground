import { Stack } from 'expo-router';
import { Platform } from 'react-native';
import { c } from './theme';

/** Each tab has its own navigation bar with a large title that shrinks as you scroll. */
export default function TabStack({ title }: { title: string }) {
  return (
    <Stack screenOptions={{ headerLargeTitleEnabled: true, headerTransparent: Platform.OS === 'ios', headerLargeTitleShadowVisible: false, headerTintColor: c.accent as string, headerTitleStyle: { color: c.text as string }, headerLargeTitleStyle: { color: c.text as string }, contentStyle: { backgroundColor: c.page } }}>
      <Stack.Screen name="index" options={{ title }} />
    </Stack>
  );
}
