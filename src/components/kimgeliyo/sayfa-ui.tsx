import { Children, Fragment, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/kimgeliyo/icon';

import { Brand, BrandFonts } from '@/constants/brand';
import { Yazi } from '@/constants/yazi';
import { Bosluk, Kose } from '@/constants/olcu';

/**
 * Alt menülü sekmelerin ortak sayfa parçaları (tasarım 21 / 25, ana sayfa dili):
 * büyük Anton başlık, gri bölüm etiketi ve satırları çizgiyle ayrılan yuvarlak kart.
 */
export function SayfaBasligi({ children, alt }: { children: string; /** Yeni-1: büyük başlık ve altında gri tek satır (Etkinlikler, Arkadaşlar). */ alt?: string }) {
  // Ana sayfadaki "Merhaba …," selamıyla aynı yazı.
  if (alt !== undefined) {
    return (
      <View style={styles.yeniBaslik}>
        <Text style={styles.titleBuyuk} maxFontSizeMultiplier={1.15} accessibilityRole="header">
          {children}
        </Text>
        <Text style={styles.titleAlt} numberOfLines={1}>
          {alt}
        </Text>
      </View>
    );
  }
  return (
    <Text style={styles.title} maxFontSizeMultiplier={1.15} accessibilityRole="header">
      {children}
    </Text>
  );
}

/** Bölüm etiketi; `right` sağda küçük bilgi ("2 bekliyor"). */
export function BolumBasligi({ children, right }: { children: string; right?: string }) {
  return (
    <View style={styles.group}>
      <Text style={styles.groupText} maxFontSizeMultiplier={1.15} numberOfLines={1}>
        {children}
      </Text>
      {right ? (
        <Text style={styles.groupRight} maxFontSizeMultiplier={1.15} numberOfLines={1}>
          {right}
        </Text>
      ) : null}
    </View>
  );
}

/** Yuvarlak yüzey kart; içindeki satırların arasına ince çizgi koyar. */
export function ListeKarti({ children, testID }: { children: ReactNode; testID?: string }) {
  const rows = Children.toArray(children);
  if (!rows.length) return null;
  return (
    <View style={styles.card} testID={testID}>
      {rows.map((row, i) => (
        <Fragment key={i}>
          {i ? <View style={styles.divider} /> : null}
          {row}
        </Fragment>
      ))}
    </View>
  );
}

/** Kaydırmasız listelerde sayfa geçişi: "‹ 1 / 3 ›" (yeni-1; yalnız birden çok sayfa varsa çizilir). */
export function Sayfalayici({ sayfa, toplam, onChange, testID }: { sayfa: number; toplam: number; onChange: (s: number) => void; testID?: string }) {
  if (toplam <= 1) return null;
  const once = sayfa > 0;
  const sonra = sayfa < toplam - 1;
  return (
    <View style={styles.sayfalar} testID={testID}>
      <Pressable onPress={() => onChange(sayfa - 1)} disabled={!once} accessibilityRole="button" accessibilityLabel="Önceki sayfa" testID={testID ? `${testID}-onceki` : undefined} style={styles.sayfaBtn}>
        <Icon name="chevron-left" size={18} color={once ? Brand.text : Brand.textFaint} />
      </Pressable>
      <Text style={styles.sayfaYazi}>
        {sayfa + 1} / {toplam}
      </Text>
      <Pressable onPress={() => onChange(sayfa + 1)} disabled={!sonra} accessibilityRole="button" accessibilityLabel="Sonraki sayfa" testID={testID ? `${testID}-sonraki` : undefined} style={styles.sayfaBtn}>
        <Icon name="chevron-right" size={18} color={sonra ? Brand.text : Brand.textFaint} />
      </Pressable>
    </View>
  );
}

/** Köşedeki küçük "kimgeliyo.com" (yeni-1 tasarımı: her ekranın sağ alt köşesi). */
export function SiteYazisi() {
  return (
    <Text style={styles.site} maxFontSizeMultiplier={1.1} accessibilityElementsHidden importantForAccessibility="no">
      kimgeliyo.com
    </Text>
  );
}

const styles = StyleSheet.create({
  sayfalar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Bosluk.b12, marginTop: Bosluk.b6 },
  sayfaBtn: { width: 44, height: 36, alignItems: 'center', justifyContent: 'center' },
  sayfaYazi: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.kucuk, color: Brand.textMuted },
  site: { alignSelf: 'flex-end', fontFamily: BrandFonts.body, fontSize: Yazi.etiket, letterSpacing: 0.6, color: Brand.textFaint, marginTop: Bosluk.b6 },
  yeniBaslik: { marginTop: Bosluk.b16 },
  titleBuyuk: { fontFamily: BrandFonts.display, fontSize: Yazi.dev, lineHeight: 48, letterSpacing: 0.3, color: Brand.text },
  titleAlt: { fontFamily: BrandFonts.body, fontSize: Yazi.kart, color: Brand.textMuted, marginTop: Bosluk.b2 },
  title: { fontFamily: BrandFonts.display, fontSize: Yazi.baslik, lineHeight: 38, letterSpacing: 0.3, color: Brand.text },
  group: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Bosluk.b8, marginTop: Bosluk.b24, marginBottom: Bosluk.b10, marginHorizontal: Bosluk.b2 },
  groupText: { flexShrink: 1, fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kucuk, letterSpacing: 0.4, color: Brand.textMuted },
  groupRight: { fontFamily: BrandFonts.body, fontSize: Yazi.kucuk, color: Brand.textMuted },
  card: { borderRadius: Kose.k16, borderWidth: 1.5, borderColor: Brand.line, backgroundColor: Brand.surface, overflow: 'hidden' },
  divider: { height: 1, backgroundColor: Brand.line, marginHorizontal: Bosluk.b14 },
});
