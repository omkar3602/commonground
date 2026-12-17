import { NativeTabs } from 'expo-router/native-tabs';
import { useSession } from '../../session';
import { c } from '../../theme';

export default function Tabs() {
  const { news } = useSession();
  const T = NativeTabs.Trigger;
  return (
    <NativeTabs tintColor={c.accent}>
      <T name="(nearby)"><T.Icon sf={{ default: 'location', selected: 'location.fill' }} md="near_me" /><T.Label>Nearby</T.Label></T>
      <T name="events"><T.Icon sf={{ default: 'ticket', selected: 'ticket.fill' }} md="confirmation_number" /><T.Label>Events</T.Label></T>
      <T name="chats"><T.Icon sf={{ default: 'bubble.left.and.bubble.right', selected: 'bubble.left.and.bubble.right.fill' }} md="chat" /><T.Label>Chats</T.Label>{news > 0 && <T.Badge>{String(news)}</T.Badge>}</T>
      <T name="you"><T.Icon sf={{ default: 'person.crop.circle', selected: 'person.crop.circle.fill' }} md="account_circle" /><T.Label>You</T.Label></T>
    </NativeTabs>
  );
}
