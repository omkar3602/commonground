import { Stack } from 'expo-router';
import { Platform } from 'react-native';
import { c } from './theme';

/** Each tab has its own navigation bar with a large title that shrinks as you scroll. */
// On the web the tabs float at the top and already name the page, so the bar is left out there.
const web = Platform.OS === 'web';

export default function TabStack({ title }: { title: string }) {
  return (
    <Stack screenOptions={{ headerLargeTitleEnabled: true, headerTransparent: Platform.OS === 'ios', headerLargeTitleShadowVisible: false, headerTintColor: c.accent as string, headerTitleStyle: { color: c.text as string }, headerLargeTitleStyle: { color: c.text as string }, contentStyle: { backgroundColor: c.page, paddingTop: web ? 72 : 0 }, headerShown: !web }}>
      <Stack.Screen name="index" options={{ title }} />
    </Stack>
  );
}
