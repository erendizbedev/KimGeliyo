import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { InviteCard, InviteCardOption } from '@/components/kimgeliyo/invite-card';
import { Sheet, SheetButton } from '@/components/kimgeliyo/sheet';
import { CizgiDugme } from '@/components/sevdigim';
import { Brand, BrandFonts } from '@/constants/brand';
import { Yazi } from '@/constants/yazi';
import { cardsForReason, findCard, type CardTextInput } from '@/lib/invite-cards';
import { Bosluk, SAYFA_KENAR } from '@/constants/olcu';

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
      <ScrollView contentContainerStyle={styles.liste}>
        <Text style={styles.body} maxFontSizeMultiplier={1.3}>
          Her davetliye, üstünde kendi adı yazan bir kart gider. Önizlemede ilk davetlinin adı görünür.
        </Text>
        {current ? (
          <InviteCard template={current} text={sample} />
        ) : null}
        {/* Tek kart seçiliyken küçük kopyası tekrar gösterilmez. */}
        {cards.length > 1 || !current ? (
          <View style={styles.grid} accessibilityRole="radiogroup">
            {cards.map((c) => (
              <InviteCardOption key={c.id} template={c} text={sample} selected={c.id === value} onPress={() => onSelect(c.id)} />
            ))}
          </View>
        ) : null}
        {value ? <CizgiDugme etiket="Kart kullanma" yukseklik={52} onPress={() => onSelect(null)} /> : null}
      </ScrollView>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  liste: { paddingHorizontal: SAYFA_KENAR, paddingBottom: Bosluk.b8, gap: Bosluk.b14 },
  body: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, lineHeight: 20, color: Brand.textMuted },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: Bosluk.b10 },
});
