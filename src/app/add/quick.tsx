import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Button, Card, Choice, DayDot, Input, NavHeader, Screen, Segmented, Stepper, TextLink, Txt } from '@/components/ui';
import { addDays } from '@/lib/dates';
import { COMMON_FOODS, PLACES, type CommonFood, type Place } from '@/lib/shelfLife';
import { activeItems, useStore, type Draft } from '@/lib/store';
import { colors, fonts } from '@/theme';

const daysLabel = (d: number) => (d === 0 ? 'Today' : d === 1 ? '1 day' : d > 60 ? `${Math.round(d / 30)} months` : `${d} days`);
const key = (name: string) => name.trim().toLowerCase();

export default function QuickAdd() {
  const { settings, items, addItems, updateSettings, showNotice, today } = useStore();
  const [picked, setPicked] = useState<string[]>([]);
  const [custom, setCustom] = useState<CommonFood[]>([]);
  const [query, setQuery] = useState('');
  const [newDays, setNewDays] = useState(4);
  const [newPlace, setNewPlace] = useState<Place>(settings.places[0] ?? 'fridge');
  const [finishing, setFinishing] = useState(false);
  const firstRun = !settings.onboarded;
  const hasItems = activeItems(items).length > 0;

  const all = [...custom, ...COMMON_FOODS.filter(f => settings.places.includes(f.place))];
  const q = key(query);
  const shown = q ? all.filter(f => key(f.name).includes(q)) : all;
  const exact = all.some(f => key(f.name) === q);
  const toggle = (name: string) => setPicked(p => (p.includes(name) ? p.filter(x => x !== name) : [...p, name]));

  // Leaving onboarding flips which screens exist, so navigate only after
  // the new setting has been applied.
  useEffect(() => {
    if (finishing && settings.onboarded) router.replace('/');
  }, [finishing, settings.onboarded]);

  const onType = (text: string) => {
    setQuery(text);
    // Start the day count from the closest common food, if any.
    const match = COMMON_FOODS.find(f => key(text).includes(key(f.name)));
    setNewDays(match?.days ?? 4);
    if (match && settings.places.includes(match.place)) setNewPlace(match.place);
  };

  const addCustom = () => {
    const name = query.trim().replace(/^./, c => c.toUpperCase());
    if (!name) return;
    setCustom(c => [{ name, days: newDays, place: newPlace }, ...c]);
    setPicked(p => [...p, name]);
    setQuery('');
  };

  const done = () => {
    const drafts: Draft[] = all
      .filter(f => picked.includes(f.name))
      .map(f => ({ name: f.name, place: f.place, printedDate: addDays(today, f.days), count: 1 }));
    if (drafts.length) {
      addItems(drafts);
      showNotice(drafts.length === 1 ? `Added ${drafts[0].name.toLowerCase()}` : `Added ${drafts.length} items`);
    }
    if (firstRun) {
      updateSettings({ onboarded: true });
      setFinishing(true);
    } else {
      router.dismissTo('/');
    }
  };

  const n = picked.length;
  const label = n ? `Add ${n} item${n === 1 ? '' : 's'}` : firstRun ? 'Done for now' : 'Close';
  const places = PLACES.filter(p => settings.places.includes(p.key));

  return (
    <Screen
      header={firstRun ? <NavHeader hideBack right={<TextLink label="Done for now" onPress={done} />} /> : <NavHeader />}
      footer={<Button label={label} onPress={done} />}
    >
      <Txt variant="display">{firstRun && hasItems ? 'Saved. Anything without a barcode?' : 'Add fresh food'}</Txt>
      <Txt style={{ fontSize: 17, marginTop: 8, marginBottom: 14 }}>Tap what you have, or type anything. You can change dates later.</Txt>

      <Input value={query} onChangeText={onType} placeholder="Type a food, e.g. lasagne" returnKeyType="done" onSubmitEditing={() => !exact && addCustom()} accessibilityLabel="Type a food" />

      {q && !exact ? (
        <Card style={styles.newCard}>
          <Text style={styles.newTitle}>Add “{query.trim()}”</Text>
          <View style={styles.newRow}>
            <Txt variant="small" style={{ flex: 1 }}>
              Keeps about
            </Txt>
            <Stepper label="Days" value={newDays} min={0} max={365} format={daysLabel} onChange={setNewDays} />
          </View>
          {places.length > 1 ? (
            <Segmented<Place> label="Kept in" options={places.map(p => ({ key: p.key, label: p.label }))} value={newPlace} onChange={setNewPlace} />
          ) : null}
          <Button label="Add to my list" icon="plus" onPress={addCustom} />
        </Card>
      ) : null}

      <View style={[styles.grid, { marginTop: 14 }]}>
        {shown.map(f => {
          const on = picked.includes(f.name);
          return (
            <Choice key={f.name} selected={on} onPress={() => toggle(f.name)} style={styles.food} accessibilityLabel={`${f.name}, ${daysLabel(f.days)}`}>
              <DayDot date={addDays(today, f.days)} size={30} faded={!on} />
              <View style={{ flex: 1 }}>
                <Text style={styles.foodName} numberOfLines={1}>
                  {f.name}
                </Text>
                <Text style={styles.foodDays}>{daysLabel(f.days)}</Text>
              </View>
            </Choice>
          );
        })}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  food: { width: '48.5%', flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 62 },
  foodName: { fontFamily: fonts.bold, fontSize: 16, color: colors.ink },
  foodDays: { fontFamily: fonts.regular, fontSize: 13, color: colors.ink2 },
  newCard: { padding: 14, gap: 12, marginTop: 10, borderColor: colors.ink, borderWidth: 2 },
  newTitle: { fontFamily: fonts.bold, fontSize: 17, color: colors.ink },
  newRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
});
