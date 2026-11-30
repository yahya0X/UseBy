import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { BottomBar } from '@/components/BottomBar';
import { Card, DayDot, Icon, IconButton, Input, TextLink, Txt } from '@/components/ui';
import { addDays, formatLong } from '@/lib/dates';
import { COMMON_FOODS } from '@/lib/shelfLife';
import { activeItems, useStore } from '@/lib/store';
import { colors, fonts, gutter } from '@/theme';

export default function Shopping() {
  const { shopping, items, settings, today, addShopping, toggleShopping, removeShopping, clearDoneShopping, addItems, resetDraft } = useStore();
  const [text, setText] = useState('');
  // After ticking something off: offer to put it straight into the fridge.
  const [bought, setBought] = useState<{ name: string; added?: string } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const flash = (b: { name: string; added?: string } | null, ms = 6000) => {
    setBought(b);
    if (timer.current) clearTimeout(timer.current);
    if (b) timer.current = setTimeout(() => setBought(null), ms);
  };

  const tick = (id: string, name: string, wasDone: boolean) => {
    toggleShopping(id);
    if (!wasDone) flash({ name });
  };

  const putAway = (name: string) => {
    const food = COMMON_FOODS.find(f => name.toLowerCase().includes(f.name.toLowerCase()));
    const fallback = settings.places[0] ?? 'fridge';
    if (food) {
      // A food we know: add it right away with its typical shelf life.
      addItems([{ name, place: settings.places.includes(food.place) ? food.place : fallback, printedDate: addDays(today, food.days), count: 1 }]);
      flash({ name, added: `Added ${name.toLowerCase()} · keeps about ${food.days} days` }, 3500);
    } else {
      // Unknown: ask for the date like any other item.
      flash(null);
      resetDraft({ name, place: fallback });
      router.push('/add/date');
    }
  };

  const active = useMemo(() => activeItems(items), [items]);
  const query = text.trim().toLowerCase();
  // "You already have this": catch the third jar of mayonnaise before it happens.
  const alreadyHave = query.length >= 3 ? active.find(i => i.name.toLowerCase().includes(query)) : undefined;

  const open = shopping.filter(s => !s.done);
  const done = shopping.filter(s => s.done);

  const add = () => {
    if (!text.trim()) return;
    addShopping(text);
    setText('');
  };

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.ground }}>
      <View style={styles.head}>
        <Txt variant="display" style={{ fontSize: 36, lineHeight: 38 }}>
          Shopping
        </Txt>
      </View>

      <ScrollView contentContainerStyle={{ paddingHorizontal: gutter, paddingBottom: 32 }} keyboardShouldPersistTaps="handled">
        <View style={styles.addRow}>
          <Input
            value={text}
            onChangeText={setText}
            onSubmitEditing={add}
            placeholder="Add an item"
            returnKeyType="done"
            style={{ flex: 1 }}
            accessibilityLabel="Add an item"
          />
          <Pressable accessibilityRole="button" accessibilityLabel="Add to list" onPress={add} style={styles.addBtn}>
            <Icon name="plus" size={26} color="#FFFFFF" />
          </Pressable>
        </View>

        {alreadyHave ? (
          <View style={styles.warn} accessibilityLiveRegion="polite">
            <DayDot date={alreadyHave.expiresOn} size={30} />
            <Text style={styles.warnText}>
              You already have <Text style={{ fontFamily: fonts.bold }}>{alreadyHave.name}</Text>, use by {formatLong(alreadyHave.expiresOn)}.
            </Text>
          </View>
        ) : null}

        {shopping.length === 0 ? (
          <Card style={styles.empty}>
            <Txt variant="title">Your list is empty</Txt>
            <Txt>Mark food as used or thrown out and you can add it back here in one tap.</Txt>
          </Card>
        ) : (
          <>
            <View style={{ gap: 6, marginTop: 16 }}>
              {open.map(s => (
                <Row key={s.id} name={s.name} done={false} onToggle={() => tick(s.id, s.name, false)} onRemove={() => removeShopping(s.id)} />
              ))}
            </View>
            {done.length ? (
              <>
                <View style={styles.doneHead}>
                  <Txt variant="label">In the basket ({done.length})</Txt>
                  <TextLink label="Clear" onPress={clearDoneShopping} />
                </View>
                <View style={{ gap: 6 }}>
                  {done.map(s => (
                    <Row key={s.id} name={s.name} done onToggle={() => toggleShopping(s.id)} onRemove={() => removeShopping(s.id)} />
                  ))}
                </View>
              </>
            ) : null}
          </>
        )}
      </ScrollView>

      {bought ? (
        <View style={styles.snack} accessibilityLiveRegion="polite">
          {bought.added ? (
            <>
              <Icon name="check-circle" size={20} color={colors.brand} />
              <Text style={styles.snackText}>{bought.added}</Text>
            </>
          ) : (
            <>
              <Text style={styles.snackText} numberOfLines={2}>
                Bought {bought.name.toLowerCase()}. Add it to your food?
              </Text>
              <Pressable accessibilityRole="button" onPress={() => putAway(bought.name)} hitSlop={8}>
                <Text style={styles.snackAction}>Add</Text>
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel="No thanks" onPress={() => flash(null)} hitSlop={8}>
                <Icon name="close" size={20} color="#A9B1AD" />
              </Pressable>
            </>
          )}
        </View>
      ) : null}

      <BottomBar active="shopping" shoppingCount={open.length} />
    </SafeAreaView>
  );
}

function Row({ name, done, onToggle, onRemove }: { name: string; done: boolean; onToggle: () => void; onRemove: () => void }) {
  return (
    <View style={styles.row}>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: done }}
        accessibilityLabel={name}
        onPress={onToggle}
        style={styles.rowMain}
      >
        <View style={[styles.box, done && styles.boxOn]}>{done ? <Icon name="check" size={18} color="#FFFFFF" /> : null}</View>
        <Text style={[styles.rowText, done && styles.rowDone]} numberOfLines={1}>
          {name}
        </Text>
      </Pressable>
      <IconButton icon="close" label={`Remove ${name}`} onPress={onRemove} color={colors.ink3} size={20} />
    </View>
  );
}

const styles = StyleSheet.create({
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
    gap: 14,
  },
  snackText: { flex: 1, color: '#FFFFFF', fontFamily: fonts.medium, fontSize: 15 },
  snackAction: { color: colors.brand, fontFamily: fonts.bold, fontSize: 15 },
  head: { paddingHorizontal: gutter, paddingTop: 12, paddingBottom: 12, minHeight: 56, justifyContent: 'center' },
  addRow: { flexDirection: 'row', gap: 8 },
  addBtn: { width: 56, height: 56, borderRadius: 14, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
  warn: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
    marginTop: 10,
    padding: 12,
    borderRadius: 14,
    backgroundColor: '#FFF7D6',
    borderWidth: 1,
    borderColor: '#E9D67A',
  },
  warnText: { flex: 1, fontFamily: fonts.regular, fontSize: 15, lineHeight: 20, color: colors.ink },
  empty: { padding: 20, gap: 8, marginTop: 20 },
  doneHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 18, marginBottom: 4 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
    paddingRight: 4,
  },
  rowMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, paddingLeft: 14 },
  box: { width: 26, height: 26, borderRadius: 7, borderWidth: 2, borderColor: '#8E9891', alignItems: 'center', justifyContent: 'center' },
  boxOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  rowText: { flex: 1, fontFamily: fonts.semibold, fontSize: 16, color: colors.ink },
  rowDone: { color: colors.ink3, textDecorationLine: 'line-through', fontFamily: fonts.regular },
});
