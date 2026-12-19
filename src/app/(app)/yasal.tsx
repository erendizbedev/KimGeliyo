import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppHeader, Screen } from '@/components/drawer/brand-ui';
import { Icon } from '@/components/kimgeliyo/icon';
import { ICONS, type IconName } from '@/components/kimgeliyo/icon-data';
import { SiteYazisi } from '@/components/kimgeliyo/sayfa-ui';
import { Dugme } from '@/components/ui/dugme';
import { Brand, BrandFonts, TOUCH_MIN } from '@/constants/brand';
import { Yazi } from '@/constants/yazi';
import { LEGAL_CONTACT, LEGAL_DRAFT, LEGAL_SECTIONS, type LegalSection } from '@/lib/legal';
import { Bosluk, Kose } from '@/constants/olcu';

const iconOf = (n: string): IconName => (n in ICONS ? (n as IconName) : 'file-text');
/** Tasarımdaki sıra: koşullar, gizlilik, KVKK, kullanıcılar arası, sorumluluk reddi, iletişim. */
const SIRA = ['kosullar', 'gizlilik', 'kvkk', 'kullanicilar-arasi', 'sorumluluk-reddi', 'iletisim'];
const sira = (id: string) => (SIRA.includes(id) ? SIRA.indexOf(id) : SIRA.length);
const BOLUMLER = [...LEGAL_SECTIONS].sort((a, b) => sira(a.id) - sira(b.id));
/** Bir okuma sayfasına sığan yaklaşık karakter (kaydırmasız okuma, 360x800). */
const SAYFA_KARAKTER = 620;

/** Metni paragraflara açar ve sayfalara böler. */
function sayfala(s: LegalSection): string[][] {
  const parcalar = [s.summary, ...s.blocks.flatMap((b) => (typeof b === 'string' ? [b] : b.list.map((li) => `• ${li}`)))];
  const sayfalar: string[][] = [[]];
  let uzunluk = 0;
  for (const p of parcalar) {
    const son = sayfalar[sayfalar.length - 1];
    if (son.length && uzunluk + p.length > SAYFA_KARAKTER) {
      sayfalar.push([p]);
      uzunluk = p.length;
    } else {
      son.push(p);
      uzunluk += p.length;
    }
  }
  return sayfalar;
}

/** Yasal metinler (tasarım yeni-1 / 20): 6 satırlık liste; satıra dokununca sayfa sayfa okuma. */
export default function YasalScreen() {
  const [openId, setOpenId] = useState<string | null>(null);
  const [sayfa, setSayfa] = useState(0);
  const acik = BOLUMLER.find((s) => s.id === openId) ?? null;
  const sayfalar = useMemo(() => (acik ? sayfala(acik) : []), [acik]);
  const ac = (id: string | null) => {
    setOpenId(id);
    setSayfa(0);
  };

  if (acik) {
    const toplam = sayfalar.length;
    return (
      <Screen
        header={<AppHeader />}
        footer={
          <>
            <View style={styles.sayfalama}>
              <Dugme etiket="Önceki" tur="ikinci" yukseklik={48} kapali={sayfa === 0} onPress={() => setSayfa(sayfa - 1)} style={{ flex: 1 }} testID="yasal-onceki" />
              <Text style={styles.sayfaNo}>
                Sayfa {sayfa + 1}/{toplam}
              </Text>
              <Dugme etiket="Sonraki" tur="ikinci" yukseklik={48} kapali={sayfa >= toplam - 1} onPress={() => setSayfa(sayfa + 1)} style={{ flex: 1 }} testID="yasal-sonraki" />
            </View>
            <SiteYazisi />
          </>
        }>
        <Pressable testID="yasal-liste" onPress={() => ac(null)} accessibilityRole="button" style={styles.geriBag} hitSlop={8}>
          <Icon name="chevron-left" size={18} color={Brand.yellow} />
          <Text style={styles.geriBagYazi}>Yasal metinler</Text>
        </Pressable>
        <Text style={styles.okuBaslik} accessibilityRole="header" numberOfLines={2} maxFontSizeMultiplier={1.15}>
          {acik.title}
        </Text>
        {(sayfalar[sayfa] ?? []).map((p, i) => (
          <Text key={i} style={styles.okuMetin}>
            {p}
          </Text>
        ))}
      </Screen>
    );
  }

  return (
    <Screen sigdir header={<AppHeader />} footer={<SiteYazisi />}>
      <Text style={styles.title} accessibilityRole="header" maxFontSizeMultiplier={1.15}>
        Yasal metinler
      </Text>
      <Text style={styles.alt}>Son güncelleme: {LEGAL_CONTACT.updatedAt}</Text>
      <View style={styles.card}>
        {BOLUMLER.map((s, i) => (
          <Pressable
            key={s.id}
            testID={`yasal-${s.id}`}
            onPress={() => ac(s.id)}
            accessibilityRole="button"
            style={({ pressed }) => [styles.row, i > 0 && styles.rowLine, pressed && { opacity: 0.75 }]}>
            <Icon name={iconOf(s.icon)} size={20} color={Brand.textMuted} />
            <Text style={styles.rowText} numberOfLines={1}>
              {s.title}
            </Text>
            <Icon name="chevron-right" size={18} color={Brand.textFaint} />
          </Pressable>
        ))}
      </View>
      <View style={styles.ipucu}>
        <Icon name="book-open" size={18} color={Brand.textFaint} />
        <Text style={styles.ipucuYazi}>Metne dokun, sayfa sayfa oku.</Text>
      </View>
      {LEGAL_DRAFT ? (
        <Text style={styles.ipucuYazi} testID="yasal-taslak">
          Taslak metin. Yayından önce bir hukukçuya kontrol ettirilecek.
        </Text>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { fontFamily: BrandFonts.display, fontSize: Yazi.baslik, lineHeight: 38, letterSpacing: 0.3, color: Brand.text },
  alt: { fontFamily: BrandFonts.body, fontSize: Yazi.kucuk + 1, color: Brand.textMuted, marginTop: Bosluk.b6 },
  card: { marginTop: Bosluk.b20, backgroundColor: Brand.surface, borderRadius: Kose.k20, paddingHorizontal: Bosluk.b16 },
  row: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: Bosluk.b14 },
  rowLine: { borderTopWidth: 1, borderTopColor: Brand.line },
  rowText: { flex: 1, fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.metin + 1, color: Brand.text },
  ipucu: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b10, marginTop: Bosluk.b16, marginBottom: Bosluk.b8 },
  ipucuYazi: { flexShrink: 1, fontFamily: BrandFonts.body, fontSize: Yazi.kucuk + 1, lineHeight: 18, color: Brand.textFaint },
  geriBag: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b4, minHeight: TOUCH_MIN, alignSelf: 'flex-start' },
  geriBagYazi: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.metin, color: Brand.yellow },
  okuBaslik: { fontFamily: BrandFonts.display, fontSize: Yazi.sayac, lineHeight: 34, color: Brand.text, marginBottom: Bosluk.b12 },
  okuMetin: { fontFamily: BrandFonts.body, fontSize: Yazi.metin + 1, lineHeight: 22, color: Brand.text, marginBottom: Bosluk.b10 },
  sayfalama: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b12 },
  sayfaNo: { fontFamily: BrandFonts.body, fontSize: Yazi.kucuk + 1, color: Brand.textMuted },
});
