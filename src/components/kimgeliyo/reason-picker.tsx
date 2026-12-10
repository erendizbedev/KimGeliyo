import { FlatList, Pressable, StyleSheet, Text } from 'react-native';

import { ReasonBadge } from '@/components/kimgeliyo/icon';
import { PremiumTag } from '@/components/kimgeliyo/premium-lock';
import { Sheet } from '@/components/kimgeliyo/sheet';
import { Brand, BrandFonts } from '@/constants/brand';
import { isReasonLocked } from '@/lib/entitlements';
import { EVENT_REASONS } from '@/lib/event-reasons';

/**
 * Buluşma sebebi listesi: seçince kapanır.
 * Premium'a özel sebepler "Premium" etiketiyle görünür; ücretsiz kullanıcıda kilitlidir,
 * dokununca seçilmez, onLocked çağrılır (Premium penceresi açılır).
 */
export function ReasonPicker({
  visible,
  value,
  isPremium,
  onSelect,
  onLocked,
  onClose,
}: {
  visible: boolean;
  value: string | null;
  isPremium: boolean;
  onSelect: (key: string) => void;
  onLocked: (key: string) => void;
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
          const locked = isReasonLocked(item.key, isPremium);
          return (
            <Pressable
              testID={`sebep-${item.key}`}
              onPress={() => {
                if (locked) {
                  onClose();
                  onLocked(item.key);
                  return;
                }
                onSelect(item.key);
                onClose();
              }}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              accessibilityLabel={locked ? `${item.label}, Premium'a özel, kilitli` : item.label}
              style={({ pressed }) => [styles.row, on && styles.rowOn, pressed && !on && { backgroundColor: Brand.surfaceRaised }]}>
              <ReasonBadge reason={item.key} size={40} active={on} style={locked ? { opacity: 0.55 } : undefined} />
              <Text style={[styles.label, on && { color: Brand.black }, locked && { color: Brand.textMuted }]}>{item.label}</Text>
              {item.premium ? <PremiumTag locked={locked} dark={on} /> : null}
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
