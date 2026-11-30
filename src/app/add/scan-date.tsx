// Reads the printed date ("BEST BEFORE 03 DEC 26") from a photo, on the phone.
// Only reachable when text recognition is available (a development or store
// build, not Expo Go); see src/lib/ocr.ts.

import { useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { CameraView } from 'expo-camera';
import { Button, Icon, IconButton } from '@/components/ui';
import { formatLong, parsePrintedDate } from '@/lib/dates';
import { readTextFromPhoto } from '@/lib/ocr';
import { useStore } from '@/lib/store';
import { colors, fonts } from '@/theme';

type State = { kind: 'ready' } | { kind: 'reading' } | { kind: 'missed' };

export default function ScanDate() {
  const camera = useRef<CameraView>(null);
  const { setDraft, today } = useStore();
  const [cameraReady, setCameraReady] = useState(false);
  const [torch, setTorch] = useState(false);
  const [state, setState] = useState<State>({ kind: 'ready' });

  const capture = async () => {
    if (!camera.current || state.kind === 'reading') return;
    setState({ kind: 'reading' });
    try {
      const photo = await camera.current.takePictureAsync({ quality: 0.8, shutterSound: false });
      const text = photo?.uri ? await readTextFromPhoto(photo.uri) : '';
      const date = parsePrintedDate(text, today);
      if (date) {
        setDraft({ printedDate: date });
        router.back();
        return;
      }
    } catch {
      // Fall through to the "couldn't read it" state.
    }
    setState({ kind: 'missed' });
  };

  return (
    <View style={styles.fill}>
      <CameraView ref={camera} style={StyleSheet.absoluteFill} facing="back" enableTorch={torch} onCameraReady={() => setCameraReady(true)} />

      <View style={styles.overlay} pointerEvents="none">
        <View style={styles.dim} />
        <View style={styles.targetRow}>
          <View style={styles.dim} />
          <View style={styles.target}>
            {(['tl', 'tr', 'bl', 'br'] as const).map(c => (
              <View key={c} style={[styles.corner, styles[c]]} />
            ))}
          </View>
          <View style={styles.dim} />
        </View>
        <View style={[styles.dim, { alignItems: 'center' }]}>
          <View style={styles.hint}>
            <Icon name="calendar-search" size={17} color="#FFFFFF" />
            <Text style={styles.hintText}>Fit the printed date in the box</Text>
          </View>
        </View>
      </View>

      <SafeAreaView edges={['top']} style={styles.top}>
        <IconButton icon="close" label="Close" onPress={() => router.back()} color="#FFFFFF" background="rgba(0,0,0,0.5)" />
        <Text style={styles.topTitle}>Scan the date</Text>
        <IconButton
          icon={torch ? 'flashlight' : 'flashlight-off'}
          label={torch ? 'Turn torch off' : 'Turn torch on'}
          onPress={() => setTorch(t => !t)}
          color="#FFFFFF"
          background="rgba(0,0,0,0.5)"
        />
      </SafeAreaView>

      <SafeAreaView edges={['bottom']} style={styles.panel}>
        {state.kind === 'missed' ? (
          <Text style={styles.missed} accessibilityLiveRegion="polite">
            Couldn’t find a date. Try closer, with more light, or pick it by hand.
          </Text>
        ) : (
          <Text style={styles.missed}>Example: “Best before 03 DEC 26” becomes {formatLong('2026-12-03')}.</Text>
        )}
        {state.kind === 'reading' ? (
          <View style={styles.reading}>
            <ActivityIndicator color="#FFFFFF" />
            <Text style={styles.readingText}>Reading the date…</Text>
          </View>
        ) : (
          <Button label={state.kind === 'missed' ? 'Try again' : 'Read date'} icon="camera" variant="inverse" disabled={!cameraReady} onPress={capture} />
        )}
        <Button label="Pick it by hand" variant="quiet" textColor="#FFFFFF" onPress={() => router.back()} />
      </SafeAreaView>
    </View>
  );
}

const C = 30;
const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.camera },
  overlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  dim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' },
  targetRow: { flexDirection: 'row', height: 120 },
  target: { width: 300, height: 120 },
  corner: { position: 'absolute', width: C, height: C, borderColor: colors.brand },
  tl: { top: 0, left: 0, borderTopWidth: 4, borderLeftWidth: 4, borderTopLeftRadius: 14 },
  tr: { top: 0, right: 0, borderTopWidth: 4, borderRightWidth: 4, borderTopRightRadius: 14 },
  bl: { bottom: 0, left: 0, borderBottomWidth: 4, borderLeftWidth: 4, borderBottomLeftRadius: 14 },
  br: { bottom: 0, right: 0, borderBottomWidth: 4, borderRightWidth: 4, borderBottomRightRadius: 14 },
  hint: {
    marginTop: 22,
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    backgroundColor: 'rgba(10,12,11,0.75)',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
  },
  hintText: { color: '#FFFFFF', fontFamily: fonts.medium, fontSize: 15 },
  top: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 6,
  },
  topTitle: { color: '#FFFFFF', fontFamily: fonts.bold, fontSize: 17 },
  panel: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: colors.camera, paddingHorizontal: 20, paddingTop: 16, gap: 8 },
  missed: { color: '#C9CFCC', fontFamily: fonts.regular, fontSize: 15, lineHeight: 21, textAlign: 'center', marginBottom: 4 },
  reading: { height: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  readingText: { color: '#FFFFFF', fontFamily: fonts.semibold, fontSize: 17 },
});
