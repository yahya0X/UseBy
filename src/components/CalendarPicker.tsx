// A small month calendar. Built in plain React Native so it works the same
// in Expo Go, on device builds and on web (no native date picker needed).

import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, dayColors, fonts } from '@/theme';
import { dayKey, formatLong, fromISO, toISO, type ISODate } from '@/lib/dates';
import { IconButton } from './ui';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const HEAD = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

export function CalendarPicker({
  value,
  onChange,
  today,
}: {
  value?: ISODate;
  onChange: (iso: ISODate) => void;
  today: ISODate;
}) {
  const start = fromISO(value ?? today);
  const [cursor, setCursor] = useState({ y: start.getFullYear(), m: start.getMonth() });

  // Follow the selected date when it is set from outside (e.g. "2 weeks").
  const [shownFor, setShownFor] = useState(value);
  if (value !== shownFor) {
    setShownFor(value);
    if (value) {
      const d = fromISO(value);
      setCursor({ y: d.getFullYear(), m: d.getMonth() });
    }
  }

  const cells = useMemo(() => {
    const first = new Date(cursor.y, cursor.m, 1);
    const lead = (first.getDay() + 6) % 7; // Monday-first grid
    const days = new Date(cursor.y, cursor.m + 1, 0).getDate();
    const out: (ISODate | null)[] = Array(lead).fill(null);
    for (let d = 1; d <= days; d++) out.push(toISO(new Date(cursor.y, cursor.m, d)));
    while (out.length % 7) out.push(null);
    return out;
  }, [cursor]);

  const shift = (n: number) =>
    setCursor(c => {
      const d = new Date(c.y, c.m + n, 1);
      return { y: d.getFullYear(), m: d.getMonth() };
    });

  return (
    <View style={styles.wrap}>
      <View style={styles.top}>
        <IconButton icon="chevron-left" label="Previous month" onPress={() => shift(-1)} />
        <Text style={styles.month}>
          {MONTHS[cursor.m]} {cursor.y}
        </Text>
        <IconButton icon="chevron-right" label="Next month" onPress={() => shift(1)} />
      </View>
      <View style={styles.row}>
        {HEAD.map((h, i) => (
          <Text key={i} style={styles.head} maxFontSizeMultiplier={1.3}>
            {h}
          </Text>
        ))}
      </View>
      <View style={styles.grid}>
        {cells.map((iso, i) => {
          if (!iso) return <View key={i} style={styles.cell} />;
          const selected = iso === value;
          const isToday = iso === today;
          const past = iso < today;
          const c = dayColors[dayKey(iso)];
          return (
            <Pressable
              key={i}
              accessibilityRole="button"
              accessibilityLabel={formatLong(iso)}
              accessibilityState={{ selected }}
              onPress={() => onChange(iso)}
              style={styles.cell}
            >
              <View
                style={[
                  styles.day,
                  isToday && !selected && styles.today,
                  selected && { backgroundColor: c.bg },
                ]}
              >
                <Text
                  maxFontSizeMultiplier={1.3}
                  style={[
                    styles.dayText,
                    past && { color: colors.ink3 },
                    selected && { color: c.fg, fontFamily: fonts.heavy },
                  ]}
                >
                  {fromISO(iso).getDate()}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { backgroundColor: colors.surface, borderRadius: 20, borderWidth: 1, borderColor: colors.line, padding: 8 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  month: { fontFamily: fonts.bold, fontSize: 17, color: colors.ink },
  row: { flexDirection: 'row' },
  head: { flex: 1, textAlign: 'center', fontFamily: fonts.semibold, fontSize: 13, color: colors.ink3, paddingVertical: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, aspectRatio: 1, alignItems: 'center', justifyContent: 'center' },
  day: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  today: { borderWidth: 2, borderColor: colors.ink },
  dayText: { fontFamily: fonts.medium, fontSize: 16, color: colors.ink },
});
