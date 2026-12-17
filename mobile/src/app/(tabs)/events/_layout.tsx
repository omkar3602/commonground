import { Stack } from 'expo-router';
import { Platform } from 'react-native';
import { c } from '../../../theme';

export default function Layout() {
  return (
    <Stack screenOptions={{ headerLargeTitleEnabled: true, headerTransparent: Platform.OS === 'ios', headerLargeTitleShadowVisible: false, headerTintColor: c.accent as string, headerTitleStyle: { color: c.text as string }, headerLargeTitleStyle: { color: c.text as string }, contentStyle: { backgroundColor: c.page } }}>
      <Stack.Screen name="index" options={{ title: 'Events' }} />
      <Stack.Screen name="[id]" options={{ title: '' }} />
    </Stack>
  );
}
