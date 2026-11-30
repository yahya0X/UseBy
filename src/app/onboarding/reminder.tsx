import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Button, Choice, NavHeader, Note, Screen, Toggle, Txt } from '@/components/ui';
import { addDays, weekdayName, formatShort } from '@/lib/dates';
import { REMINDER_TIMES, hourLabel, remindersSupported, requestReminderPermission } from '@/lib/reminders';
import { useStore } from '@/lib/store';
import { colors, fonts } from '@/theme';

export default function Reminder() {
  const { settings, updateSettings, today } = useStore();
  const [hour, setHour] = useState(settings.reminderHour ?? 18);
  const [busy, setBusy] = useState(false);
  const previewDay = addDays(today, 3);

  const next = () => router.push('/onboarding/camera');

  const turnOn = async () => {
    setBusy(true);
    const granted = await requestReminderPermission();
    setBusy(false);
    updateSettings({ reminderHour: granted || !remindersSupported ? hour : null });
    next();
  };

  return (
    <Screen
      header={<NavHeader step={3} total={4} />}
      footer={
        <>
          <Button label="Turn on reminders" icon="bell-outline" loading={busy} onPress={turnOn} />
          <Button
            label="Not now"
            variant="quiet"
            onPress={() => {
              updateSettings({ reminderHour: null });
              next();
            }}
          />
        </>
      }
    >
      <Txt variant="display">One reminder a day</Txt>

      <View style={styles.lock} accessibilityLabel="Example notification">
        <Text style={styles.time}>{hourLabel(hour).replace(/ (AM|PM)/, '')}</Text>
        <Text style={styles.date}>
          {weekdayName(previewDay)} {formatShort(previewDay)}
        </Text>
        <View style={styles.notif}>
          <View style={styles.appIcon}>
            <View style={styles.appDot} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.notifTitle}>UseBy</Text>
            <Text style={styles.notifBody}>Use today: greek yogurt and leftover pasta. Tomorrow: spinach.</Text>
          </View>
        </View>
      </View>

      <Txt variant="heading" style={{ marginBottom: 10 }}>
        When should it arrive?
      </Txt>
      <View style={styles.times}>
        {REMINDER_TIMES.map(t => (
          <Choice key={t.hour} selected={hour === t.hour} onPress={() => setHour(t.hour)} style={styles.timeChoice}>
            <Text style={styles.timeLabel}>{t.label}</Text>
            <Text style={styles.timeSub}>{t.sub}</Text>
          </Choice>
        ))}
      </View>

      <View style={styles.switchRow}>
        <View style={{ flex: 1 }}>
          <Txt variant="bodyStrong">Warn me the day before</Txt>
          <Txt variant="small">For anything expiring tomorrow</Txt>
        </View>
        <Toggle value={settings.warnDayBefore} onValueChange={v => updateSettings({ warnDayBefore: v })} label="Warn me the day before" />
      </View>

      {!remindersSupported ? (
        <View style={{ marginTop: 16 }}>
          <Note icon="information-outline">
            <Txt variant="small">Reminders work in the phone app. In the browser preview this choice is saved but nothing is sent.</Txt>
          </Note>
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  lock: { borderRadius: 20, padding: 16, backgroundColor: '#1D2635', marginTop: 16, marginBottom: 22 },
  time: { textAlign: 'center', color: '#FFFFFF', fontFamily: fonts.medium, fontSize: 52, lineHeight: 58 },
  date: { textAlign: 'center', color: '#C9D1DC', fontFamily: fonts.regular, fontSize: 14, marginBottom: 14 },
  notif: { flexDirection: 'row', gap: 10, backgroundColor: 'rgba(255,255,255,0.92)', borderRadius: 16, padding: 12 },
  appIcon: { width: 32, height: 32, borderRadius: 8, backgroundColor: colors.brand, alignItems: 'center', justifyContent: 'center' },
  appDot: { width: 14, height: 14, borderRadius: 7, backgroundColor: '#D92B2B' },
  notifTitle: { fontFamily: fonts.bold, fontSize: 14, color: colors.ink },
  notifBody: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 19, color: colors.ink },
  times: { flexDirection: 'row', gap: 8 },
  timeChoice: { flex: 1, alignItems: 'center', paddingHorizontal: 4 },
  timeLabel: { fontFamily: fonts.bold, fontSize: 16, color: colors.ink },
  timeSub: { fontFamily: fonts.regular, fontSize: 12, color: colors.ink2 },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 20 },
});
