import React, { useEffect, useState } from 'react';
import { backend } from '../../src/lib/backend';
import { haptic } from '../../src/lib/haptics';
import { Banner, Body, Button, Card, Field, Label, Screen } from '../../src/components/ui';
import { DEMO_MODE } from '../../src/lib/backend';

export default function AdminSettings() {
  const [emails, setEmails] = useState('');
  const [company, setCompany] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: 'success' | 'danger'; text: string } | null>(null);

  useEffect(() => {
    backend.from('app_settings').select('*').eq('id', 1).single().then(({ data, error }) => {
      if (error) return setMsg({ tone: 'danger', text: error.message });
      setEmails((data.accounting_emails ?? []).join('\n'));
      setCompany(data.company_name ?? '');
    });
  }, []);

  const save = async () => {
    const list = emails.split(/[\s,;]+/).map((e) => e.trim().toLowerCase()).filter(Boolean);
    const bad = list.filter((e) => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e));
    if (bad.length) return setMsg({ tone: 'danger', text: `Not valid: ${bad.join(', ')}` });
    if (!list.length) return setMsg({ tone: 'danger', text: 'Add at least one accounting email.' });
    setBusy(true);
    const { error } = await backend.from('app_settings').update({ accounting_emails: list, company_name: company.trim() || 'Company', updated_at: new Date().toISOString() }).eq('id', 1);
    setBusy(false);
    if (error) { haptic.error(); return setMsg({ tone: 'danger', text: error.message }); }
    haptic.success();
    setEmails(list.join('\n'));
    setMsg({ tone: 'success', text: 'Saved. New receipts will go to these addresses.' });
  };

  return (
    <Screen edges={[]}>
      {DEMO_MODE ? <Banner tone="info" icon="flask-outline">Demo: emails are never sent to these addresses. Clear the list and submit a receipt to see how a failed delivery looks.</Banner> : null}
      {msg ? <Banner tone={msg.tone} icon={msg.tone === 'success' ? 'check-circle' : 'alert-circle'}>{msg.text}</Banner> : null}
      <Card>
        <Label>Where receipts are emailed</Label>
        <Field label="Accounting emails (one per line)" value={emails} onChangeText={setEmails} keyboardType="email-address" autoCapitalize="none" multiline placeholder="ap@yourcompany.com" />
        <Field label="Company name (report header)" value={company} onChangeText={setCompany} autoCapitalize="words" />
        <Button title="Save" icon="content-save" onPress={save} loading={busy} />
      </Card>
      <Body dim style={{ fontSize: 13 }}>Every submitted receipt is emailed to all addresses above with the formatted report and original photo attached. Failed deliveries show as "Failed" for the employee and here in Admin.</Body>
    </Screen>
  );
}
