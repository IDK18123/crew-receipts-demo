import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { backend } from '../src/lib/backend';
import { useTheme } from '../src/lib/theme';
import { haptic } from '../src/lib/haptics';
import { Banner, Body, Button, Field, Screen } from '../src/components/ui';
import { DEMO_MODE } from '../src/lib/backend';
import { SimulatedTag } from '../src/components/DemoBanner';
import { TypeOn } from '../src/components/TypeOn';

/** Passwordless sign-in: the employee enters their email and types the 6-digit code they receive. */
export default function SignIn() {
  const { theme } = useTheme();
  const [email, setEmail] = useState(DEMO_MODE ? 'demo@example.com' : '');
  const [code, setCode] = useState('');
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sendCode = async () => {
    const e = email.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(e)) return setError('Enter a valid email address.');
    setBusy(true);
    setError(null);
    const { error: err } = await backend.auth.signInWithOtp({ email: e, options: { shouldCreateUser: true } });
    setBusy(false);
    if (err) {
      haptic.error();
      return setError(err.message);
    }
    haptic.success();
    setStep('code');
  };

  const verify = async () => {
    setBusy(true);
    setError(null);
    const { error: err } = await backend.auth.verifyOtp({ email: email.trim().toLowerCase(), token: code.trim(), type: 'email' });
    setBusy(false);
    if (err) {
      haptic.error();
      setError(err.message.includes('expired') ? 'That code expired. Send a new one.' : 'That code is not right. Check it and try again.');
    } else {
      haptic.success();
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen edges={['top', 'bottom']}>
        <View style={{ alignItems: 'center', marginTop: 40, marginBottom: 20, gap: 14 }}>
          <View style={{ width: 96, height: 96, borderRadius: 24, backgroundColor: theme.accent, alignItems: 'center', justifyContent: 'center' }}>
            <MaterialCommunityIcons name="receipt-text-check" size={56} color={theme.onAccent} />
          </View>
          <Text style={{ color: theme.text, fontSize: 32, fontWeight: '900', letterSpacing: -0.5 }}>CrewReceipts</Text>
          <TypeOn text="Snap it. Send it. Done." delay={350} style={{ color: theme.textDim, fontSize: 18, fontWeight: '700' }} />
        </View>

        {DEMO_MODE ? (
          <Banner tone="info" icon="flask-outline">
            {step === 'email'
              ? 'Demo: no email is sent. Type any email address (or leave the sample one).'
              : 'Demo: no code was sent. Type any 6 digits, for example 123456.'}
          </Banner>
        ) : null}
        {error ? <Banner tone="danger" icon="alert-circle">{error}</Banner> : null}

        {step === 'email' ? (
          <>
            <Field label="Work email" value={email} onChangeText={setEmail} placeholder="you@company.com" keyboardType="email-address" autoCapitalize="none" autoFocus />
            <Button title="Send sign-in code" icon="email-fast" onPress={sendCode} loading={busy} />
          </>
        ) : (
          <>
            <Body dim>We sent a 6-digit code to {email.trim()}.</Body>
            <SimulatedTag>Simulated: nothing was actually sent.</SimulatedTag>
            <Field label="Code" value={code} onChangeText={(t) => setCode(t.replace(/\D/g, '').slice(0, 8))} placeholder="123456" keyboardType="number-pad" autoFocus />
            <Button title="Sign in" icon="login" onPress={verify} loading={busy} disabled={code.length < 6} />
            <Button title="Use a different email" variant="ghost" onPress={() => { setStep('email'); setCode(''); }} />
            <Button title="Resend code" variant="ghost" size="md" onPress={sendCode} disabled={busy} />
          </>
        )}
      </Screen>
    </KeyboardAvoidingView>
  );
}
