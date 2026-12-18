import React, { useRef, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, Text, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import * as Crypto from 'expo-crypto';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../src/lib/theme';
import { haptic } from '../src/lib/haptics';
import { processPhoto, sampleImage, type ProcessedImage } from '../src/lib/image';
import { draftStore, newDraft } from '../src/state/draft';
import { startOdometerProcessing, startReceiptProcessing } from '../src/state/draftActions';
import { useSession } from '../src/state/session';
import { useQueue } from '../src/state/queue';
import { Button, Body } from '../src/components/ui';
const demo = true; // demo build: show the sample-receipt option

export default function Capture() {
  const { theme } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { mode } = useLocalSearchParams<{ mode?: string }>();
  const isOdometer = mode === 'odometer';
  const { session } = useSession();
  const { online } = useQueue();
  const [permission, requestPermission] = useCameraPermissions();
  const camRef = useRef<CameraView>(null);
  const [torch, setTorch] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handlePhoto = async (uri: string, width?: number, ready?: ProcessedImage) => {
    const userId = session?.user.id;
    if (!userId) return;
    if (isOdometer) {
      const d = draftStore.get();
      if (!d) return router.back();
      const img = ready ?? await processPhoto(uri, width, `${d.clientId}-odometer`);
      draftStore.patch({ odometerImageUri: img.uri, odometerImagePath: null }, d.clientId);
      startOdometerProcessing(d.clientId, img.base64, online);
      haptic.success();
      router.back();
      return;
    }
    const clientId = Crypto.randomUUID();
    const img = ready ?? await processPhoto(uri, width, clientId);
    const draft = newDraft(clientId, img.uri, img.base64, img.sha256);
    draftStore.set(draft);
    startReceiptProcessing(draft, userId, online);
    haptic.success();
    router.replace('/review');
  };

  const shoot = async () => {
    if (!camRef.current || busy) return;
    setBusy(true);
    setError(null);
    haptic.heavy();
    try {
      const pic = await camRef.current.takePictureAsync({ quality: 0.85, exif: false });
      if (!pic?.uri) throw new Error('No photo');
      await handlePhoto(pic.uri, pic.width);
    } catch (e) {
      haptic.error();
      setError('Could not take the photo. Try again.');
      setBusy(false);
    }
  };

  const pick = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.9 });
    if (res.canceled || !res.assets?.[0]) return;
    setBusy(true);
    try {
      await handlePhoto(res.assets[0].uri, res.assets[0].width);
    } catch {
      setError('Could not open that photo.');
      setBusy(false);
    }
  };

  /** DEMO MODE: run the flow with a bundled sample receipt image. */
  const loadSample = async () => {
    if (!demo || busy) return;
    setBusy(true);
    setError(null);
    try {
      const s = await sampleImage();
      await handlePhoto(s.uri, undefined, s);
    } catch {
      setError('Could not load the sample receipt.');
      setBusy(false);
    }
  };

  if (!permission) return <View style={{ flex: 1, backgroundColor: '#000' }} />;

  if (!permission.granted) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.bg, justifyContent: 'center', padding: 28, gap: 16 }}>
        <MaterialCommunityIcons name="camera-off" size={64} color={theme.accent} style={{ alignSelf: 'center' }} />
        <Text style={{ color: theme.text, fontSize: 22, fontWeight: '800', textAlign: 'center' }}>Camera access needed</Text>
        <Body dim style={{ textAlign: 'center' }}>Allow the camera to photograph receipts.</Body>
        <Button title={permission.canAskAgain ? 'Allow camera' : 'Open settings to allow'} icon="camera" onPress={() => { if (permission.canAskAgain) requestPermission(); else Linking.openSettings(); }} />
        <Button title="Choose a photo instead" variant="ghost" icon="image" onPress={pick} />
        {demo ? <Button title="Use a sample receipt (demo)" variant="ghost" icon="flask-outline" onPress={loadSample} /> : null}
        <Button title="Cancel" variant="ghost" onPress={() => router.back()} />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <CameraView ref={camRef} style={{ flex: 1 }} facing="back" enableTorch={torch} animateShutter />

      {/* Framing guide */}
      <View pointerEvents="none" style={{ position: 'absolute', top: insets.top + 90, bottom: 200, left: 28, right: 28, borderWidth: 3, borderColor: theme.accent + 'CC', borderRadius: 18, borderStyle: 'dashed' }} />

      <View style={{ position: 'absolute', top: insets.top + 12, left: 12, right: 12, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Pressable accessibilityLabel="Close camera" onPress={() => router.back()} style={btn}>
          <MaterialCommunityIcons name="close" size={30} color="#fff" />
        </Pressable>
        <Text style={{ color: '#fff', fontSize: 18, fontWeight: '800', textShadowColor: '#000', textShadowRadius: 6 }}>
          {isOdometer ? 'Photograph the odometer' : 'Fit the whole receipt'}
        </Text>
        <Pressable accessibilityLabel="Toggle flashlight" onPress={() => { haptic.select(); setTorch((t) => !t); }} style={btn}>
          <MaterialCommunityIcons name={torch ? 'flashlight' : 'flashlight-off'} size={28} color={torch ? theme.accent : '#fff'} />
        </Pressable>
      </View>

      {error ? (
        <View style={{ position: 'absolute', top: insets.top + 80, alignSelf: 'center', backgroundColor: theme.danger, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 12 }}>
          <Text style={{ color: '#fff', fontWeight: '700' }}>{error}</Text>
        </View>
      ) : null}

      <View style={{ position: 'absolute', bottom: insets.bottom + 30, left: 0, right: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-evenly' }}>
        <Pressable accessibilityLabel="Choose from photos" onPress={pick} style={btn}>
          <MaterialCommunityIcons name="image-multiple" size={30} color="#fff" />
        </Pressable>
        <Pressable
          accessibilityLabel="Take photo"
          onPress={shoot}
          disabled={busy}
          style={({ pressed }) => ({
            width: 96, height: 96, borderRadius: 48, borderWidth: 6, borderColor: '#fff',
            backgroundColor: pressed ? theme.accentPressed : theme.accent, alignItems: 'center', justifyContent: 'center',
          })}
        >
          {busy ? <ActivityIndicator color={theme.onAccent} size="large" /> : <MaterialCommunityIcons name="camera" size={40} color={theme.onAccent} />}
        </Pressable>
        {demo && !isOdometer ? (
          <View style={{ width: 60, alignItems: 'center', gap: 4 }}>
            <Pressable accessibilityLabel="Use a sample receipt (demo)" onPress={loadSample} style={btn}>
              <MaterialCommunityIcons name="flask-outline" size={28} color="#C084FC" />
            </Pressable>
            <Text style={{ color: '#C084FC', fontSize: 12, fontWeight: '800', width: 90, textAlign: 'center' }}>Sample (demo)</Text>
          </View>
        ) : <View style={{ width: 60 }} />}
      </View>
    </View>
  );
}

const btn = { width: 60, height: 60, borderRadius: 30, backgroundColor: '#0009', alignItems: 'center' as const, justifyContent: 'center' as const };
