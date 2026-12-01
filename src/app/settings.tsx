import { useEffect, useState } from 'react';
import { AppState, Linking, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { ReminderTime } from '@/components/ReminderTime';
import { Button, Card, Icon, NavHeader, Note, Screen, Toggle, Txt } from '@/components/ui';
import { exportBackup, importBackup } from '@/lib/backup';
import { remindersAllowed, remindersSupported, requestReminderPermission, timeLabel } from '@/lib/reminders';
import { PLACES, type Place } from '@/lib/shelfLife';
import { useStore } from '@/lib/store';
import { colors, fonts } from '@/theme';

type BackupMessage = { tone: 'ok' | 'error'; text: string } | null;

export default function SettingsScreen() {
  const { settings, updateSettings, resetAll } = useStore();
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmRestore, setConfirmRestore] = useState(false);
  const [backupMessage, setBackupMessage] = useState<BackupMessage>(null);
  const [busy, setBusy] = useState(false);
  // Reminders are on in the app but the phone blocks notifications.
  const [blocked, setBlocked] = useState(false);
  const remindersOn = settings.reminderHour !== null;

  // Check now, and again when coming back from the phone's settings.
  useEffect(() => {
    if (!remindersOn) return;
    let live = true;
    const check = () => remindersAllowed().then(ok => live && setBlocked(!ok));
    check();
    const sub = AppState.addEventListener('change', s => {
      if (s === 'active') check();
    });
    return () => {
      live = false;
      sub.remove();
    };
  }, [remindersOn]);

  const setTime = async (hour: number | null, minute: number) => {
    updateSettings({ reminderHour: hour, reminderMinute: minute });
    if (hour === null) {
      setBlocked(false);
      return;
    }
    if (remindersSupported) setBlocked(!(await requestReminderPermission()));
  };

  const togglePlace = (key: Place) => {
    const next = settings.places.includes(key) ? settings.places.filter(p => p !== key) : [...settings.places, key];
    if (next.length === 0) return; // keep at least one
    updateSettings({ places: PLACES.map(p => p.key).filter(k => next.includes(k)) });
  };

  const saveBackup = async () => {
    setBackupMessage(null);
    setBusy(true);
    const ok = await exportBackup();
    setBusy(false);
    setBackupMessage(ok ? null : { tone: 'error', text: 'Couldn’t create the backup file. Try again.' });
  };

  const restore = async () => {
    setConfirmRestore(false);
    setBackupMessage(null);
    const res = await importBackup();
    if (!res) return; // cancelled
    setBackupMessage(
      res.ok
        ? { tone: 'ok', text: `Restored. ${res.items === 1 ? '1 item' : `${res.items} items`} in your list.` }
        : { tone: 'error', text: res.error },
    );
  };

  return (
    <Screen header={<NavHeader />}>
      <Txt variant="display" style={{ marginBottom: 20 }}>
        Settings
      </Txt>

      <Txt variant="heading" style={styles.section}>
        Daily reminder
      </Txt>
      <ReminderTime hour={settings.reminderHour} minute={settings.reminderMinute} onChange={setTime} allowOff />
      <Txt variant="small" style={{ marginTop: 8 }}>
        {remindersOn ? `Every day at ${timeLabel(settings.reminderHour!, settings.reminderMinute)}, only when something needs using.` : 'No reminders.'}
      </Txt>
      {blocked ? (
        <View style={{ marginTop: 12, gap: 8 }}>
          <Note icon="bell-off-outline">
            <Txt variant="bodyStrong">Notifications are turned off for UseBy</Txt>
            <Txt variant="small">Your phone is blocking them, so reminders won’t arrive. Turn them on in your phone’s settings.</Txt>
          </Note>
          <Button label="Open phone settings" variant="outline" icon="cog-outline" onPress={() => Linking.openSettings()} />
        </View>
      ) : null}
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
        Backup
      </Txt>
      <Txt variant="small" style={{ marginBottom: 10 }}>
        Your list lives only on this phone. Save a backup file to Drive, email or Files before you change phones or reinstall.
      </Txt>
      <View style={{ gap: 8 }}>
        <Button label="Save a backup" icon="download-outline" variant="outline" loading={busy} onPress={saveBackup} />
        {confirmRestore ? (
          <Card style={{ padding: 14, gap: 10 }}>
            <Txt variant="bodyStrong">Replace everything on this phone?</Txt>
            <Txt variant="small">Your current list, shopping list and settings will be swapped for the ones in the backup.</Txt>
            <Button label="Choose backup file" icon="file-upload-outline" onPress={restore} />
            <Button label="Cancel" variant="quiet" onPress={() => setConfirmRestore(false)} />
          </Card>
        ) : (
          <Button label="Restore from a backup" icon="file-upload-outline" variant="outline" onPress={() => setConfirmRestore(true)} />
        )}
        {backupMessage ? (
          <Txt
            variant="small"
            accessibilityLiveRegion="polite"
            style={{ fontFamily: fonts.semibold, color: backupMessage.tone === 'ok' ? colors.ok : colors.danger }}
          >
            {backupMessage.text}
          </Txt>
        ) : null}
      </View>

      <Txt variant="heading" style={styles.section}>
        Privacy
      </Txt>
      <View style={{ gap: 6 }}>
        <Txt variant="small">No account and no tracking. Your list stays on this phone unless you save a backup file yourself.</Txt>
        <Txt variant="small">
          When you scan a barcode, only the barcode number is sent to Open Food Facts, an open food database (ODbL licence), to look up the
          product name.
        </Txt>
        <Txt variant="small">Reminders are scheduled on the phone itself; nothing is sent to a server.</Txt>
        <Txt variant="small">Shelf-life suggestions are general guidance. Always check the printed date and how the food looks and smells.</Txt>
      </View>
      <Button label="Open Food Facts" variant="outline" icon="open-in-new" onPress={() => Linking.openURL('https://world.openfoodfacts.org')} style={{ marginTop: 10 }} />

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
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 16, marginBottom: 12 },
  placeRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12 },
  placeText: { flex: 1, fontFamily: fonts.semibold, fontSize: 16, color: colors.ink },
});
