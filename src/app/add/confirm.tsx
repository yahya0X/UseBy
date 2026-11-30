import { Image, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { Button, Card, Choice, DayDot, Icon, NavHeader, Screen, Segmented, Stepper, Toggle, Txt } from '@/components/ui';
import { addDays, formatLong, relativeLabel } from '@/lib/dates';
import { PLACES, canBeOpened, openedDaysFor, type Place } from '@/lib/shelfLife';
import { itemFromDraft, useStore } from '@/lib/store';
import { colors, fonts } from '@/theme';

export default function Confirm() {
  const { draft, setDraft, addItems, resetDraft, settings, showNotice, today } = useStore();
  const firstRun = !settings.onboarded;
  const preview = draft.printedDate ? itemFromDraft(draft, today) : undefined;
  const openable = canBeOpened(draft.name, draft.category);
  const openedDays = draft.openedDays ?? openedDaysFor(draft.name, draft.category);
  const places = PLACES.filter(p => settings.places.includes(p.key) || p.key === draft.place);
  const openedChoices = [
    { label: 'Today', iso: today },
    { label: 'Yesterday', iso: addDays(today, -1) },
    { label: '2 days ago', iso: addDays(today, -2) },
    { label: '3 days ago', iso: addDays(today, -3) },
  ];

  const save = () => {
    addItems([draft]);
    if (preview) showNotice(`Saved ${preview.name.toLowerCase()} · ${relativeLabel(preview.expiresOn, today).toLowerCase()}`);
    resetDraft();
    if (firstRun) router.replace('/add/quick');
    else router.dismissTo('/');
  };

  const reasonNote =
    preview?.expiryReason === 'frozen'
      ? 'Freezing extends it to about 3 months'
      : preview?.expiryReason === 'opened'
        ? `Shortened: opened food keeps about ${openedDays} days`
        : null;

  return (
    <Screen header={<NavHeader />} footer={<Button label="Save item" icon="check" disabled={!draft.name.trim() || !preview} onPress={save} />}>
      <View style={styles.hero}>
        <View style={styles.prod}>
          {draft.imageUrl ? (
            <Image source={{ uri: draft.imageUrl }} style={{ width: 84, height: 84 }} resizeMode="contain" />
          ) : (
            <Icon name="food-variant" size={44} color={colors.ink2} />
          )}
        </View>
        <View style={{ flex: 1 }}>
          <View style={styles.nameRow}>
            <TextInput
              value={draft.name}
              onChangeText={name => setDraft({ name })}
              style={[styles.name, Platform.OS === 'web' && ({ outlineStyle: 'none' } as object)]}
              accessibilityLabel="Name"
              multiline
            />
            <Icon name="pencil-outline" size={18} color={colors.ink3} />
          </View>
          {[draft.brand, draft.quantity, draft.category].some(Boolean) ? (
            <Txt variant="small">{[draft.brand, draft.quantity, draft.category].filter(Boolean).join(' · ')}</Txt>
          ) : null}
        </View>
      </View>

      <Card>
        <Pressable accessibilityRole="button" accessibilityLabel="Change date" onPress={() => router.back()} style={styles.row}>
          {preview ? <DayDot date={preview.expiresOn} /> : null}
          <View style={{ flex: 1 }}>
            <Txt variant="small">{preview?.dateKind === 'use_by' ? 'Use by' : 'Best before'}</Txt>
            <Text style={styles.rowStrong}>
              {preview ? `${formatLong(preview.expiresOn)} · ${relativeLabel(preview.expiresOn, today).toLowerCase()}` : 'Pick a date'}
            </Text>
            {reasonNote ? <Txt variant="small" style={{ color: colors.ok, fontFamily: fonts.semibold }}>{reasonNote}</Txt> : null}
          </View>
          <Icon name="chevron-right" size={22} color={colors.ink3} />
        </Pressable>

        <View style={[styles.row, styles.divider, { flexDirection: 'column', alignItems: 'stretch', gap: 8 }]}>
          <Txt variant="small">Kept in</Txt>
          <Segmented<Place>
            label="Kept in"
            options={places.map(p => ({ key: p.key, label: p.label, icon: p.icon as never }))}
            value={draft.place}
            onChange={place => setDraft({ place })}
          />
        </View>

        {openable ? (
          <View style={[styles.row, styles.divider, { flexDirection: 'column', alignItems: 'stretch', gap: 10 }]}>
            <View style={styles.inline}>
              <View style={{ flex: 1 }}>
                <Text style={styles.rowStrong}>Already opened</Text>
                <Txt variant="small">You can also mark it later from the list</Txt>
              </View>
              <Toggle value={!!draft.openedOn} onValueChange={on => setDraft({ openedOn: on ? today : undefined })} label="Already opened" />
            </View>
            {draft.openedOn ? (
              <>
                <View style={styles.chips}>
                  {openedChoices.map(c => (
                    <Choice key={c.label} selected={draft.openedOn === c.iso} onPress={() => setDraft({ openedOn: c.iso })} style={styles.chip}>
                      <Text style={styles.chipText}>{c.label}</Text>
                    </Choice>
                  ))}
                </View>
                <View style={styles.inline}>
                  <Text style={[styles.rowStrong, { flex: 1 }]}>Keeps once opened</Text>
                  <Stepper
                    label="Days"
                    value={openedDays}
                    min={1}
                    max={60}
                    format={v => `${v} day${v === 1 ? '' : 's'}`}
                    onChange={v => setDraft({ openedDays: v })}
                  />
                </View>
              </>
            ) : null}
          </View>
        ) : null}
      </Card>

      <Txt variant="label" style={{ marginTop: 20, marginBottom: 8 }}>
        How many
      </Txt>
      <Card style={[styles.row, { paddingVertical: 10 }]}>
        <Text style={[styles.rowStrong, { flex: 1 }]}>{draft.count === 1 ? '1 item' : `${draft.count} items`}</Text>
        <Stepper label="Count" value={draft.count} onChange={count => setDraft({ count })} />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { flexDirection: 'row', gap: 16, alignItems: 'center', marginTop: 4, marginBottom: 20 },
  prod: {
    width: 96,
    height: 96,
    borderRadius: 20,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  nameRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
  name: { flex: 1, fontFamily: fonts.display, fontSize: 26, lineHeight: 30, color: colors.ink, padding: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16, paddingVertical: 14, minHeight: 64 },
  divider: { borderTopWidth: 1, borderTopColor: colors.line },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  rowStrong: { fontFamily: fonts.bold, fontSize: 17, color: colors.ink },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { paddingVertical: 8, paddingHorizontal: 12, borderRadius: 999 },
  chipText: { fontFamily: fonts.semibold, fontSize: 14, color: colors.ink },
});
