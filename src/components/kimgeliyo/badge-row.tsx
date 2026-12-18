import { StyleSheet, Text, View } from 'react-native';

import { BadgeIcon } from '@/components/kimgeliyo/badge-icon';
import { Brand, BrandFonts } from '@/constants/brand';
import { Yazi, YaziSatir } from '@/constants/yazi';
import { BADGES, type BadgeRule } from '@/lib/badges';
import { Bosluk } from '@/constants/olcu';

/** Madalyonun boyu (dp). Rozetin genişliği bundan büyük tutulur ki adlar rahat kırılsın. */
const MADALYON = 46;

/**
 * Profilde rozet sırası (renkli madalyonlar): hakkında yazısının hemen altında durur.
 * Bütün rozetler görünür; alınanlar renkli, alınmayanlar gri ve kilitli. Hangi rozetin
 * alındığını sunucu söyler (earned). Her rozetin genişliği sabit ve aralarında boşluk var;
 * adlar en çok iki satıra kırılır, yan yana iki ad birbirine değmez. Dar ekranda sıra alta kayar.
 */
export function BadgeRow({ earned, testID = 'rozet-sirasi' }: { earned: readonly BadgeRule[]; testID?: string }) {
  const keys = new Set(earned.map((b) => b.key));
  // Katalogda olmayan (sunucuya sonradan eklenen) rozetler de gösterilir.
  const all = [...BADGES, ...earned.filter((b) => !BADGES.some((x) => x.key === b.key))];
  return (
    <View style={styles.row} testID={testID}>
      {all.map((b) => {
        const on = keys.has(b.key);
        return (
          <View key={b.key} style={styles.item} accessible accessibilityLabel={`${b.name} rozeti: ${on ? 'alındı' : 'henüz alınmadı'}`}>
            <BadgeIcon badgeKey={b.key} earned={on} size={MADALYON} />
            <Text style={[styles.name, !on && styles.nameOff]} numberOfLines={2} maxFontSizeMultiplier={1.2}>
              {b.name}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  // columnGap 10: ölçekten (ARAYUZ_OLCEGI) sonra da 8 dp'nin altına inmez.
  row: { flexDirection: 'row', flexWrap: 'wrap', columnGap: Bosluk.b10, rowGap: Bosluk.b12, marginTop: Bosluk.b12 },
  item: { width: 68, alignItems: 'center', gap: Bosluk.b6 },
  name: { width: '100%', fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.kucuk, lineHeight: YaziSatir.kucuk, color: Brand.text, textAlign: 'center' },
  nameOff: { color: Brand.textMuted },
});
