import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Button, DayDot, Icon, Screen, Txt, type IconName } from '@/components/ui';
import { addDays } from '@/lib/dates';
import { useStore } from '@/lib/store';
import { colors, fonts } from '@/theme';

// Illustrative food under the days it runs out, to show the idea at a glance.
const EXAMPLE: Record<number, string[]> = {
  1: ['Fish'],
  2: ['Chicken', 'Mince'],
  3: ['Yogurt', 'Pasta'],
  4: ['Spinach', 'Milk'],
  5: ['Bread'],
  6: ['Eggs'],
};
const TILT = [-6, 4, -3, 5, -5, 3, -4];

function PromiseItem({ icon, label }: { icon: IconName; label: string }) {
  return (
    <View style={styles.promise}>
      <Icon name={icon} size={17} color={colors.brandInk} />
      <Text style={styles.promiseText}>{label}</Text>
    </View>
  );
}

export default function Welcome() {
  const { today } = useStore();
  return (
    <Screen
      background={colors.brand}
      contentStyle={{ flexGrow: 1 }}
      footer={
        <>
          <Button label="Get started" icon="arrow-right" onPress={() => router.push('/onboarding/how')} />
          <Txt variant="small" style={{ textAlign: 'center', color: colors.brandInk }}>
            Takes about a minute
          </Txt>
        </>
      }
    >
      <View style={styles.wordmark}>
        <View style={styles.logoDot} />
        <Text style={styles.wordmarkText}>UseBy</Text>
      </View>

      <View style={styles.week} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {Array.from({ length: 7 }, (_, i) => {
          const date = addDays(today, i);
          return (
            <View key={date} style={styles.col}>
              <Text style={styles.colTop}>{i === 0 ? 'Today' : ' '}</Text>
              <View style={{ transform: [{ rotate: `${TILT[i]}deg` }] }}>
                <DayDot date={date} size={47} />
              </View>
              {(EXAMPLE[i] ?? []).map((food, j) => (
                <Text key={food} style={[styles.tag, { transform: [{ rotate: `${TILT[(i + j + 2) % 7] / 2}deg` }] }]}>
                  {food}
                </Text>
              ))}
            </View>
          );
        })}
      </View>

      {/* Push the message down toward the button; the stickers own the top. */}
      <View style={{ flexGrow: 1, minHeight: 16 }} />
      <Text style={styles.title}>{'Eat it before\nit’s gone.'}</Text>
      <Txt style={{ color: colors.brandInk, fontSize: 17, lineHeight: 24 }}>
        Scan what you buy. UseBy sorts it by the day it expires and reminds you once a day.
      </Txt>
      <View style={styles.promises}>
        <PromiseItem icon="account-off-outline" label="No account" />
        <PromiseItem icon="wifi-off" label="Works offline" />
        <PromiseItem icon="check-decagram-outline" label="Free" />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  wordmark: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 },
  logoDot: { width: 22, height: 22, borderRadius: 11, backgroundColor: '#D92B2B' },
  wordmarkText: { fontFamily: fonts.display, fontSize: 28, color: colors.ink },
  week: { flexDirection: 'row', marginHorizontal: -10, marginTop: 32, minHeight: 150 },
  col: { flex: 1, alignItems: 'center', gap: 6 },
  colTop: { fontFamily: fonts.bold, fontSize: 12, color: colors.ink },
  tag: {
    fontFamily: fonts.semibold,
    fontSize: 12,
    color: colors.ink,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 5,
    paddingVertical: 3,
    borderRadius: 6,
    overflow: 'hidden',
  },
  title: { fontFamily: fonts.display, fontSize: 58, lineHeight: 58, color: colors.ink, letterSpacing: -0.8, marginBottom: 12 },
  promises: { flexDirection: 'row', flexWrap: 'wrap', gap: 16, marginTop: 18 },
  promise: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  promiseText: { fontFamily: fonts.semibold, fontSize: 14, color: colors.brandInk },
});
