import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View } from 'react-native';
import { SessionProvider, useSession } from '../session';
import { c } from '../theme';
import { Button, Empty } from '../ui';

function Screens() {
  const { state, start } = useSession();
  if (state === 'loading') return <View style={{ flex: 1, backgroundColor: c.page }} />;
  if (state === 'offline')
    return <View style={{ flex: 1, backgroundColor: c.page, justifyContent: 'center' }}><Empty icon="wifi.slash" title="Can’t reach CommonGround" text="Check your connection and try again."><Button title="Try again" onPress={start} /></Empty></View>;
  const sheet = { presentation: 'formSheet', sheetGrabberVisible: true, headerShown: false, contentStyle: { backgroundColor: c.page } } as const;
  return (
    <Stack screenOptions={{ headerTintColor: c.accent as string, headerTitleStyle: { color: c.text as string }, contentStyle: { backgroundColor: c.page } }}>
      <Stack.Protected guard={state === 'out'}>
        <Stack.Screen name="welcome" options={{ headerShown: false }} />
      </Stack.Protected>
      <Stack.Protected guard={state === 'in'}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false, title: 'Back' }} />
        <Stack.Screen name="chat/[id]" options={{ title: '', headerBackButtonDisplayMode: 'minimal' }} />
        <Stack.Screen name="person" options={{ ...sheet, sheetAllowedDetents: [0.6, 1] }} />
        <Stack.Screen name="interests" options={{ presentation: 'modal', title: 'Interests' }} />
        <Stack.Screen name="edit" options={{ presentation: 'modal', title: 'Edit profile' }} />
        <Stack.Screen name="new-event" options={{ presentation: 'modal', title: 'New event' }} />
      </Stack.Protected>
    </Stack>
  );
}

export default function Layout() {
  return <SessionProvider><StatusBar style="auto" /><Screens /></SessionProvider>;
}
