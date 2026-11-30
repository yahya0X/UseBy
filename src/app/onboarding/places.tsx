import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Button, Choice, Icon, NavHeader, Screen, Txt } from '@/components/ui';
import { PLACES, type Place } from '@/lib/shelfLife';
import { useStore } from '@/lib/store';
import { colors } from '@/theme';

export default function Places() {
  const { settings, updateSettings } = useStore();
  const selected = settings.places;

  const toggle = (key: Place) => {
    const next = selected.includes(key) ? selected.filter(p => p !== key) : [...selected, key];
    // Keep the original order: fridge, freezer, pantry.
    updateSettings({ places: PLACES.map(p => p.key).filter(k => next.includes(k)) });
  };

  return (
    <Screen
      header={<NavHeader step={2} total={4} />}
      footer={
        <Button
          label={selected.length ? 'Continue' : 'Pick at least one'}
          disabled={!selected.length}
          onPress={() => router.push('/onboarding/reminder')}
        />
      }
    >
      <Txt variant="display">Where do you keep food?</Txt>
      <Txt style={{ fontSize: 17, marginTop: 8, marginBottom: 22 }}>Each place gets its own list. You can change this later.</Txt>
      <View style={{ gap: 10 }}>
        {PLACES.map(p => {
          const on = selected.includes(p.key);
          return (
            <Choice key={p.key} selected={on} onPress={() => toggle(p.key)} style={styles.tile} accessibilityLabel={p.label}>
              <View style={styles.pic}>
                <Icon name={p.icon as never} size={26} />
              </View>
              <View style={{ flex: 1 }}>
                <Txt variant="heading" style={{ fontSize: 18 }}>
                  {p.label}
                </Txt>
                <Txt variant="small">{p.hint}</Txt>
              </View>
              <View style={[styles.tick, on && styles.tickOn]}>
                {on ? <Icon name="check" size={18} color="#FFFFFF" /> : null}
              </View>
            </Choice>
          );
        })}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  tile: { flexDirection: 'row', alignItems: 'center', gap: 14, borderRadius: 20, padding: 16 },
  pic: { width: 48, height: 48, borderRadius: 14, backgroundColor: colors.sunk, alignItems: 'center', justifyContent: 'center' },
  tick: { width: 28, height: 28, borderRadius: 8, borderWidth: 2, borderColor: '#9AA29F', alignItems: 'center', justifyContent: 'center' },
  tickOn: { backgroundColor: colors.ink, borderColor: colors.ink },
});
