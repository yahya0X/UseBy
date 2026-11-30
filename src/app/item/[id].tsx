import { useState } from 'react';
import { Image, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Button, Card, Choice, DayDot, Icon, NavHeader, Screen, Segmented, Stepper, TextLink, Toggle, Txt } from '@/components/ui';
import { CalendarPicker } from '@/components/CalendarPicker';
import { addDays, daysBetween, formatLong, formatShort, relativeLabel, type ISODate } from '@/lib/dates';
import { describeExpiry, expiredMessage, openedAgo } from '@/lib/describe';
import { DATE_KINDS, PLACES, canBeOpened, canFreeze, type DateKind, type Place } from '@/lib/shelfLife';
import { useStore } from '@/lib/store';
import { colors, fonts } from '@/theme';

type Editing = 'printed' | 'opened' | null;

export default function ItemScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { items, today, settings, updateItem, moveItem, consumeOne, markItem, deleteItem, addShopping } = useStore();
  const item = items.find(i => i.id === id);
  const [editing, setEditing] = useState<Editing>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [addedToList, setAddedToList] = useState(false);

  if (!item || item.status !== 'active') {
    return (
      <Screen header={<NavHeader />}>
        <Txt variant="title">This item isn’t in your list any more</Txt>
        <Button label="Back to Use soon" style={{ marginTop: 16 }} onPress={() => router.dismissTo('/')} />
      </Screen>
    );
  }

  const daysLeft = daysBetween(today, item.expiresOn);
  const expired = expiredMessage(item, today);
  const openable = canBeOpened(item.name, item.category);
  const freezable = canFreeze(item.name, item.category);
  const places = PLACES.filter(p => settings.places.includes(p.key) || p.key === item.place);
  const yesterday = addDays(today, -1);
  const twoDaysAgo = addDays(today, -2);
  const quickOpened = [today, yesterday, twoDaysAgo];

  const setOpenedOn = (iso: ISODate) => updateItem(item.id, { openedOn: iso > today ? today : iso });

  const finish = (status: 'used' | 'tossed') => {
    markItem(item.id, status);
    router.back();
  };

  return (
    <Screen
      header={<NavHeader />}
      footer={
        <View style={styles.footRow}>
          <Button
            label={item.count > 1 ? `Used 1 of ${item.count}` : 'Used it'}
            icon="silverware-fork-knife"
            style={{ flex: 1 }}
            onPress={() => (item.count > 1 ? consumeOne(item.id) : finish('used'))}
          />
          <Button label="Threw it out" variant="outline" style={{ flex: 1 }} onPress={() => finish('tossed')} />
        </View>
      }
    >
      {/* Name */}
      <View style={styles.hero}>
        <View style={styles.prod}>
          {item.imageUrl ? (
            <Image source={{ uri: item.imageUrl }} style={{ width: 68, height: 68 }} resizeMode="contain" />
          ) : (
            <Icon name="food-variant" size={36} color={colors.ink2} />
          )}
        </View>
        <View style={{ flex: 1 }}>
          <View style={styles.nameRow}>
            <TextInput
              value={item.name}
              onChangeText={name => updateItem(item.id, { name })}
              style={[styles.name, Platform.OS === 'web' && ({ outlineStyle: 'none' } as object)]}
              accessibilityLabel="Name"
              multiline
            />
            <Icon name="pencil-outline" size={18} color={colors.ink3} />
          </View>
          {[item.brand, item.quantity].some(Boolean) ? <Txt variant="small">{[item.brand, item.quantity].filter(Boolean).join(' · ')}</Txt> : null}
        </View>
      </View>

      {/* Why this date */}
      <View style={[styles.status, expired?.tone === 'danger' && styles.statusDanger, expired?.tone === 'warn' && styles.statusWarn]}>
        <DayDot date={item.expiresOn} size={48} />
        <View style={{ flex: 1 }}>
          <Text style={styles.statusTitle}>
            {item.dateKind === 'use_by' ? 'Use by' : 'Best before'} {formatLong(item.expiresOn)}
          </Text>
          <Text style={[styles.statusSub, expired && { color: expired.tone === 'danger' ? colors.danger : colors.warnInk, fontFamily: fonts.semibold }]}>
            {expired ? expired.text : relativeLabel(item.expiresOn, today)}
          </Text>
          <Txt variant="small" style={{ marginTop: 4 }}>
            {describeExpiry(item, today)}
          </Txt>
        </View>
      </View>

      {/* Freeze / thaw: the quickest way to save food that's about to go off */}
      {item.place === 'freezer' ? (
        <Button
          label="Take out to thaw"
          icon="water-outline"
          variant="outline"
          style={{ marginTop: 12 }}
          onPress={() => moveItem(item.id, places.find(p => p.key !== 'freezer')?.key ?? 'fridge')}
        />
      ) : freezable && !expired && settings.places.includes('freezer') ? (
        // Never suggest freezing food that's already past its date: freezing doesn't make it safe.
        <Button
          label={daysLeft <= 2 ? 'Freeze it before it goes off' : 'Freeze it'}
          icon="snowflake"
          variant="outline"
          style={{ marginTop: 12 }}
          onPress={() => moveItem(item.id, 'freezer')}
        />
      ) : null}

      {/* Printed date */}
      <Txt variant="label" style={styles.section}>
        Date on the pack
      </Txt>
      <Card style={{ padding: 12, gap: 12 }}>
        <Segmented<DateKind>
          label="Type of date"
          options={DATE_KINDS.map(k => ({ key: k.key, label: k.label }))}
          value={item.dateKind}
          onChange={dateKind => updateItem(item.id, { dateKind })}
        />
        <Txt variant="small">{DATE_KINDS.find(k => k.key === item.dateKind)?.hint}</Txt>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Change the date on the pack"
          onPress={() => setEditing(editing === 'printed' ? null : 'printed')}
          style={styles.dateRow}
        >
          <Icon name="calendar-month-outline" size={22} />
          <Text style={styles.dateText}>{formatLong(item.printedDate)}</Text>
          <Text style={styles.change}>{editing === 'printed' ? 'Done' : 'Change'}</Text>
        </Pressable>
        {editing === 'printed' ? (
          <CalendarPicker value={item.printedDate} today={today} onChange={printedDate => updateItem(item.id, { printedDate })} />
        ) : null}
      </Card>

      {/* Opened */}
      {openable ? (
        <>
          <Txt variant="label" style={styles.section}>
            Opened
          </Txt>
          <Card style={{ padding: 12, gap: 12 }}>
            <View style={styles.switchRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.rowStrong}>{item.openedOn ? openedAgo(item.openedOn, today) : 'Not opened yet'}</Text>
                <Txt variant="small">Opened food keeps fewer days than the pack says</Txt>
              </View>
              <Toggle value={!!item.openedOn} onValueChange={on => updateItem(item.id, { openedOn: on ? today : undefined })} label="Already opened" />
            </View>
            {item.openedOn ? (
              <>
                <View style={styles.chips}>
                  {[
                    { label: 'Today', iso: today },
                    { label: 'Yesterday', iso: yesterday },
                    { label: '2 days ago', iso: twoDaysAgo },
                  ].map(c => (
                    <Choice key={c.label} selected={item.openedOn === c.iso} onPress={() => setOpenedOn(c.iso)} style={styles.chip}>
                      <Text style={styles.chipText}>{c.label}</Text>
                    </Choice>
                  ))}
                  <Choice
                    selected={!quickOpened.includes(item.openedOn)}
                    onPress={() => setEditing(editing === 'opened' ? null : 'opened')}
                    style={styles.chip}
                  >
                    <Text style={styles.chipText}>{!quickOpened.includes(item.openedOn) ? formatShort(item.openedOn) : 'Earlier…'}</Text>
                  </Choice>
                </View>
                {editing === 'opened' ? <CalendarPicker value={item.openedOn} today={today} onChange={setOpenedOn} /> : null}
                <View style={styles.switchRow}>
                  <Text style={[styles.rowStrong, { flex: 1 }]}>Keeps once opened</Text>
                  <Stepper
                    label="Days"
                    value={item.openedDays ?? 4}
                    min={1}
                    max={60}
                    format={v => `${v} day${v === 1 ? '' : 's'}`}
                    onChange={openedDays => updateItem(item.id, { openedDays })}
                  />
                </View>
              </>
            ) : null}
          </Card>
        </>
      ) : null}

      {/* Place */}
      <Txt variant="label" style={styles.section}>
        Kept in
      </Txt>
      <Segmented<Place>
        label="Kept in"
        options={places.map(p => ({ key: p.key, label: p.label, icon: p.icon as never }))}
        value={item.place}
        onChange={place => moveItem(item.id, place)}
      />

      {/* Quantity */}
      <Txt variant="label" style={styles.section}>
        How many
      </Txt>
      <Card style={[styles.switchRow, { padding: 12 }]}>
        <Text style={[styles.rowStrong, { flex: 1 }]}>{item.count === 1 ? '1 item' : `${item.count} items`}</Text>
        <Stepper label="Count" value={item.count} onChange={count => updateItem(item.id, { count })} />
      </Card>

      {/* Less common actions */}
      <View style={styles.links}>
        <TextLink
          label={addedToList ? 'Added to shopping list' : 'Add to shopping list'}
          color={addedToList ? colors.ok : colors.ink}
          onPress={() => {
            addShopping(item.name);
            setAddedToList(true);
          }}
        />
        {confirmDelete ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <TextLink
              label="Delete it"
              color={colors.danger}
              onPress={() => {
                deleteItem(item.id);
                router.back();
              }}
            />
            <TextLink label="Cancel" onPress={() => setConfirmDelete(false)} />
          </View>
        ) : (
          <TextLink label="Added by mistake? Delete" onPress={() => setConfirmDelete(true)} />
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { flexDirection: 'row', gap: 14, alignItems: 'center', marginTop: 4, marginBottom: 16 },
  prod: {
    width: 80,
    height: 80,
    borderRadius: 18,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  nameRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
  name: { flex: 1, fontFamily: fonts.display, fontSize: 28, lineHeight: 32, color: colors.ink, padding: 0 },
  status: {
    flexDirection: 'row',
    gap: 14,
    alignItems: 'flex-start',
    backgroundColor: colors.surface,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: colors.ink,
    padding: 14,
  },
  statusDanger: { borderColor: colors.danger, backgroundColor: colors.dangerWash },
  statusWarn: { borderColor: colors.warn, backgroundColor: colors.warnWash },
  statusTitle: { fontFamily: fonts.bold, fontSize: 19, lineHeight: 24, color: colors.ink },
  statusSub: { fontFamily: fonts.regular, fontSize: 15, color: colors.ink2, marginTop: 1 },
  section: { marginTop: 22, marginBottom: 8 },
  dateRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 4 },
  dateText: { flex: 1, fontFamily: fonts.bold, fontSize: 17, color: colors.ink },
  change: { fontFamily: fonts.semibold, fontSize: 15, color: colors.ink, textDecorationLine: 'underline' },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  rowStrong: { fontFamily: fonts.bold, fontSize: 16, color: colors.ink },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { paddingVertical: 8, paddingHorizontal: 12, borderRadius: 999 },
  chipText: { fontFamily: fonts.semibold, fontSize: 14, color: colors.ink },
  footRow: { flexDirection: 'row', gap: 8 },
  links: { marginTop: 18, gap: 2, alignItems: 'flex-start' },
});
