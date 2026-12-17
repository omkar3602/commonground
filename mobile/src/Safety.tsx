import { useState } from 'react';
import { api } from './api';
import { confirm, Row, say, Section, useBusy } from './ui';

const REASONS = ['Fake profile', 'Rude or threatening', 'Inappropriate photo', 'Spam or selling something', 'Under 18'];

export function Safety({ userId, name, onGone }: { userId: string; name: string; onGone: () => void }) {
  const [reporting, setReporting] = useState(false);
  const [, run] = useBusy();
  const block = () => confirm(`Block ${name}?`, 'Your chat is removed and you won’t see each other again. They aren’t told.', 'Block', () => run(async () => { await api('POST', `/people/${userId}/block`); onGone(); }));
  const report = (reason: string) => run(async () => { await api('POST', `/people/${userId}/report`, { reason }); say('Report sent', `${name} is blocked too.`); onGone(); });
  return reporting ? (
    <Section title={`Report ${name}`} note="Reporting also blocks them. They aren’t told.">
      {REASONS.map((r) => <Row key={r} title={r} chevron={false} onPress={() => report(r)} />)}
      <Row key="cancel" title="Cancel" danger chevron={false} onPress={() => setReporting(false)} />
    </Section>
  ) : (
    <Section>
      <Row title={`Block ${name}`} danger chevron={false} onPress={block} />
      <Row title={`Report ${name}`} danger chevron={false} onPress={() => setReporting(true)} />
    </Section>
  );
}
