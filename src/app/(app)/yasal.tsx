import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppHeader, Screen } from '@/components/drawer/brand-ui';
import { Icon } from '@/components/kimgeliyo/icon';
import { ICONS, type IconName } from '@/components/kimgeliyo/icon-data';
import { SiteYazisi } from '@/components/kimgeliyo/sayfa-ui';
import { SagOk } from '@/components/drawer/sevdigim-ikon';
import { CizgiDugme, IkonKutu, SayfaBasligi } from '@/components/sevdigim';
import { Brand, BrandFonts, TOUCH_MIN, type PastelTon } from '@/constants/brand';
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
const TONLAR: PastelTon[] = ['lavanta', 'seftali', 'nane', 'pembe', 'mavi'];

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
              <CizgiDugme etiket="Önceki" yukseklik={48} kapali={sayfa === 0} onPress={() => setSayfa(sayfa - 1)} style={{ flex: 1 }} testID="yasal-onceki" />
              <Text style={styles.sayfaNo}>
                Sayfa {sayfa + 1}/{toplam}
              </Text>
              <CizgiDugme etiket="Sonraki" yukseklik={48} kapali={sayfa >= toplam - 1} onPress={() => setSayfa(sayfa + 1)} style={{ flex: 1 }} testID="yasal-sonraki" />
            </View>
            <SiteYazisi />
          </>
        }>
        <Pressable testID="yasal-liste" onPress={() => ac(null)} accessibilityRole="button" accessibilityLabel="Yasal metinler listesine dön" style={styles.geriBag} hitSlop={8}>
          <Icon name="chevron-left" size={18} color={Brand.lavanta} />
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
    <Screen header={<AppHeader />}>
      <SayfaBasligi baslik="Yasal metinler" alt={`Son güncelleme: ${LEGAL_CONTACT.updatedAt}`} />
      <View style={styles.liste}>
        {BOLUMLER.map((s, i) => (
          <Pressable
            key={s.id}
            testID={`yasal-${s.id}`}
            onPress={() => ac(s.id)}
            accessibilityRole="button"
            accessibilityLabel={s.title}
            style={({ pressed }) => [styles.row, pressed && { backgroundColor: Brand.surfaceRaised }]}>
            <IkonKutu ikon={iconOf(s.icon)} ton={TONLAR[i % TONLAR.length]} boyut={44} />
            <Text style={styles.rowText} numberOfLines={2}>
              {s.title}
            </Text>
            <SagOk />
          </Pressable>
        ))}
      </View>
      <View style={styles.ipucu}>
        <Icon name="book-open" size={18} color={Brand.textMuted} />
        <Text style={styles.ipucuYazi}>Metne dokun, sayfa sayfa oku.</Text>
      </View>
      {LEGAL_DRAFT ? (
        <Text style={styles.ipucuYazi} testID="yasal-taslak">
          Taslak metin. Yayından önce bir hukukçuya kontrol ettirilecek.
        </Text>
      ) : null}
      <SiteYazisi />
    </Screen>
  );
}

const styles = StyleSheet.create({
  liste: { gap: Bosluk.b10 },
  row: { minHeight: 68, flexDirection: 'row', alignItems: 'center', gap: Bosluk.b14, paddingHorizontal: Bosluk.b12, paddingVertical: Bosluk.b10, borderRadius: Kose.k20, borderWidth: 1, borderColor: Brand.line, backgroundColor: Brand.surface },
  rowText: { flex: 1, fontFamily: BrandFonts.bold, fontSize: Yazi.kart + 1, color: Brand.text },
  ipucu: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b10, marginTop: Bosluk.b16, marginBottom: Bosluk.b8 },
  ipucuYazi: { flexShrink: 1, fontFamily: BrandFonts.body, fontSize: Yazi.metin, lineHeight: 20, color: Brand.textMuted },
  geriBag: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b4, minHeight: TOUCH_MIN, alignSelf: 'flex-start' },
  geriBagYazi: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kart, color: Brand.lavanta },
  okuBaslik: { fontFamily: BrandFonts.bold, fontSize: Yazi.sayac, lineHeight: 34, letterSpacing: -0.4, color: Brand.text, marginBottom: Bosluk.b12 },
  okuMetin: { fontFamily: BrandFonts.body, fontSize: Yazi.kart, lineHeight: 24, color: Brand.text, marginBottom: Bosluk.b10 },
  sayfalama: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b12 },
  sayfaNo: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, color: Brand.textMuted },
});
