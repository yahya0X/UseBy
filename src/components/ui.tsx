import React, { useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextProps,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router } from 'expo-router';
import { colors, dayColors, fonts, gutter, radius } from '@/theme';
import { dayKey, type ISODate } from '@/lib/dates';

/* ---------- Text ---------- */

type Variant = 'display' | 'title' | 'heading' | 'body' | 'bodyStrong' | 'small' | 'label';

const textStyles = StyleSheet.create({
  display: { fontFamily: fonts.display, fontSize: 40, lineHeight: 42, color: colors.ink, letterSpacing: -0.4 },
  title: { fontFamily: fonts.display, fontSize: 30, lineHeight: 33, color: colors.ink, letterSpacing: -0.3 },
  heading: { fontFamily: fonts.bold, fontSize: 17, lineHeight: 22, color: colors.ink },
  body: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 23, color: colors.ink2 },
  bodyStrong: { fontFamily: fonts.semibold, fontSize: 16, lineHeight: 22, color: colors.ink },
  small: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 19, color: colors.ink2 },
  label: { fontFamily: fonts.semibold, fontSize: 14, lineHeight: 18, color: colors.ink2 },
});

export function Txt({ variant = 'body', style, ...rest }: TextProps & { variant?: Variant }) {
  return <Text {...rest} style={[textStyles[variant], style]} />;
}

/* ---------- Icon ---------- */

export type IconName = React.ComponentProps<typeof MaterialCommunityIcons>['name'];

export function Icon({ name, size = 24, color = colors.ink }: { name: IconName; size?: number; color?: string }) {
  return <MaterialCommunityIcons name={name} size={size} color={color} />;
}

/* ---------- Button ---------- */

type ButtonProps = {
  label: string;
  onPress?: () => void;
  icon?: IconName;
  variant?: 'primary' | 'quiet' | 'outline' | 'inverse';
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
  /** Override the label colour, e.g. a quiet button on a dark screen. */
  textColor?: string;
};

export function Button({ label, onPress, icon, variant = 'primary', disabled, loading, style, textColor }: ButtonProps) {
  const fg = textColor ?? (variant === 'primary' ? '#FFFFFF' : colors.ink);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        styles.btn,
        variant === 'primary' && { backgroundColor: disabled ? '#B8BFBC' : colors.ink },
        variant === 'inverse' && { backgroundColor: '#FFFFFF' },
        variant === 'outline' && styles.btnOutline,
        variant === 'quiet' && styles.btnQuiet,
        pressed && { opacity: 0.85, transform: [{ scale: 0.985 }] },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <>
          {icon ? <Icon name={icon} size={20} color={fg} /> : null}
          <Text
            style={[
              styles.btnText,
              { color: fg },
              variant === 'quiet' && styles.btnQuietText,
            ]}
          >
            {label}
          </Text>
        </>
      )}
    </Pressable>
  );
}

/* ---------- Day dot: the expiry-day sticker ---------- */

const DAY_NAMES = { mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday', sun: 'Sunday' } as const;

export function DayDot({ date, size = 34, faded }: { date: ISODate; size?: number; faded?: boolean }) {
  const key = dayKey(date);
  const c = dayColors[key];
  return (
    <View
      accessible
      accessibilityLabel={DAY_NAMES[key]}
      style={[
        styles.dot,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: c.bg,
          borderWidth: Math.max(2, size * 0.06),
          // Yellow needs an edge to stay visible on light or yellow grounds.
          borderColor: key === 'tue' ? 'rgba(17,20,19,0.22)' : 'rgba(255,255,255,0.3)',
          opacity: faded ? 0.22 : 1,
        },
      ]}
    >
      {/* The sticker is a fixed size, so its label doesn't grow with the system font size. */}
      <Text maxFontSizeMultiplier={1} style={{ color: c.fg, fontFamily: fonts.heavy, fontSize: size * 0.3, letterSpacing: 0.2 }}>
        {key.toUpperCase()}
      </Text>
    </View>
  );
}

/* ---------- Screen scaffold ---------- */

type ScreenProps = {
  children: React.ReactNode;
  header?: React.ReactNode;
  footer?: React.ReactNode;
  scroll?: boolean;
  background?: string;
  edges?: Edge[];
  contentStyle?: StyleProp<ViewStyle>;
};

export function Screen({ children, header, footer, scroll = true, background = colors.ground, edges = ['top', 'bottom'], contentStyle }: ScreenProps) {
  return (
    <SafeAreaView edges={edges} style={{ flex: 1, backgroundColor: background }}>
      {header}
      {scroll ? (
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={[{ paddingHorizontal: gutter, paddingTop: 8, paddingBottom: 24 }, contentStyle]}
          keyboardShouldPersistTaps="handled"
        >
          {children}
        </ScrollView>
      ) : (
        <View style={[{ flex: 1 }, contentStyle]}>{children}</View>
      )}
      {footer ? <View style={styles.footer}>{footer}</View> : null}
    </SafeAreaView>
  );
}

/* ---------- Header with back + progress ---------- */

export function NavHeader({
  step,
  total,
  right,
  onBack,
  hideBack,
}: {
  step?: number;
  total?: number;
  right?: React.ReactNode;
  onBack?: () => void;
  hideBack?: boolean;
}) {
  return (
    <View style={styles.nav}>
      {hideBack ? (
        <View style={{ width: 44 }} />
      ) : (
        <IconButton icon="arrow-left" label="Back" onPress={onBack ?? (() => router.back())} />
      )}
      <View style={styles.prog} accessibilityLabel={step ? `Step ${step} of ${total}` : undefined}>
        {step && total
          ? Array.from({ length: total }, (_, i) => (
              <View key={i} style={[styles.progSeg, i < step && { backgroundColor: colors.ink }]} />
            ))
          : null}
      </View>
      <View style={{ minWidth: 44, alignItems: 'flex-end' }}>{right}</View>
    </View>
  );
}

export function IconButton({
  icon,
  label,
  onPress,
  color = colors.ink,
  background = 'transparent',
  size = 24,
}: {
  icon: IconName;
  label: string;
  onPress?: () => void;
  color?: string;
  background?: string;
  size?: number;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={6}
      style={({ pressed }) => [styles.iconBtn, { backgroundColor: background }, pressed && { opacity: 0.6 }]}
    >
      <Icon name={icon} size={size} color={color} />
    </Pressable>
  );
}

export function TextLink({ label, onPress, color = colors.ink2 }: { label: string; onPress: () => void; color?: string }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} hitSlop={10} style={{ paddingVertical: 10, paddingHorizontal: 4 }}>
      <Text style={{ fontFamily: fonts.semibold, fontSize: 16, color }}>{label}</Text>
    </Pressable>
  );
}

/* ---------- Selectable choice (chip, tile) ---------- */

export function Choice({
  selected,
  onPress,
  children,
  style,
  accessibilityLabel,
}: {
  selected: boolean;
  onPress: () => void;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({ pressed }) => [
        styles.choice,
        selected && styles.choiceOn,
        pressed && { opacity: 0.8 },
        style,
      ]}
    >
      {children}
    </Pressable>
  );
}

/* ---------- Form controls ---------- */

// On web, React Native's Switch takes its "on" thumb colour from a web-only prop.
const webThumb = Platform.OS === 'web' ? ({ activeThumbColor: '#FFFFFF' } as object) : {};

export function Toggle({ value, onValueChange, label }: { value: boolean; onValueChange: (v: boolean) => void; label: string }) {
  return (
    <Switch
      value={value}
      onValueChange={onValueChange}
      trackColor={{ true: colors.ink, false: '#B8BFBC' }}
      thumbColor="#FFFFFF"
      accessibilityLabel={label}
      {...webThumb}
    />
  );
}

/** Text field with the app's own focus state (no browser focus ring on web). */
export function Input({ style, onFocus, onBlur, ...rest }: TextInputProps) {
  const [focused, setFocused] = useState(false);
  return (
    <TextInput
      placeholderTextColor={colors.ink3}
      {...rest}
      onFocus={e => {
        setFocused(true);
        onFocus?.(e);
      }}
      onBlur={e => {
        setFocused(false);
        onBlur?.(e);
      }}
      style={[styles.input, focused && styles.inputFocused, Platform.OS === 'web' && ({ outlineStyle: 'none' } as object), style]}
    />
  );
}

/** A row of mutually exclusive options, like iOS's segmented control. */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: { key: T; label: string; icon?: IconName }[];
  value: T;
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <View style={styles.seg} accessibilityRole="radiogroup" accessibilityLabel={label}>
      {options.map(o => {
        const on = o.key === value;
        return (
          <Pressable
            key={o.key}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(o.key)}
            style={[styles.segBtn, on && styles.segOn]}
          >
            {o.icon ? <Icon name={o.icon} size={17} color={on ? colors.ink : colors.ink2} /> : null}
            <Text style={[styles.segText, on && { color: colors.ink }]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** A number with − and + buttons. */
export function Stepper({
  value,
  onChange,
  min = 1,
  max = 99,
  format = String,
  label,
}: {
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  format?: (v: number) => string;
  label: string;
}) {
  return (
    <View style={styles.stepper} accessibilityLabel={`${label}: ${format(value)}`}>
      <IconButton icon="minus" label={`Less ${label.toLowerCase()}`} onPress={() => onChange(Math.max(min, value - 1))} background={colors.sunk} />
      <Text style={styles.stepperValue}>{format(value)}</Text>
      <IconButton icon="plus" label={`More ${label.toLowerCase()}`} onPress={() => onChange(Math.min(max, value + 1))} background={colors.sunk} />
    </View>
  );
}

export function Card({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Note({ icon, children }: { icon: IconName; children: React.ReactNode }) {
  return (
    <View style={styles.note}>
      <Icon name={icon} size={20} />
      <View style={{ flex: 1 }}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  btn: {
    height: 56,
    borderRadius: radius.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 20,
  },
  btnOutline: { backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.line },
  btnQuiet: { height: 46, backgroundColor: 'transparent' },
  btnText: { fontFamily: fonts.bold, fontSize: 18 },
  btnQuietText: { fontFamily: fonts.semibold, fontSize: 17, textDecorationLine: 'underline' },
  dot: { alignItems: 'center', justifyContent: 'center', borderColor: 'rgba(255,255,255,0.3)' },
  footer: { paddingHorizontal: gutter, paddingTop: 10, paddingBottom: 12, gap: 6 },
  nav: { height: 56, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12 },
  prog: { flex: 1, flexDirection: 'row', gap: 6 },
  progSeg: { flex: 1, height: 5, borderRadius: 3, backgroundColor: '#D2D8D5' },
  iconBtn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  choice: {
    backgroundColor: colors.surface,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: colors.line,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  choiceOn: { borderColor: colors.ink, borderWidth: 2.5, paddingHorizontal: 13, paddingVertical: 11 },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line },
  input: {
    height: 56,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    paddingHorizontal: 16,
    fontFamily: fonts.regular,
    fontSize: 17,
    color: colors.ink,
  },
  inputFocused: { borderColor: colors.ink, borderWidth: 2, paddingHorizontal: 15.5 },
  seg: { flexDirection: 'row', backgroundColor: colors.sunk, borderRadius: 12, padding: 3 },
  segBtn: { flex: 1, minHeight: 40, borderRadius: 9, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 4 },
  segOn: { backgroundColor: '#FFFFFF', shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 3, shadowOffset: { width: 0, height: 1 }, elevation: 1 },
  segText: { fontFamily: fonts.semibold, fontSize: 15, color: colors.ink2 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  stepperValue: { minWidth: 64, textAlign: 'center', fontFamily: fonts.bold, fontSize: 17, color: colors.ink },
  note: { flexDirection: 'row', gap: 12, backgroundColor: colors.sunk, borderRadius: radius.md, padding: 14 },
});
