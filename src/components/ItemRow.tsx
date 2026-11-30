import React, { useEffect, useRef, useState } from 'react';
import { Animated, PanResponder, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fonts } from '@/theme';
import { daysBetween, formatShort, type ISODate } from '@/lib/dates';
import { expiredMessage, openedAgo } from '@/lib/describe';
import { PLACES, canFreeze } from '@/lib/shelfLife';
import type { Item } from '@/lib/store';
import { DayDot, Icon, type IconName } from './ui';

const SWIPE = 96; // how far to drag before the action fires

function Action({ icon, label, onPress, tint, bg, a11y }: { icon: IconName; label: string; onPress: () => void; tint: string; bg: string; a11y: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a11y}
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => [styles.action, { backgroundColor: bg }, pressed && { opacity: 0.6 }]}
    >
      <Icon name={icon} size={19} color={tint} />
      <Text style={[styles.actionText, { color: tint }]}>{label}</Text>
    </Pressable>
  );
}

export function ItemRow({
  item,
  today,
  onPress,
  onLongPress,
  onUsed,
  onTossed,
  onFreeze,
  showDate,
}: {
  item: Item;
  today: ISODate;
  onPress: () => void;
  onLongPress?: () => void;
  onUsed: () => void;
  onTossed: () => void;
  /** Shown only for food about to go off that freezes well. */
  onFreeze?: () => void;
  showDate?: boolean;
}) {
  const place = PLACES.find(p => p.key === item.place)?.label ?? '';
  const expired = expiredMessage(item, today);
  const daysLeft = daysBetween(today, item.expiresOn);
  const suggestFreeze =
    !!onFreeze && !expired && daysLeft <= 2 && item.place !== 'freezer' && canFreeze(item.name, item.category);

  const meta = [
    showDate ? formatShort(item.expiresOn) : null,
    item.expiryReason === 'thawed' ? 'Thawed' : place,
    item.openedOn && item.place !== 'freezer' ? openedAgo(item.openedOn, today) : null,
    item.count > 1 ? `×${item.count}` : item.quantity,
  ]
    .filter(Boolean)
    .join(' · ');

  // Swipe right = used, swipe left = threw out. Callbacks live in a ref so the
  // gesture handler never goes stale mid-drag.
  const actions = useRef({ onUsed, onTossed });
  // A drag must not also count as a tap on the row (browsers send the click anyway).
  const dragging = useRef(false);
  useEffect(() => {
    actions.current = { onUsed, onTossed };
  });
  const [dx] = useState(() => new Animated.Value(0));
  // `actions.current` is only read inside the gesture callbacks (after render),
  // never during render; the compiler check can't see through the closures.
  // eslint-disable-next-line react-hooks/refs
  const [pan] = useState(() =>
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 12 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
      onPanResponderGrant: () => {
        dragging.current = true;
      },
      onPanResponderMove: (_, g) => dx.setValue(g.dx),
      onPanResponderRelease: (_, g) => {
        setTimeout(() => {
          dragging.current = false;
        }, 350);
        const done = (dir: 1 | -1, run: () => void) =>
          Animated.timing(dx, { toValue: dir * 420, duration: 160, useNativeDriver: false }).start(() => {
            run();
            dx.setValue(0);
          });
        if (g.dx > SWIPE) done(1, actions.current.onUsed);
        else if (g.dx < -SWIPE) done(-1, actions.current.onTossed);
        else Animated.spring(dx, { toValue: 0, useNativeDriver: false }).start();
      },
      onPanResponderTerminate: () => {
        dragging.current = false;
        Animated.spring(dx, { toValue: 0, useNativeDriver: false }).start();
      },
    }),
  );
  const usedOpacity = dx.interpolate({ inputRange: [0, 40], outputRange: [0, 1], extrapolate: 'clamp' });
  const tossOpacity = dx.interpolate({ inputRange: [-40, 0], outputRange: [1, 0], extrapolate: 'clamp' });

  return (
    <View style={styles.wrap}>
      {/* Revealed while swiping */}
      <Animated.View style={[styles.under, styles.underUsed, { opacity: usedOpacity }]} pointerEvents="none">
        <Icon name="silverware-fork-knife" size={22} color="#FFFFFF" />
        <Text style={styles.underText}>{item.count > 1 ? 'Used one' : 'Used'}</Text>
      </Animated.View>
      <Animated.View style={[styles.under, styles.underToss, { opacity: tossOpacity }]} pointerEvents="none">
        <Text style={styles.underText}>Threw out</Text>
        <Icon name="trash-can-outline" size={22} color="#FFFFFF" />
      </Animated.View>

      <Animated.View
        {...pan.panHandlers}
        style={[styles.row, expired?.tone === 'danger' && styles.danger, expired?.tone === 'warn' && styles.warn, { transform: [{ translateX: dx }] }]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${item.name}, details`}
          accessibilityHint="Long press to change the date quickly"
          onPress={() => !dragging.current && onPress()}
          onLongPress={() => !dragging.current && onLongPress?.()}
          delayLongPress={350}
          style={({ pressed }) => [styles.main, pressed && { opacity: 0.6 }]}
        >
          <DayDot date={item.expiresOn} size={34} />
          <View style={{ flex: 1 }}>
            <Text style={styles.name} numberOfLines={1}>
              {item.name}
            </Text>
            <Text
              style={[
                styles.meta,
                expired && { color: expired.tone === 'danger' ? colors.danger : colors.warnInk, fontFamily: fonts.semibold },
              ]}
              numberOfLines={1}
            >
              {expired ? expired.short : meta}
            </Text>
          </View>
        </Pressable>
        {suggestFreeze ? (
          <Action icon="snowflake" label="Freeze" onPress={onFreeze!} tint="#1F5FD6" bg="#E3ECFA" a11y={`Freeze ${item.name}`} />
        ) : null}
        <Action
          icon="silverware-fork-knife"
          label="Used"
          onPress={onUsed}
          tint={colors.ink}
          bg={colors.sunk}
          a11y={item.count > 1 ? `Used one ${item.name}` : `Used ${item.name}`}
        />
        <Action icon="trash-can-outline" label="Tossed" onPress={onTossed} tint={colors.ink} bg={colors.sunk} a11y={`Threw out ${item.name}`} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'relative' },
  under: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 18,
  },
  underUsed: { backgroundColor: colors.ok, justifyContent: 'flex-start' },
  underToss: { backgroundColor: colors.danger, justifyContent: 'flex-end' },
  underText: { color: '#FFFFFF', fontFamily: fonts.bold, fontSize: 15 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
    paddingRight: 8,
  },
  main: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingLeft: 12 },
  danger: { borderColor: '#F1B5AE', backgroundColor: '#FFF8F7' },
  warn: { borderColor: '#EBCF7A', backgroundColor: '#FFFBEC' },
  name: { fontFamily: fonts.bold, fontSize: 16, color: colors.ink },
  meta: { fontFamily: fonts.regular, fontSize: 13.5, color: colors.ink2, marginTop: 1 },
  action: { width: 50, height: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center', gap: 1 },
  actionText: { fontFamily: fonts.semibold, fontSize: 11 },
});
