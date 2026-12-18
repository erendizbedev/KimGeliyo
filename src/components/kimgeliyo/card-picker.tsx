import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { InviteCard, InviteCardOption } from '@/components/kimgeliyo/invite-card';
import { Sheet, SheetButton } from '@/components/kimgeliyo/sheet';
import { Brand, BrandFonts } from '@/constants/brand';
import { Yazi, YaziSatir } from '@/constants/yazi';
import { cardsForReason, findCard, type CardTextInput } from '@/lib/invite-cards';
import { Bosluk } from '@/constants/olcu';

/** Premium davet kartı seçici: sebebin kartları, seçilen kart büyük önizlemeyle. */
export function CardPicker({
  visible,
  reason,
  value,
  sample,
  onSelect,
  onClose,
}: {
  visible: boolean;
  reason: string | null;
  value: string | null;
  /** Önizlemede kullanılacak davetli adı, başlık, tarih */
  sample: CardTextInput;
  onSelect: (cardId: string | null) => void;
  onClose: () => void;
}) {
  const cards = cardsForReason(reason);
  const current = findCard(value);
  return (
    <Sheet visible={visible} title="Davet kartını seç" onClose={onClose} tall footer={<SheetButton label="Tamam" onPress={onClose} />}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: Bosluk.b20, paddingBottom: Bosluk.b8 }}>
        <Text style={styles.body}>Her davetliye kendi adının yazdığı bir kart gider. Önizleme ilk davetlinin adıyla.</Text>
        {current ? (
          <View style={{ marginTop: Bosluk.b14 }}>
            <InviteCard template={current} text={sample} />
          </View>
        ) : null}
        <View style={styles.grid} accessibilityRole="radiogroup">
          {cards.map((c) => (
            <InviteCardOption key={c.id} template={c} text={sample} selected={c.id === value} onPress={() => onSelect(c.id)} />
          ))}
        </View>
        {value ? (
          <Text style={styles.clear} onPress={() => onSelect(null)} accessibilityRole="button">
            Kart kullanma
          </Text>
        ) : null}
      </ScrollView>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  body: { fontFamily: BrandFonts.body, fontSize: Yazi.govde, lineHeight: YaziSatir.govde, color: Brand.textMuted },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: Bosluk.b10, marginTop: Bosluk.b16 },
  clear: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.govde, color: Brand.textMuted, textAlign: 'center', paddingVertical: Bosluk.b14 },
});
