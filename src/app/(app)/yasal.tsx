import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { BackHandler, Pressable, StyleSheet, Text, View } from 'react-native';

import { AppHeader, Screen } from '@/components/drawer/brand-ui';
import { ICONS, type IconName } from '@/components/kimgeliyo/icon-data';
import { CizgiDugme, IkonKutu, OkIsareti, SayfaBasligi } from '@/components/sevdigim';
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
/** Doldurulmamış yer tutucu ("[Adres]") içeren parça kullanıcıya gösterilmez; bilgi legal.ts'e yazılınca kendiliğinden görünür. */
const dolu = (metin: string) => !/\[[^\]]*\]/.test(metin);

/** Metni paragraflara açar ve sayfalara böler. */
function sayfala(s: LegalSection): string[][] {
  const parcalar = [s.summary, ...s.blocks.flatMap((b) => (typeof b === 'string' ? [b] : b.list.map((li) => `• ${li}`)))].filter(dolu);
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

  // Okurken telefonun geri tuşu önce listeye döner (sayfadan çıkmaz).
  useEffect(() => {
    if (!openId) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setOpenId(null);
      setSayfa(0);
      return true;
    });
    return () => sub.remove();
  }, [openId]);

  if (acik) {
    const toplam = sayfalar.length;
    return (
      <Screen
        header={<AppHeader />}
        footer={
          toplam > 1 ? (
            <View style={styles.sayfalama}>
              <CizgiDugme etiket="Önceki" yukseklik={52} kapali={sayfa === 0} onPress={() => setSayfa(sayfa - 1)} style={{ flex: 1 }} testID="yasal-onceki" />
              <Text style={styles.sayfaNo} accessibilityLabel={`Sayfa ${sayfa + 1}, toplam ${toplam}`}>
                {sayfa + 1}/{toplam}
              </Text>
              <CizgiDugme etiket="Sonraki" yukseklik={52} kapali={sayfa >= toplam - 1} onPress={() => setSayfa(sayfa + 1)} style={{ flex: 1 }} testID="yasal-sonraki" />
            </View>
          ) : undefined
        }>
        <Pressable testID="yasal-liste" onPress={() => ac(null)} accessibilityRole="button" accessibilityLabel="Yasal metinler listesine dön" style={styles.geriBag} hitSlop={8}>
          <OkIsareti yon="sol" renk={Brand.lavanta} />
          <Text style={styles.geriBagYazi}>Yasal metinler</Text>
        </Pressable>
        <Text style={styles.okuBaslik} accessibilityRole="header" maxFontSizeMultiplier={1.15}>
          {acik.title}
        </Text>
        {(sayfalar[sayfa] ?? []).map((p, i) => (
          <Text key={i} style={styles.okuMetin}>
            {p}
          </Text>
        ))}
        {acik.id === 'iletisim' ? <CizgiDugme testID="yasal-bize-ulasin" etiket="Bize ulaşın" yukseklik={52} ikon="send" ikonRengi={Brand.lavanta} onPress={() => router.push('/iletisim')} style={styles.ulas} /> : null}
      </Screen>
    );
  }

  return (
    <Screen header={<AppHeader />}>
      <SayfaBasligi baslik="Yasal metinler" alt={dolu(LEGAL_CONTACT.updatedAt) ? `Son güncelleme: ${LEGAL_CONTACT.updatedAt}` : undefined} />
      <View style={styles.liste}>
        {BOLUMLER.map((s, i) => (
          <Pressable
            key={s.id}
            testID={`yasal-${s.id}`}
            onPress={() => ac(s.id)}
            accessibilityRole="button"
            accessibilityLabel={s.title}
            style={({ pressed }) => [styles.row, pressed && { backgroundColor: Brand.surfaceRaised }]}>
            <IkonKutu ikon={iconOf(s.icon)} ton={TONLAR[i % TONLAR.length]} />
            <Text style={styles.rowText} numberOfLines={2}>
              {s.title}
            </Text>
            <OkIsareti />
          </Pressable>
        ))}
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
  liste: { gap: Bosluk.b10 },
  row: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: Bosluk.b14, paddingHorizontal: Bosluk.b12, paddingVertical: Bosluk.b8, borderRadius: Kose.k24, borderWidth: 1, borderColor: Brand.line, backgroundColor: Brand.surface },
  rowText: { flex: 1, fontFamily: BrandFonts.bold, fontSize: Yazi.kart, color: Brand.text },
  ipucuYazi: { marginTop: Bosluk.b14, fontFamily: BrandFonts.body, fontSize: Yazi.metin, lineHeight: 20, color: Brand.textMuted },
  geriBag: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b4, minHeight: TOUCH_MIN, alignSelf: 'flex-start' },
  geriBagYazi: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kart, color: Brand.lavanta },
  okuBaslik: { fontFamily: BrandFonts.bold, fontSize: Yazi.sayfa, lineHeight: 28, letterSpacing: -0.4, color: Brand.text, marginBottom: Bosluk.b12 },
  okuMetin: { fontFamily: BrandFonts.body, fontSize: Yazi.kart, lineHeight: 24, color: Brand.text, marginBottom: Bosluk.b10 },
  ulas: { marginTop: Bosluk.b6 },
  sayfalama: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b12 },
  sayfaNo: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, color: Brand.textMuted },
});
