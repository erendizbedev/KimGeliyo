import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon, ReasonBadge } from '@/components/kimgeliyo/icon';
import { PremiumTag } from '@/components/kimgeliyo/premium-lock';
import { Sheet } from '@/components/kimgeliyo/sheet';
import { Brand, BrandFonts } from '@/constants/brand';
import { Yazi, YaziSatir } from '@/constants/yazi';
import { isReasonLocked } from '@/lib/entitlements';
import { EVENT_REASONS } from '@/lib/event-reasons';
import { Bosluk, Kose } from '@/constants/olcu';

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
        contentContainerStyle={{ paddingHorizontal: Bosluk.b12, paddingBottom: Bosluk.b8, gap: Bosluk.b4 }}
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
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              accessibilityLabel={locked ? `${item.label}, Premium'a özel, kilitli` : item.label}
              style={({ pressed }) => [styles.row, on && styles.rowOn, pressed && !on && { backgroundColor: Brand.surfaceRaised }]}>
              <ReasonBadge reason={item.key} size={50} active={on} style={locked ? { opacity: 0.55 } : undefined} />
              <Text style={[styles.label, on && { color: Brand.black }, locked && { color: Brand.textMuted }]} maxFontSizeMultiplier={1.15} numberOfLines={1}>{item.label}</Text>
              {item.premium ? <PremiumTag locked={locked} dark={on} /> : null}
              {on ? (
                <View style={styles.check}>
                  <Icon name="check" size={14} strokeWidth={2.8} color={Brand.yellow} />
                </View>
              ) : null}
            </Pressable>
          );
        }}
      />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b14, minHeight: 62, paddingVertical: Bosluk.b6, paddingHorizontal: Bosluk.b10, borderRadius: Kose.k16 },
  rowOn: { backgroundColor: Brand.yellow },
  label: { flex: 1, fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.vurgu, lineHeight: YaziSatir.vurgu, letterSpacing: 0.15, color: Brand.text },
  check: { width: 24, height: 24, borderRadius: Kose.k12, backgroundColor: Brand.black, alignItems: 'center', justifyContent: 'center' },
});
