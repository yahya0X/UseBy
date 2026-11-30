import { useRef, useState } from 'react';
import { ActivityIndicator, Image, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import { Button, Icon, IconButton, Input, Txt } from '@/components/ui';
import { lookupBarcode, type Product } from '@/lib/openFoodFacts';
import { savedProduct, useStore, type SavedProduct } from '@/lib/store';
import { colors, fonts } from '@/theme';

type Phase =
  | { kind: 'scanning' }
  | { kind: 'looking'; code: string }
  | { kind: 'found'; product: Product; saved?: SavedProduct }
  | { kind: 'unknown'; code: string; offline: boolean };

export default function Scan() {
  const [permission, requestPermission] = useCameraPermissions();
  const { settings, resetDraft } = useStore();
  const [phase, setPhase] = useState<Phase>({ kind: 'scanning' });
  const [torch, setTorch] = useState(false);
  const [typedName, setTypedName] = useState('');
  const locked = useRef(false);
  const firstRun = !settings.onboarded;
  const defaultPlace = settings.places[0] ?? 'fridge';

  const onScanned = async ({ data }: BarcodeScanningResult) => {
    if (locked.current) return;
    locked.current = true;
    // Seen it before? Fill it in instantly, no network needed.
    const saved = savedProduct(data);
    if (saved) {
      setPhase({ kind: 'found', product: { ...saved, barcode: data }, saved });
      return;
    }
    setPhase({ kind: 'looking', code: data });
    const res = await lookupBarcode(data);
    if (res.status === 'found') setPhase({ kind: 'found', product: res.product });
    else setPhase({ kind: 'unknown', code: data, offline: res.status === 'error' });
  };

  const scanAgain = () => {
    setTypedName('');
    setPhase({ kind: 'scanning' });
    locked.current = false;
  };

  const continueWithProduct = (p: Product, saved?: SavedProduct) => {
    resetDraft({
      name: p.name,
      brand: p.brand,
      quantity: p.quantity,
      category: p.category,
      barcode: p.barcode,
      imageUrl: p.imageUrl,
      place: settings.places.includes(p.place) ? p.place : defaultPlace,
      dateKind: saved?.dateKind,
      rememberedDays: saved?.shelfDays,
    });
    router.push('/add/date');
  };

  const continueTyped = (code?: string) => {
    resetDraft({ name: typedName.trim(), barcode: code, place: defaultPlace });
    router.push('/add/date');
  };

  const typeIt = () => {
    resetDraft({ place: defaultPlace });
    router.push('/add/date');
  };

  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

  /* ---------- No camera access ---------- */
  if (permission && !permission.granted) {
    return (
      <SafeAreaView style={[styles.fill, styles.dark, { padding: 24 }]}>
        <IconButton icon="close" label="Close" onPress={close} color="#FFFFFF" background="rgba(255,255,255,0.12)" />
        <View style={{ flex: 1, justifyContent: 'center', gap: 12 }}>
          <Icon name="camera-off-outline" size={44} color="#FFFFFF" />
          <Text style={styles.darkTitle}>Camera is off</Text>
          <Text style={styles.darkBody}>
            {permission.canAskAgain
              ? 'Allow the camera to scan barcodes. Photos stay on your phone.'
              : 'Camera access was turned off. You can allow it in Settings, or type items instead.'}
          </Text>
        </View>
        <View style={{ gap: 8 }}>
          <Button
            variant="inverse"
            icon="camera-outline"
            label={permission.canAskAgain ? 'Allow camera' : 'Open Settings'}
            onPress={() => (permission.canAskAgain ? requestPermission() : Linking.openSettings())}
          />
          <Button variant="quiet" label="Type it instead" onPress={typeIt} textColor="#FFFFFF" />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <View style={[styles.fill, styles.dark]}>
      {permission?.granted ? (
        <CameraView
          style={StyleSheet.absoluteFill}
          facing="back"
          enableTorch={torch}
          barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e'] }}
          onBarcodeScanned={phase.kind === 'scanning' ? onScanned : undefined}
        />
      ) : null}

      {/* Dimmed surround with a clear target in the middle */}
      <View style={styles.overlay} pointerEvents="none">
        <View style={styles.dim} />
        <View style={styles.targetRow}>
          <View style={styles.dim} />
          <View style={styles.target}>
            {(['tl', 'tr', 'bl', 'br'] as const).map(c => (
              <View key={c} style={[styles.corner, styles[c], phase.kind !== 'scanning' && { borderColor: colors.brand }]} />
            ))}
          </View>
          <View style={styles.dim} />
        </View>
        <View style={[styles.dim, { alignItems: 'center' }]}>
          {phase.kind === 'scanning' ? (
            <View style={styles.hint}>
              <Icon name="barcode-scan" size={17} color="#FFFFFF" />
              <Text style={styles.hintText}>Point at the barcode</Text>
            </View>
          ) : null}
        </View>
      </View>

      <SafeAreaView edges={['top']} style={styles.top}>
        <IconButton icon="close" label="Close" onPress={close} color="#FFFFFF" background="rgba(0,0,0,0.5)" />
        <Text style={styles.topTitle}>{firstRun ? 'Add your first item' : 'Scan a barcode'}</Text>
        <IconButton
          icon={torch ? 'flashlight' : 'flashlight-off'}
          label={torch ? 'Turn torch off' : 'Turn torch on'}
          onPress={() => setTorch(t => !t)}
          color="#FFFFFF"
          background="rgba(0,0,0,0.5)"
        />
      </SafeAreaView>

      {phase.kind === 'scanning' ? (
        <SafeAreaView edges={['bottom']} style={styles.panel}>
          <View style={styles.altRow}>
            <Pressable accessibilityRole="button" style={styles.alt} onPress={() => router.push('/add/quick')}>
              <Icon name="leaf" size={18} color="#EEF1EF" />
              <Text style={styles.altText}>No barcode</Text>
            </Pressable>
            <Pressable accessibilityRole="button" style={styles.alt} onPress={typeIt}>
              <Icon name="keyboard-outline" size={18} color="#EEF1EF" />
              <Text style={styles.altText}>Type it</Text>
            </Pressable>
          </View>
        </SafeAreaView>
      ) : (
        <SafeAreaView edges={['bottom']} style={styles.sheet}>
          <View style={styles.grab} />
          {phase.kind === 'looking' ? (
            <View style={styles.looking}>
              <ActivityIndicator color={colors.ink} />
              <Txt variant="bodyStrong">Looking up {phase.code}…</Txt>
            </View>
          ) : null}

          {phase.kind === 'found' ? (
            <>
              <View style={styles.found}>
                <View style={styles.prod}>
                  {phase.product.imageUrl ? (
                    <Image source={{ uri: phase.product.imageUrl }} style={{ width: 64, height: 64 }} resizeMode="contain" />
                  ) : (
                    <Icon name="food-variant" size={36} color={colors.ink2} />
                  )}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.prodName} numberOfLines={2}>
                    {phase.product.name}
                  </Text>
                  <Txt variant="small">{[phase.product.brand, phase.product.quantity, phase.product.category].filter(Boolean).join(' · ')}</Txt>
                  <View style={styles.src}>
                    <Icon name="check-circle-outline" size={15} color={colors.ok} />
                    <Text style={styles.srcText}>{phase.saved ? 'You’ve added this before' : 'Found in Open Food Facts'}</Text>
                  </View>
                </View>
              </View>
              <Button label="Set the date" icon="calendar-month-outline" onPress={() => continueWithProduct(phase.product, phase.saved)} />
              <Button label="Wrong product? Scan again" variant="quiet" onPress={scanAgain} />
            </>
          ) : null}

          {phase.kind === 'unknown' ? (
            <>
              <Txt variant="heading">{phase.offline ? 'Couldn’t look it up' : 'We don’t know this one yet'}</Txt>
              <Txt variant="small" style={{ marginTop: 2, marginBottom: 12 }}>
                {phase.offline ? 'You seem to be offline. Type the name and carry on.' : 'Type the name once and carry on.'}
              </Txt>
              <Input
                value={typedName}
                onChangeText={setTypedName}
                placeholder="e.g. Greek yogurt"
                accessibilityLabel="Product name"
                autoFocus
                returnKeyType="next"
                onSubmitEditing={() => typedName.trim() && continueTyped(phase.code)}
              />
              <Button label="Set the date" disabled={!typedName.trim()} onPress={() => continueTyped(phase.code)} style={{ marginTop: 12 }} />
              <Button label="Scan again" variant="quiet" onPress={scanAgain} />
            </>
          ) : null}
        </SafeAreaView>
      )}
    </View>
  );
}

const C = 32;
const styles = StyleSheet.create({
  fill: { flex: 1 },
  dark: { backgroundColor: colors.camera },
  darkTitle: { color: '#FFFFFF', fontFamily: fonts.display, fontSize: 32 },
  darkBody: { color: '#C9CFCC', fontFamily: fonts.regular, fontSize: 16, lineHeight: 23 },
  overlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  dim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' },
  targetRow: { flexDirection: 'row', height: 150 },
  target: { width: 260, height: 150 },
  corner: { position: 'absolute', width: C, height: C, borderColor: '#FFFFFF' },
  tl: { top: 0, left: 0, borderTopWidth: 4, borderLeftWidth: 4, borderTopLeftRadius: 16 },
  tr: { top: 0, right: 0, borderTopWidth: 4, borderRightWidth: 4, borderTopRightRadius: 16 },
  bl: { bottom: 0, left: 0, borderBottomWidth: 4, borderLeftWidth: 4, borderBottomLeftRadius: 16 },
  br: { bottom: 0, right: 0, borderBottomWidth: 4, borderRightWidth: 4, borderBottomRightRadius: 16 },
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
  panel: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: colors.camera, paddingHorizontal: 20, paddingTop: 16 },
  altRow: { flexDirection: 'row', gap: 8, paddingBottom: 12 },
  alt: {
    flex: 1,
    height: 52,
    borderRadius: 14,
    backgroundColor: colors.cameraPanel,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  altText: { color: '#EEF1EF', fontFamily: fonts.semibold, fontSize: 15 },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.ground,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    paddingHorizontal: 24,
    paddingTop: 10,
  },
  grab: { width: 40, height: 5, borderRadius: 3, backgroundColor: '#C3C9C6', alignSelf: 'center', marginBottom: 14 },
  looking: { flexDirection: 'row', gap: 12, alignItems: 'center', paddingVertical: 24 },
  found: { flexDirection: 'row', gap: 14, alignItems: 'center', marginBottom: 16 },
  prod: {
    width: 76,
    height: 76,
    borderRadius: 16,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  prodName: { fontFamily: fonts.bold, fontSize: 20, lineHeight: 24, color: colors.ink },
  src: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 },
  srcText: { fontFamily: fonts.semibold, fontSize: 13.5, color: colors.ok },
});
