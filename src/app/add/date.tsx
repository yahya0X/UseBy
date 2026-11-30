import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Button, Choice, DayDot, Input, NavHeader, Screen, Segmented, Txt } from '@/components/ui';
import { CalendarPicker } from '@/components/CalendarPicker';
import { addDays, formatLong, relativeLabel } from '@/lib/dates';
import { dateScanSupported } from '@/lib/ocr';
import { COMMON_FOODS, DATE_KINDS, defaultDateKind, type DateKind } from '@/lib/shelfLife';
import { useStore } from '@/lib/store';
import { colors, fonts } from '@/theme';

const QUICK = [
  { label: '3 days', days: 3 },
  { label: '5 days', days: 5 },
  { label: '1 week', days: 7 },
  { label: '2 weeks', days: 14 },
];

export default function DateStep() {
  const { draft, setDraft, items, today } = useStore();
  const typed = !draft.barcode || !draft.name; // no product found: ask for the name here
  const dateKind = draft.dateKind ?? defaultDateKind(draft.name, draft.category);

  // Suggestions while typing: food you've added before first, then common foods.
  const nameSuggestions = useMemo(() => {
    const q = draft.name.trim().toLowerCase();
    if (!q) return [];
    const seen = new Set<string>();
    const out: { name: string; patch: Partial<typeof draft> }[] = [];
    const pastFirst = [...items].sort((a, b) => (a.addedOn < b.addedOn ? 1 : -1));
    for (const it of pastFirst) {
      const k = it.name.toLowerCase();
      if (seen.has(k) || !k.includes(q) || k === q) continue;
      seen.add(k);
      out.push({ name: it.name, patch: { name: it.name, category: it.category, dateKind: it.dateKind, place: it.place } });
    }
    for (const f of COMMON_FOODS) {
      const k = f.name.toLowerCase();
      if (seen.has(k) || !k.includes(q) || k === q) continue;
      seen.add(k);
      out.push({ name: f.name, patch: { name: f.name, place: f.place } });
    }
    return out.slice(0, 5);
  }, [draft.name, items]);

  // Suggest a typical shelf life when the name matches a common food.
  const suggestion = useMemo(() => {
    const n = draft.name.toLowerCase().trim();
    if (!n) return null;
    return COMMON_FOODS.find(f => n.includes(f.name.toLowerCase()) || f.name.toLowerCase().includes(n)) ?? null;
  }, [draft.name]);

  const pick = (days: number) => setDraft({ printedDate: addDays(today, days) });
  const ready = !!draft.name.trim() && !!draft.printedDate;

  return (
    <Screen
      header={<NavHeader />}
      footer={
        <Button
          label={!draft.name.trim() ? 'Add a name first' : !draft.printedDate ? 'Pick a date' : 'Continue'}
          disabled={!ready}
          onPress={() => {
            setDraft({ dateKind });
            router.push('/add/confirm');
          }}
        />
      }
    >
      {typed ? (
        <>
          <Txt variant="label" style={{ marginBottom: 8 }}>
            What is it?
          </Txt>
          <Input
            value={draft.name}
            onChangeText={name => setDraft({ name })}
            placeholder="e.g. Greek yogurt"
            autoFocus={!draft.name}
            returnKeyType="done"
            accessibilityLabel="What is it?"
          />
          {nameSuggestions.length ? (
            <View style={styles.suggestions} accessibilityLabel="Suggestions">
              {nameSuggestions.map(s => (
                <Choice key={s.name} selected={false} onPress={() => setDraft(s.patch)} style={styles.suggestion}>
                  <Text style={styles.quickText}>{s.name}</Text>
                </Choice>
              ))}
            </View>
          ) : null}
          <View style={{ height: 22 }} />
        </>
      ) : (
        <Txt variant="label">{draft.name}</Txt>
      )}

      <Txt variant="title">What does the pack say?</Txt>
      <Txt variant="small" style={{ marginTop: 4, marginBottom: 12 }}>
        For fresh food without a date, pick roughly.
      </Txt>

      <Segmented<DateKind>
        label="Type of date"
        options={DATE_KINDS.map(k => ({ key: k.key, label: k.label }))}
        value={dateKind}
        onChange={k => setDraft({ dateKind: k })}
      />
      <Txt variant="small" style={{ marginTop: 6, marginBottom: 14 }}>
        {DATE_KINDS.find(k => k.key === dateKind)?.hint}
      </Txt>

      {dateScanSupported ? (
        <Button label="Scan the date" icon="camera-outline" variant="outline" onPress={() => router.push('/add/scan-date')} style={{ marginBottom: 12 }} />
      ) : null}

      <View style={styles.quick}>
        {QUICK.map(q => (
          <Choice key={q.label} selected={draft.printedDate === addDays(today, q.days)} onPress={() => pick(q.days)} style={styles.quickChoice}>
            <Text style={styles.quickText}>{q.label}</Text>
          </Choice>
        ))}
      </View>

      {draft.rememberedDays !== undefined ? (
        <Choice
          selected={draft.printedDate === addDays(today, draft.rememberedDays)}
          onPress={() => pick(draft.rememberedDays!)}
          style={[styles.quickChoice, { marginTop: 8 }]}
        >
          <Text style={styles.quickText}>
            Same as last time: {draft.rememberedDays} day{draft.rememberedDays === 1 ? '' : 's'}
          </Text>
        </Choice>
      ) : suggestion ? (
        <Choice
          selected={draft.printedDate === addDays(today, suggestion.days)}
          onPress={() => pick(suggestion.days)}
          style={[styles.quickChoice, { marginTop: 8 }]}
        >
          <Text style={styles.quickText}>
            Typical for {suggestion.name.toLowerCase()}: {suggestion.days} day{suggestion.days === 1 ? '' : 's'}
          </Text>
        </Choice>
      ) : null}

      <View style={{ height: 14 }} />
      <CalendarPicker value={draft.printedDate} onChange={printedDate => setDraft({ printedDate })} today={today} />

      {draft.printedDate ? (
        <View style={styles.summary} accessibilityLiveRegion="polite">
          <DayDot date={draft.printedDate} size={40} />
          <View>
            <Text style={styles.summaryTitle}>
              {dateKind === 'use_by' ? 'Use by' : 'Best before'} {formatLong(draft.printedDate)}
            </Text>
            <Txt variant="small">{relativeLabel(draft.printedDate, today)}</Txt>
          </View>
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  quick: { flexDirection: 'row', gap: 6 },
  suggestions: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  suggestion: { paddingVertical: 8, paddingHorizontal: 12, borderRadius: 999 },
  quickChoice: { flex: 1, alignItems: 'center', paddingHorizontal: 6 },
  quickText: { fontFamily: fonts.semibold, fontSize: 15, color: colors.ink },
  summary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 14,
    backgroundColor: colors.surface,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: colors.ink,
    padding: 12,
  },
  summaryTitle: { fontFamily: fonts.bold, fontSize: 18, color: colors.ink },
});
