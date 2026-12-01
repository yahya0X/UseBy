import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { colors, fonts } from '@/theme';
import { Icon, type IconName } from './ui';

type Tab = 'home' | 'shopping';

function TabButton({ icon, label, active, onPress, badge }: { icon: IconName; label: string; active: boolean; onPress: () => void; badge?: number }) {
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      accessibilityLabel={badge ? `${label}, ${badge} items` : label}
      onPress={onPress}
      style={styles.tab}
    >
      <View>
        <Icon name={icon} size={26} color={active ? colors.ink : colors.ink3} />
        {badge ? (
          <View style={styles.badge}>
            <Text style={styles.badgeText} maxFontSizeMultiplier={1.2}>{badge > 99 ? '99+' : badge}</Text>
          </View>
        ) : null}
      </View>
      <Text style={[styles.label, active && { color: colors.ink }]} maxFontSizeMultiplier={1.3}>{label}</Text>
    </Pressable>
  );
}

export function BottomBar({ active, shoppingCount }: { active: Tab; shoppingCount?: number }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 10) }]} accessibilityRole="tablist">
      <TabButton
        icon={active === 'home' ? 'calendar-check' : 'calendar-check-outline'}
        label="Use soon"
        active={active === 'home'}
        onPress={() => active !== 'home' && router.replace('/')}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Add food"
        onPress={() => router.push('/add/scan')}
        style={({ pressed }) => [styles.add, pressed && { transform: [{ scale: 0.95 }] }]}
      >
        <Icon name="plus" size={30} color="#FFFFFF" />
      </Pressable>
      <TabButton
        icon={active === 'shopping' ? 'cart' : 'cart-outline'}
        label="Shopping"
        active={active === 'shopping'}
        badge={shoppingCount}
        onPress={() => active !== 'shopping' && router.replace('/shopping')}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    paddingTop: 8,
  },
  tab: { alignItems: 'center', gap: 2, minWidth: 90, paddingVertical: 2 },
  label: { fontFamily: fonts.semibold, fontSize: 12, color: colors.ink3 },
  add: {
    width: 62,
    height: 62,
    borderRadius: 31,
    backgroundColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -28,
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 5 },
    elevation: 6,
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -10,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 4,
    backgroundColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { color: '#FFFFFF', fontFamily: fonts.bold, fontSize: 11 },
});
