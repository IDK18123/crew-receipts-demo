import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Pressable, Text, View } from 'react-native';
import { useRouter } from '../../src/nav';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../../src/lib/theme';
import { haptic } from '../../src/lib/haptics';
import { useSession } from '../../src/state/session';
import { useQueue } from '../../src/state/queue';
import { Banner, Body, Card, Label, Row, Screen } from '../../src/components/ui';

export default function Home() {
  const { theme } = useTheme();
  const router = useRouter();
  const { profile } = useSession();
  const { items, online } = useQueue();

  const pulse = useRef(new Animated.Value(0)).current;
  const press = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.timing(pulse, { toValue: 1, duration: 2200, easing: Easing.out(Easing.quad), useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  const pending = items.filter((i) => i.state === 'queued' || i.state === 'sending').length;
  const needsAction = items.filter((i) => i.state === 'failed' || i.state === 'duplicate' || i.state === 'needs_review').length;
  const firstName = profile?.full_name.split(' ')[0] ?? '';

  return (
    <Screen>
      <Row style={{ justifyContent: 'space-between' }}>
        <View>
          <Text style={{ color: theme.textDim, fontSize: 16 }}>Hi{firstName ? `, ${firstName}` : ''}</Text>
          <Text style={{ color: theme.text, fontSize: 26, fontWeight: '900' }}>Ready to scan</Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 14, backgroundColor: (online ? theme.success : theme.warning) + '22' }}>
          <MaterialCommunityIcons name={online ? 'wifi' : 'wifi-off'} size={16} color={online ? theme.success : theme.warning} />
          <Text style={{ color: online ? theme.success : theme.warning, fontWeight: '800' }}>{online ? 'Online' : 'Offline'}</Text>
        </View>
      </Row>

      {!online ? <Banner tone="warning" icon="cloud-off-outline">No signal. You can still scan — receipts send automatically when you're back online.</Banner> : null}
      {needsAction > 0 ? (
        <Banner tone="danger" icon="alert-circle" action={{ label: 'View', onPress: () => router.push('/history') }}>
          {`${needsAction} receipt${needsAction > 1 ? 's need' : ' needs'} your attention.`}
        </Banner>
      ) : null}
      {pending > 0 ? <Banner tone="info" icon="progress-upload">{`${pending} receipt${pending > 1 ? 's' : ''} waiting to send.`}</Banner> : null}

      <View style={{ alignItems: 'center', justifyContent: 'center', marginVertical: 24, height: 300 }}>
        <Animated.View
          pointerEvents="none"
          style={{
            position: 'absolute', width: 260, height: 260, borderRadius: 130, borderWidth: 3, borderColor: theme.accent,
            opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.6, 0] }),
            transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.25] }) }],
          }}
        />
        <Animated.View style={{ transform: [{ scale: press }] }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Scan receipt"
            onPressIn={() => Animated.spring(press, { toValue: 0.94, useNativeDriver: true, speed: 50 }).start()}
            onPressOut={() => Animated.spring(press, { toValue: 1, useNativeDriver: true, speed: 30, bounciness: 8 }).start()}
            onPress={() => { haptic.heavy(); router.push({ pathname: '/capture', params: { mode: 'receipt' } }); }}
            style={{
              width: 260, height: 260, borderRadius: 130, backgroundColor: theme.accent, alignItems: 'center', justifyContent: 'center', gap: 10,
              shadowColor: theme.accent, shadowOpacity: 0.5, shadowRadius: 24, shadowOffset: { width: 0, height: 8 }, elevation: 12,
            }}
          >
            <MaterialCommunityIcons name="camera-iris" size={88} color={theme.onAccent} />
            <Text style={{ color: theme.onAccent, fontSize: 28, fontWeight: '900', letterSpacing: 0.5 }}>SCAN RECEIPT</Text>
          </Pressable>
        </Animated.View>
      </View>

      <Card onPress={() => router.push('/profile')}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Label>Sending as</Label>
          <Text style={{ color: theme.accent, fontWeight: '800' }}>Change</Text>
        </Row>
        <Body style={{ fontWeight: '800', fontSize: 18 }}>{profile?.full_name || '—'}  ·  ID {profile?.employee_id || '—'}</Body>
        <Row>
          <MaterialCommunityIcons name="briefcase" size={18} color={theme.textDim} />
          <Body dim>Job {profile?.job_number || '—'}</Body>
          <MaterialCommunityIcons name="truck" size={18} color={theme.textDim} style={{ marginLeft: 12 }} />
          <Body dim>{profile?.vehicle_number || 'No vehicle'}</Body>
        </Row>
      </Card>
    </Screen>
  );
}
