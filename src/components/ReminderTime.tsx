// Pick when the daily reminder arrives: a few quick times, or any time you type.

import { useState } from 'react';
import { Platform, StyleSheet, Text, TextInput, View } from 'react-native';
import { Choice, Segmented, Txt } from '@/components/ui';
import { REMINDER_TIMES, timeLabel } from '@/lib/reminders';
import { colors, fonts, radius } from '@/theme';

type Props = {
  /** null = reminders off */
  hour: number | null;
  minute: number;
  onChange: (hour: number | null, minute: number) => void;
  /** Show an "Off" choice (Settings); onboarding has its own "Not now". */
  allowOff?: boolean;
};

const isPreset = (hour: number | null, minute: number) => hour !== null && minute === 0 && REMINDER_TIMES.some(t => t.hour === hour);

export function ReminderTime({ hour, minute, onChange, allowOff }: Props) {
  const [custom, setCustom] = useState(hour !== null && !isPreset(hour, minute));

  return (
    <View style={{ gap: 12 }}>
      <View style={styles.chips}>
        {allowOff ? (
          <Choice
            selected={hour === null}
            onPress={() => {
              setCustom(false);
              onChange(null, minute);
            }}
            style={styles.chip}
          >
            <Text style={styles.chipText}>Off</Text>
          </Choice>
        ) : null}
        {REMINDER_TIMES.map(t => (
          <Choice
            key={t.hour}
            selected={!custom && hour === t.hour && minute === 0}
            onPress={() => {
              setCustom(false);
              onChange(t.hour, 0);
            }}
            style={styles.chip}
          >
            <Text style={styles.chipText}>{t.label}</Text>
          </Choice>
        ))}
        <Choice
          selected={custom}
          onPress={() => {
            setCustom(true);
            if (hour === null) onChange(19, 30);
          }}
          style={styles.chip}
          accessibilityLabel="Custom time"
        >
          <Text style={styles.chipText}>{custom && hour !== null ? timeLabel(hour, minute) : 'Custom…'}</Text>
        </Choice>
      </View>
      {custom ? <TimeEntry hour={hour ?? 19} minute={hour === null ? 30 : minute} onChange={(h, m) => onChange(h, m)} /> : null}
    </View>
  );
}

/** Hour and minute boxes plus AM/PM. Saves as soon as the time is valid. */
function TimeEntry({ hour, minute, onChange }: { hour: number; minute: number; onChange: (h: number, m: number) => void }) {
  const [h, setH] = useState(String(hour % 12 === 0 ? 12 : hour % 12));
  const [m, setM] = useState(String(minute).padStart(2, '0'));
  const [pm, setPm] = useState(hour >= 12);
  const [error, setError] = useState<string | null>(null);

  const apply = (hText: string, mText: string, isPm: boolean) => {
    const hn = Number(hText);
    const mn = Number(mText);
    if (!/^\d{1,2}$/.test(hText) || hn < 1 || hn > 12) return setError('Hour must be from 1 to 12.');
    if (!/^\d{1,2}$/.test(mText) || mn > 59) return setError('Minutes must be from 00 to 59.');
    setError(null);
    onChange((hn % 12) + (isPm ? 12 : 0), mn);
  };

  const web = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null;

  return (
    <View style={{ gap: 8 }}>
      <View style={styles.entry}>
        <TextInput
          value={h}
          onChangeText={t => {
            setH(t);
            apply(t, m, pm);
          }}
          keyboardType="number-pad"
          maxLength={2}
          selectTextOnFocus
          accessibilityLabel="Hour"
          maxFontSizeMultiplier={1.3}
          style={[styles.box, error?.startsWith('Hour') && styles.boxError, web]}
        />
        <Text style={styles.colon}>:</Text>
        <TextInput
          value={m}
          onChangeText={t => {
            setM(t);
            apply(h, t, pm);
          }}
          onBlur={() => {
            if (/^\d$/.test(m)) setM(m.padStart(2, '0'));
          }}
          keyboardType="number-pad"
          maxLength={2}
          selectTextOnFocus
          accessibilityLabel="Minutes"
          maxFontSizeMultiplier={1.3}
          style={[styles.box, error?.startsWith('Minutes') && styles.boxError, web]}
        />
        <View style={{ flex: 1 }}>
          <Segmented<'am' | 'pm'>
            label="Morning or afternoon"
            options={[
              { key: 'am', label: 'AM' },
              { key: 'pm', label: 'PM' },
            ]}
            value={pm ? 'pm' : 'am'}
            onChange={k => {
              setPm(k === 'pm');
              apply(h, m, k === 'pm');
            }}
          />
        </View>
      </View>
      {error ? (
        <Txt variant="small" style={{ color: colors.danger, fontFamily: fonts.semibold }} accessibilityLiveRegion="polite">
          {error}
        </Txt>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { paddingVertical: 10, paddingHorizontal: 14 },
  chipText: { fontFamily: fonts.semibold, fontSize: 15, color: colors.ink },
  entry: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  box: {
    width: 64,
    height: 56,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    textAlign: 'center',
    fontFamily: fonts.bold,
    fontSize: 24,
    color: colors.ink,
  },
  boxError: { borderColor: colors.danger, borderWidth: 2 },
  colon: { fontFamily: fonts.bold, fontSize: 24, color: colors.ink },
});
