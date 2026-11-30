import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Button, DayDot, Icon, NavHeader, Note, Screen, TextLink, Txt, type IconName } from '@/components/ui';
import { addDays, formatShort } from '@/lib/dates';
import { useStore } from '@/lib/store';
import { colors, fonts } from '@/theme';

function Step({ icon, title, text, children }: { icon: IconName; title: string; text: string; children?: React.ReactNode }) {
  return (
    <View style={styles.step}>
      <View style={styles.glyph}>
        <Icon name={icon} size={26} />
      </View>
      <View style={{ flex: 1 }}>
        <Txt variant="heading" style={{ fontSize: 18 }}>
          {title}
        </Txt>
        <Txt variant="small" style={{ fontSize: 15 }}>
          {text}
        </Txt>
        {children ? <View style={styles.example}>{children}</View> : null}
      </View>
    </View>
  );
}

export default function How() {
  const { today } = useStore();
  const sample = addDays(today, 3);
  const next = () => router.push('/onboarding/places');
  return (
    <Screen
      header={<NavHeader step={1} total={4} right={<TextLink label="Skip" onPress={next} />} />}
      footer={<Button label="Continue" onPress={next} />}
    >
      <Txt variant="display" style={{ marginBottom: 8 }}>
        Scan, date, done
      </Txt>
      <Step icon="barcode-scan" title="Scan the barcode" text="The product name fills in for you.">
        <Text style={styles.chip}>Greek yogurt · 500 g</Text>
      </Step>
      <Step icon="calendar-month-outline" title="Add the date" text="Tap “3 days” or “1 week”, or pick it on a calendar.">
        <DayDot date={sample} size={26} />
        <Text style={styles.chip}>Use by {formatShort(sample)}</Text>
      </Step>
      <Step icon="bell-outline" title="Get one reminder a day" text="Just what to use up. No spam." />
      <View style={{ height: 18 }} />
      <Note icon="lock-outline">
        <Txt variant="small" style={{ fontSize: 15, lineHeight: 21 }}>
          <Text style={{ fontFamily: fonts.semibold, color: colors.ink }}>Your list stays on this phone. </Text>
          Only barcode numbers are looked up online, in Open Food Facts, a free food database.
        </Txt>
      </Note>
    </Screen>
  );
}

const styles = StyleSheet.create({
  step: {
    flexDirection: 'row',
    gap: 16,
    alignItems: 'center',
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  glyph: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  example: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 },
  chip: {
    fontFamily: fonts.semibold,
    fontSize: 13,
    color: colors.ink,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    overflow: 'hidden',
  },
});
