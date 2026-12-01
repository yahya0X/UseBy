import { useEffect, useMemo, useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { BottomBar } from '@/components/BottomBar';
import { CalendarPicker } from '@/components/CalendarPicker';
import { ItemRow } from '@/components/ItemRow';
import { Button, Card, Choice, DayDot, Icon, IconButton, Input, TextLink, Txt } from '@/components/ui';
import { addDays, daysBetween, formatLong, formatShort, weekdayName } from '@/lib/dates';
import { expiredMessage } from '@/lib/describe';
import { COMMON_FOODS, PLACES, type Place } from '@/lib/shelfLife';
import { activeItems, useStore, type Item } from '@/lib/store';
import { colors, fonts, gutter } from '@/theme';

type Tone = 'danger' | undefined;
type Group = { key: string; title: string; sub?: string; items: Item[]; tone?: Tone };

function groupItems(items: Item[], today: string): Group[] {
  const groups = new Map<string, Group>();
  const add = (key: string, title: string, item: Item, sub?: string, tone?: Tone) => {
    if (!groups.has(key)) groups.set(key, { key, title, sub, items: [], tone });
    groups.get(key)!.items.push(item);
  };
  for (const item of items) {
    const n = daysBetween(today, item.expiresOn);
    const past = expiredMessage(item, today);
    if (past) add('past', 'Past its date', item, 'if in doubt, throw it out', 'danger');
    else if (n === 0) add('today', 'Today', item);
    else if (n === 1) add('tomorrow', 'Tomorrow', item);
    else if (n < 7) add(item.expiresOn, weekdayName(item.expiresOn), item, `in ${n} days`);
    else add('later', 'Later', item);
  }
  return [...groups.values()];
}

type Undo = { before: Item[]; text: string; offerList: boolean };

// Shown on an empty list so a new user can start with one tap.
const STARTERS = ['Milk', 'Bread', 'Chicken', 'Eggs'];

export default function UseSoon() {
  const {
    items,
    shopping,
    settings,
    today,
    addItems,
    consumeOne,
    extendItem,
    markItem,
    moveItem,
    updateItem,
    replaceItem,
    addShopping,
    updateSettings,
    notice,
    showNotice,
  } = useStore();
  const [adjusting, setAdjusting] = useState<Item | null>(null);
  const [pickingDate, setPickingDate] = useState(false);
  const [confirmToss, setConfirmToss] = useState(false);

  // "Saved yogurt" after adding food: shown briefly, then cleared.
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => showNotice(null), 3500);
    return () => clearTimeout(t);
  }, [notice, showNotice]);
  const [filter, setFilter] = useState<Place | 'all'>('all');
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState('');
  const [undo, setUndo] = useState<Undo | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const active = useMemo(() => activeItems(items), [items]);
  const q = query.trim().toLowerCase();
  const shown = active.filter(
    i => (filter === 'all' || i.place === filter) && (!q || `${i.name} ${i.brand ?? ''}`.toLowerCase().includes(q)),
  );
  const groups = groupItems(shown, today);
  const openShopping = shopping.filter(s => !s.done).length;

  const week = Array.from({ length: 7 }, (_, i) => {
    const date = addDays(today, i);
    return { date, count: active.filter(it => it.expiresOn === date).length };
  });

  const pastDate = active.filter(i => expiredMessage(i, today)).length;
  const todayItems = active.filter(i => i.expiresOn === today);
  const next = active.find(i => i.expiresOn > today);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  // Every quick action can be undone for a few seconds.
  const act = (before: Item | Item[], run: () => void, text: string, offerList: boolean) => {
    run();
    setUndo({ before: Array.isArray(before) ? before : [before], text, offerList });
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setUndo(null), 6000);
  };

  const onUsed = (item: Item) =>
    act(
      item,
      () => consumeOne(item.id),
      item.count > 1 ? `Used one ${item.name.toLowerCase()} · ${item.count - 1} left` : `${item.name} used`,
      item.count === 1,
    );
  const onTossed = (item: Item) => act(item, () => markItem(item.id, 'tossed'), `${item.name} thrown out`, true);
  const onFreeze = (item: Item) => act(item, () => moveItem(item.id, 'freezer'), `${item.name} frozen · good for about 3 months`, false);
  const onExtend = (item: Item, days: number) => {
    closeSheet();
    act(item, () => extendItem(item.id, days), `${item.name}: ${days} more day${days === 1 ? '' : 's'}`, false);
  };
  const closeSheet = () => {
    setAdjusting(null);
    setPickingDate(false);
  };
  const onSetDate = (item: Item, printedDate: string) => {
    closeSheet();
    act(item, () => updateItem(item.id, { printedDate }), `${item.name}: use by ${formatShort(printedDate)}`, false);
  };
  const tossAll = (list: Item[]) => {
    setConfirmToss(false);
    act(list, () => list.forEach(i => markItem(i.id, 'tossed')), `${list.length} item${list.length === 1 ? '' : 's'} thrown out`, false);
  };
  const addStarter = (name: string) => {
    const food = COMMON_FOODS.find(f => f.name === name);
    if (!food) return;
    addItems([{ name: food.name, place: settings.places.includes(food.place) ? food.place : (settings.places[0] ?? 'fridge'), printedDate: addDays(today, food.days), count: 1 }]);
    showNotice(`Added ${food.name.toLowerCase()} · keeps about ${food.days} days`);
  };

  const places = PLACES.filter(p => settings.places.includes(p.key));

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.ground }}>
      <View style={styles.head}>
        <Txt variant="display" style={{ fontSize: 36, lineHeight: 38 }}>
          Use soon
        </Txt>
        <View style={{ flexDirection: 'row' }}>
          <IconButton
            icon={searching ? 'close' : 'magnify'}
            label={searching ? 'Close search' : 'Search'}
            onPress={() => {
              setSearching(s => !s);
              setQuery('');
            }}
          />
          <IconButton icon="cog-outline" label="Settings" onPress={() => router.push('/settings')} />
        </View>
      </View>

      <ScrollView contentContainerStyle={{ paddingHorizontal: gutter, paddingBottom: 32 }} keyboardShouldPersistTaps="handled">
        {searching ? (
          <Input
            value={query}
            onChangeText={setQuery}
            placeholder="Search your food"
            autoFocus
            accessibilityLabel="Search your food"
            style={{ marginTop: 8 }}
          />
        ) : (
          <>
            <View style={styles.strip} accessibilityLabel="This week">
              {week.map((d, i) => (
                <View key={d.date} style={styles.stripDay}>
                  <View style={i === 0 ? styles.todayRing : undefined}>
                    <DayDot date={d.date} size={36} faded={d.count === 0 && i !== 0} />
                  </View>
                  <Text style={[styles.stripCount, i === 0 && { color: colors.ink }]}>{i === 0 ? 'Today' : d.count || ' '}</Text>
                </View>
              ))}
            </View>

            {active.length > 0 ? (
              <Card style={styles.summary}>
                <Text style={styles.summaryText}>
                  {pastDate > 0 ? <Text style={[styles.summaryStrong, { color: colors.danger }]}>{pastDate} past its date. </Text> : null}
                  {todayItems.length > 0 ? (
                    <Text style={styles.summaryStrong}>Use today: {todayItems.map(i => i.name.toLowerCase()).join(', ')}.</Text>
                  ) : (
                    <Text style={styles.summaryStrong}>Nothing expires today.</Text>
                  )}
                  {next
                    ? ` Next up: ${next.name.toLowerCase()} on ${weekdayName(next.expiresOn)}${daysBetween(today, next.expiresOn) >= 7 ? ` ${formatShort(next.expiresOn)}` : ''}.`
                    : ''}
                </Text>
              </Card>
            ) : null}

            {active.length > 0 && places.length > 1 ? (
              <View style={styles.filters}>
                <Choice selected={filter === 'all'} onPress={() => setFilter('all')} style={styles.filter}>
                  <Text style={styles.filterText}>All</Text>
                </Choice>
                {places.map(p => (
                  <Choice key={p.key} selected={filter === p.key} onPress={() => setFilter(p.key)} style={styles.filter}>
                    <Text style={styles.filterText}>{p.label}</Text>
                  </Choice>
                ))}
              </View>
            ) : null}
          </>
        )}

        {active.length === 0 ? (
          <Card style={styles.empty}>
            <Txt variant="title">Nothing tracked yet</Txt>
            <Txt>Scan what’s in your fridge and UseBy will sort it by the day it expires.</Txt>
            <Button label="Scan food" icon="barcode-scan" onPress={() => router.push('/add/scan')} style={{ marginTop: 8 }} />
            <Txt variant="label" style={{ marginTop: 10 }}>
              Or tap to add in one go
            </Txt>
            <View style={styles.starters}>
              {STARTERS.map(name => (
                <Choice key={name} selected={false} onPress={() => addStarter(name)} style={styles.starter}>
                  <Icon name="plus" size={16} />
                  <Text style={styles.filterText}>{name}</Text>
                </Choice>
              ))}
              <Choice selected={false} onPress={() => router.push('/add/quick')} style={styles.starter}>
                <Text style={styles.filterText}>More…</Text>
              </Choice>
            </View>
          </Card>
        ) : shown.length === 0 ? (
          <Txt style={{ marginTop: 24, textAlign: 'center' }}>{q ? `Nothing matches “${query.trim()}”.` : 'Nothing in this place.'}</Txt>
        ) : (
          <>
          {!settings.seenRowTip && !searching ? (
            <Card style={styles.tip}>
              <Text style={styles.tipTitle}>Quick tip</Text>
              <View style={styles.tipRow}>
                <Icon name="gesture-tap" size={20} />
                <Txt variant="small" style={styles.tipText}>Tap a food to change its date or freeze it.</Txt>
              </View>
              <View style={styles.tipRow}>
                <Icon name="gesture-swipe-right" size={20} />
                <Txt variant="small" style={styles.tipText}>Swipe right when you’ve used it, left if you threw it out. Or use the buttons.</Txt>
              </View>
              <View style={styles.tipRow}>
                <Icon name="gesture-tap-hold" size={20} />
                <Txt variant="small" style={styles.tipText}>Press and hold to give it a few more days.</Txt>
              </View>
              <View style={styles.tipRow}>
                <Icon name="snowflake" size={20} color="#1F5FD6" />
                <Txt variant="small" style={styles.tipText}>Appears when food is about to go off: freeze it to keep it for months.</Txt>
              </View>
              <TextLink label="Got it" color={colors.ink} onPress={() => updateSettings({ seenRowTip: true })} />
            </Card>
          ) : null}
          {groups.map(g => (
            <View key={g.key} style={{ marginTop: 18 }}>
              <View style={styles.groupHead}>
                <Text style={[styles.groupTitle, g.tone === 'danger' && { color: colors.danger }]}>
                  {g.title}
                </Text>
                {g.sub ? <Txt variant="small">{g.sub}</Txt> : null}
                {g.key === 'past' && !confirmToss ? (
                  <Pressable accessibilityRole="button" onPress={() => setConfirmToss(true)} hitSlop={8} style={{ marginLeft: 'auto' }}>
                    <Text style={styles.clearAll}>{g.items.length > 1 ? 'Throw all out' : 'Throw out'}</Text>
                  </Pressable>
                ) : null}
              </View>
              {g.key === 'past' && confirmToss ? (
                <View style={styles.confirm} accessibilityLiveRegion="polite">
                  <Text style={styles.confirmText}>
                    Throw out {g.items.length === 1 ? g.items[0].name.toLowerCase() : `all ${g.items.length} items`}?
                  </Text>
                  <View style={styles.confirmRow}>
                    <Button label="Throw out" icon="delete-outline" style={{ flex: 1, backgroundColor: colors.danger }} onPress={() => tossAll(g.items)} />
                    <Button label="Cancel" variant="outline" style={{ flex: 1 }} onPress={() => setConfirmToss(false)} />
                  </View>
                </View>
              ) : null}
              <View style={{ gap: 6 }}>
                {g.items.map(item => (
                  <ItemRow
                    key={item.id}
                    item={item}
                    today={today}
                    showDate={g.key === 'later'}
                    onPress={() => router.push(`/item/${item.id}`)}
                    onLongPress={() => setAdjusting(item)}
                    onUsed={() => onUsed(item)}
                    onTossed={() => onTossed(item)}
                    onFreeze={settings.places.includes('freezer') ? () => onFreeze(item) : undefined}
                  />
                ))}
              </View>
            </View>
          ))}
          </>
        )}
      </ScrollView>

      {notice && !undo ? (
        <View style={styles.snack} accessibilityLiveRegion="polite">
          <Icon name="check-circle" size={20} color={colors.brand} />
          <Text style={styles.snackText} numberOfLines={2}>
            {notice}
          </Text>
        </View>
      ) : null}

      {undo ? (
        <View style={styles.snack} accessibilityLiveRegion="polite">
          <Text style={styles.snackText} numberOfLines={2}>
            {undo.text}
          </Text>
          {undo.offerList ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                addShopping(undo.before[0].name);
                setUndo(null);
              }}
              hitSlop={8}
            >
              <Text style={styles.snackAction}>Add to list</Text>
            </Pressable>
          ) : null}
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              undo.before.forEach(replaceItem);
              setUndo(null);
            }}
            hitSlop={8}
          >
            <Text style={styles.snackAction}>Undo</Text>
          </Pressable>
        </View>
      ) : null}

      <BottomBar active="home" shoppingCount={openShopping} />

      {/* Press and hold a row: quick extra days without opening the item */}
      <Modal visible={!!adjusting} transparent animationType="fade" onRequestClose={closeSheet}>
        <Pressable style={styles.scrim} onPress={closeSheet} accessibilityLabel="Close">
          {adjusting ? (
            <Pressable style={styles.sheet} onPress={() => {}}>
              <View style={styles.sheetHead}>
                <DayDot date={adjusting.expiresOn} size={40} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.sheetTitle} numberOfLines={1}>
                    {adjusting.name}
                  </Text>
                  <Txt variant="small">
                    Use by {formatLong(adjusting.expiresOn)}
                  </Txt>
                </View>
              </View>
              {adjusting.expiresOn < today ? (
                <Txt variant="small" style={{ color: colors.danger, fontFamily: fonts.semibold }}>
                  This is past its date. Only add days if the date was entered wrong.
                </Txt>
              ) : null}
              <View style={styles.sheetRow}>
                {[1, 3, 7].map(d => (
                  <Choice key={d} selected={false} onPress={() => onExtend(adjusting, d)} style={styles.sheetChoice}>
                    <Text style={styles.sheetChoiceText}>{d === 7 ? '+1 week' : `+${d} day${d === 1 ? '' : 's'}`}</Text>
                  </Choice>
                ))}
              </View>
              {adjusting.place !== 'freezer' ? (
                pickingDate ? (
                  <CalendarPicker value={adjusting.printedDate} today={today} onChange={iso => onSetDate(adjusting, iso)} />
                ) : (
                  <Button label="Pick a different date" icon="calendar-month-outline" variant="outline" onPress={() => setPickingDate(true)} />
                )
              ) : null}
              <Button
                label="More details"
                variant="quiet"
                onPress={() => {
                  const id = adjusting.id;
                  closeSheet();
                  router.push(`/item/${id}`);
                }}
              />
              <Button label="Cancel" variant="quiet" onPress={closeSheet} />
            </Pressable>
          ) : null}
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  confirm: { backgroundColor: colors.dangerWash, borderRadius: 14, borderWidth: 1, borderColor: colors.danger, padding: 12, gap: 10, marginBottom: 8 },
  confirmText: { fontFamily: fonts.bold, fontSize: 16, color: colors.ink },
  confirmRow: { flexDirection: 'row', gap: 8 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: gutter, paddingRight: 8, paddingTop: 8 },
  strip: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 12, marginBottom: 4 },
  stripDay: { alignItems: 'center', gap: 5, minWidth: 40 },
  todayRing: { borderWidth: 2.5, borderColor: colors.ink, borderRadius: 24, padding: 2 },
  stripCount: { fontFamily: fonts.bold, fontSize: 12, color: colors.ink2 },
  summary: { padding: 14, marginTop: 12 },
  summaryText: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 21, color: colors.ink2 },
  summaryStrong: { fontFamily: fonts.bold, color: colors.ink },
  filters: { flexDirection: 'row', gap: 6, marginTop: 14 },
  filter: { paddingVertical: 8, paddingHorizontal: 14, borderRadius: 999 },
  filterText: { fontFamily: fonts.semibold, fontSize: 14, color: colors.ink },
  empty: { padding: 20, gap: 8, marginTop: 20 },
  starters: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  starter: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 8, paddingHorizontal: 12, borderRadius: 999 },
  clearAll: { fontFamily: fonts.semibold, fontSize: 14, color: colors.ink, textDecorationLine: 'underline' },
  scrim: { flex: 1, backgroundColor: 'rgba(17,20,19,0.45)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: colors.ground, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, paddingBottom: 34, gap: 12 },
  sheetHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  sheetTitle: { fontFamily: fonts.display, fontSize: 24, color: colors.ink },
  sheetRow: { flexDirection: 'row', gap: 8 },
  sheetChoice: { flex: 1, alignItems: 'center' },
  sheetChoiceText: { fontFamily: fonts.bold, fontSize: 16, color: colors.ink },
  tip: { padding: 14, gap: 8, marginTop: 16, backgroundColor: '#FFF7D6', borderColor: '#E9D67A' },
  tipTitle: { fontFamily: fonts.bold, fontSize: 16, color: colors.ink },
  tipRow: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  tipText: { flex: 1, color: colors.ink, fontSize: 14.5 },
  groupHead: { flexDirection: 'row', alignItems: 'baseline', gap: 8, marginBottom: 8 },
  groupTitle: { fontFamily: fonts.bold, fontSize: 17, color: colors.ink },
  snack: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 100,
    backgroundColor: colors.ink,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  snackText: { flex: 1, color: '#FFFFFF', fontFamily: fonts.medium, fontSize: 15 },
  snackAction: { color: colors.brand, fontFamily: fonts.bold, fontSize: 15 },
});
