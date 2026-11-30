import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { useCameraPermissions } from 'expo-camera';
import { Button, Icon, NavHeader, Screen, Txt, type IconName } from '@/components/ui';
import { useStore } from '@/lib/store';
import { colors } from '@/theme';

function Fact({ icon, title, text }: { icon: IconName; title: string; text: string }) {
  return (
    <View style={styles.fact}>
      <Icon name={icon} size={24} />
      <View style={{ flex: 1 }}>
        <Txt variant="bodyStrong">{title}</Txt>
        <Txt variant="small">{text}</Txt>
      </View>
    </View>
  );
}

export default function CameraIntro() {
  const [, requestPermission] = useCameraPermissions();
  const { resetDraft, settings } = useStore();

  const allow = async () => {
    await requestPermission().catch(() => null);
    // The scanner handles a "no" itself, with a way to type instead.
    resetDraft({ place: settings.places[0] ?? 'fridge' });
    router.push('/add/scan');
  };

  const typeInstead = () => {
    resetDraft({ place: settings.places[0] ?? 'fridge' });
    router.push('/add/date');
  };

  return (
    <Screen
      header={<NavHeader step={4} total={4} />}
      footer={
        <>
          <Button label="Allow camera" icon="camera-outline" onPress={allow} />
          <Button label="I’ll type items instead" variant="quiet" onPress={typeInstead} />
        </>
      }
    >
      <Txt variant="display">Scan instead of typing</Txt>
      <View style={styles.art} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <View style={styles.frame}>
          {(['tl', 'tr', 'bl', 'br'] as const).map(c => (
            <View key={c} style={[styles.corner, styles[c]]} />
          ))}
          <Icon name="barcode" size={92} color="#FFFFFF" />
        </View>
      </View>
      <View style={{ gap: 4 }}>
        <Fact icon="barcode-scan" title="Reads the barcode" text="The product name is filled in for you." />
        <Fact icon="image-off-outline" title="Photos never leave your phone" text="Only the barcode number is looked up." />
      </View>
    </Screen>
  );
}

const C = 30;
const styles = StyleSheet.create({
  art: { height: 220, borderRadius: 20, backgroundColor: colors.ink, marginTop: 16, marginBottom: 20, alignItems: 'center', justifyContent: 'center' },
  frame: { width: 200, height: 140, alignItems: 'center', justifyContent: 'center' },
  corner: { position: 'absolute', width: C, height: C, borderColor: colors.brand },
  tl: { top: 0, left: 0, borderTopWidth: 4, borderLeftWidth: 4, borderTopLeftRadius: 14 },
  tr: { top: 0, right: 0, borderTopWidth: 4, borderRightWidth: 4, borderTopRightRadius: 14 },
  bl: { bottom: 0, left: 0, borderBottomWidth: 4, borderLeftWidth: 4, borderBottomLeftRadius: 14 },
  br: { bottom: 0, right: 0, borderBottomWidth: 4, borderRightWidth: 4, borderBottomRightRadius: 14 },
  fact: { flexDirection: 'row', gap: 12, paddingVertical: 8, alignItems: 'flex-start' },
});
