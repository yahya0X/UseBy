import { useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Button, Card, Choice, Icon, NavHeader, Note, Screen, Toggle, Txt } from '@/components/ui';
import { REMINDER_TIMES, remindersSupported, requestReminderPermission } from '@/lib/reminders';
import { PLACES, type Place } from '@/lib/shelfLife';
import { useStore } from '@/lib/store';
import { colors, fonts } from '@/theme';

export default function SettingsScreen() {
  const { settings, updateSettings, resetAll } = useStore();
  const [confirmReset, setConfirmReset] = useState(false);

  const setHour = async (hour: number | null) => {
    if (hour !== null && remindersSupported) {
      const ok = await requestReminderPermission();
      if (!ok) return;
    }
    updateSettings({ reminderHour: hour });
  };

  const togglePlace = (key: Place) => {
    const next = settings.places.includes(key) ? settings.places.filter(p => p !== key) : [...settings.places, key];
    if (next.length === 0) return; // keep at least one
    updateSettings({ places: PLACES.map(p => p.key).filter(k => next.includes(k)) });
  };

  return (
    <Screen header={<NavHeader />}>
      <Txt variant="display" style={{ marginBottom: 20 }}>
        Settings
      </Txt>

      <Txt variant="heading" style={styles.section}>
        Daily reminder
      </Txt>
      <View style={styles.times}>
        <Choice selected={settings.reminderHour === null} onPress={() => setHour(null)} style={styles.time}>
          <Text style={styles.timeText}>Off</Text>
        </Choice>
        {REMINDER_TIMES.map(t => (
          <Choice key={t.hour} selected={settings.reminderHour === t.hour} onPress={() => setHour(t.hour)} style={styles.time}>
            <Text style={styles.timeText}>{t.label}</Text>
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
        <Note icon="information-outline">
          <Txt variant="small">Reminders are sent by the phone app, not the browser preview.</Txt>
        </Note>
      ) : null}

      <Txt variant="heading" style={styles.section}>
        Places
      </Txt>
      <Card>
        {PLACES.map((p, i) => (
          <View key={p.key} style={[styles.placeRow, i > 0 && { borderTopWidth: 1, borderTopColor: colors.line }]}>
            <Icon name={p.icon as never} size={22} />
            <Text style={styles.placeText}>{p.label}</Text>
            <Toggle value={settings.places.includes(p.key)} onValueChange={() => togglePlace(p.key)} label={p.label} />
          </View>
        ))}
      </Card>

      <Txt variant="heading" style={styles.section}>
        About
      </Txt>
      <Txt variant="small" style={{ marginBottom: 6 }}>
        Your list is stored only on this phone. Barcode lookups use Open Food Facts, an open food database (ODbL licence).
      </Txt>
      <Txt variant="small" style={{ marginBottom: 6 }}>
        Shelf-life suggestions are general guidance. Always check the printed date and how the food looks and smells.
      </Txt>
      <Button label="Open Food Facts" variant="outline" icon="open-in-new" onPress={() => Linking.openURL('https://world.openfoodfacts.org')} style={{ marginTop: 6 }} />

      <Txt variant="heading" style={styles.section}>
        Start over
      </Txt>
      {confirmReset ? (
        <View style={{ gap: 8 }}>
          <Txt variant="small">This deletes every item, your shopping list and settings from this phone. It can’t be undone.</Txt>
          <Button
            label="Delete everything"
            icon="delete-outline"
            style={{ backgroundColor: colors.danger }}
            onPress={() => {
              resetAll();
              router.replace('/onboarding/welcome');
            }}
          />
          <Button label="Cancel" variant="quiet" onPress={() => setConfirmReset(false)} />
        </View>
      ) : (
        <Button label="Delete all data" variant="outline" icon="delete-outline" onPress={() => setConfirmReset(true)} />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: { marginTop: 26, marginBottom: 10 },
  times: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  time: { paddingVertical: 10, paddingHorizontal: 14 },
  timeText: { fontFamily: fonts.semibold, fontSize: 15, color: colors.ink },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 16, marginBottom: 12 },
  placeRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12 },
  placeText: { flex: 1, fontFamily: fonts.semibold, fontSize: 16, color: colors.ink },
});
