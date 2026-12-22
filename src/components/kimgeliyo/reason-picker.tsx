import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/kimgeliyo/icon';
import { PremiumTag } from '@/components/kimgeliyo/premium-lock';
import { Sheet } from '@/components/kimgeliyo/sheet';
import { EtkinlikIkonu } from '@/components/sevdigim';
import { Brand, BrandFonts } from '@/constants/brand';
import { Yazi } from '@/constants/yazi';
import { ETKIN_OLCEK } from '@/lib/arayuz-olcegi';
import { isReasonLocked } from '@/lib/entitlements';
import { EVENT_REASONS } from '@/lib/event-reasons';
import { Bosluk, Ikon, Kose } from '@/constants/olcu';

/**
 * Etkinlik türü listesi: seçince kapanır.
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
        contentContainerStyle={styles.liste}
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
              style={({ pressed }) => [styles.row, on && styles.rowOn, pressed && styles.rowBasili]}>
              <EtkinlikIkonu reason={item.key} boyut={48} style={locked ? styles.soluk : undefined} />
              <Text style={[styles.label, locked && { color: Brand.textMuted }]} maxFontSizeMultiplier={1.15} numberOfLines={2}>
                {item.label}
              </Text>
              {item.premium ? <PremiumTag locked={locked} /> : null}
              {on ? (
                <View style={styles.check}>
                  <Icon name="check" size={Ikon.kucuk * ETKIN_OLCEK} strokeWidth={3.2} color={Brand.koyuYazi} />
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
  liste: { paddingHorizontal: Bosluk.b12, paddingBottom: Bosluk.b8, gap: Bosluk.b4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b14, minHeight: 60, paddingVertical: Bosluk.b6, paddingHorizontal: Bosluk.b10, borderRadius: Kose.k20, borderWidth: 2, borderColor: 'transparent' },
  // Formdaki tür kutusuyla aynı seçili görünüm: lavanta kenar + nane tik.
  rowOn: { borderColor: Brand.lavanta },
  rowBasili: { backgroundColor: Brand.surfaceRaised },
  soluk: { opacity: 0.55 },
  label: { flex: 1, fontFamily: BrandFonts.bold, fontSize: Yazi.kart, color: Brand.text },
  check: { width: 24, height: 24, borderRadius: Kose.k12, backgroundColor: Brand.nane, alignItems: 'center', justifyContent: 'center' },
});
