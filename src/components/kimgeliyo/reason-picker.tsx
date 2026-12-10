import { FlatList, Pressable, StyleSheet, Text } from 'react-native';

import { ReasonBadge } from '@/components/kimgeliyo/icon';
import { Sheet } from '@/components/kimgeliyo/sheet';
import { Brand, BrandFonts } from '@/constants/brand';
import { EVENT_REASONS } from '@/lib/event-reasons';

/** Buluşma sebebi listesi: seçince kapanır. */
export function ReasonPicker({
  visible,
  value,
  onSelect,
  onClose,
}: {
  visible: boolean;
  value: string | null;
  onSelect: (key: string) => void;
  onClose: () => void;
}) {
  return (
    <Sheet visible={visible} title="Ne için buluşuyoruz?" onClose={onClose} tall>
      <FlatList
        data={EVENT_REASONS}
        keyExtractor={(r) => r.key}
        contentContainerStyle={{ paddingHorizontal: 12, paddingBottom: 8 }}
        renderItem={({ item }) => {
          const on = item.key === value;
          return (
            <Pressable
              onPress={() => {
                onSelect(item.key);
                onClose();
              }}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              style={({ pressed }) => [styles.row, on && styles.rowOn, pressed && !on && { backgroundColor: Brand.surfaceRaised }]}>
              <ReasonBadge reason={item.key} size={40} active={on} />
              <Text style={[styles.label, on && { color: Brand.black }]}>{item.label}</Text>
              {on ? <Text style={styles.check}>✓</Text> : null}
            </Pressable>
          );
        }}
      />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 56, paddingHorizontal: 12, borderRadius: 14 },
  rowOn: { backgroundColor: Brand.yellow },
  label: { flex: 1, fontFamily: BrandFonts.bodyMedium, fontSize: 17, color: Brand.text },
  check: { fontFamily: BrandFonts.bodySemiBold, fontSize: 18, color: Brand.black },
});
