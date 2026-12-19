import Constants from 'expo-constants';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { AppHeader, Screen } from '@/components/drawer/brand-ui';
import { Icon } from '@/components/kimgeliyo/icon';
import { SayfaBasligi, SiteYazisi } from '@/components/kimgeliyo/sayfa-ui';
import { Dugme } from '@/components/ui/dugme';
import { Brand, BrandFonts, TOUCH_MIN } from '@/constants/brand';
import { API_BASE_URL } from '@/lib/api-config';
import { getToken } from '@/lib/auth-backend';
import { ekHazirla } from '@/lib/geri-bildirim-ek';
import { GONDERIM_ACIK, KONULAR, geriBildirimGonder, onayMetni, MESAJ_EN_COK, konuBul, mesajHatasi, type KonuId } from '@/lib/iletisim';
import { Yazi } from '@/constants/yazi';
import { Bosluk, Kose } from '@/constants/olcu';

const UYGULAMA_SURUMU = Constants.expoConfig?.version ?? '';
/** Tasarımdaki üç konu (yeni-1 / 21). */
const SEGMENT: KonuId[] = ['hata', 'eksik', 'fikir'];
const IPUCU_VARSAYILAN = 'Örn: Doğum günlerinde arkadaşlara otomatik hatırlatma gelsin.';

/** Menüdeki "Bize ulaşın" (tasarım yeni-1 / 21): tek ekranlık form, gönderince aynı ekranda teşekkür. */
export default function IletisimScreen() {
  const [konu, setKonu] = useState<KonuId | null>(null);
  const [taslak, setTaslak] = useState('');
  const [hata, setHata] = useState<string | null>(null);
  const [foto, setFoto] = useState<string | null>(null);
  const [fotoBoyut, setFotoBoyut] = useState<{ width?: number; height?: number }>({});
  const [gonderiliyor, setGonderiliyor] = useState(false);
  const [gonderHata, setGonderHata] = useState<string | null>(null);
  const [bitti, setBitti] = useState<{ konu: KonuId; ek: boolean } | null>(null);

  const secili = konuBul(konu);

  const fotoSec = async () => {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7 });
    if (!r.canceled && r.assets[0]) {
      setFoto(r.assets[0].uri);
      setFotoBoyut({ width: r.assets[0].width, height: r.assets[0].height });
    }
  };

  const gonder = async () => {
    if (gonderiliyor) return;
    if (!konu) {
      setHata('Önce konu seç: Hata, Eksik özellik ya da Fikir.');
      return;
    }
    const h = mesajHatasi(taslak);
    setHata(h);
    if (h) return;
    const mesaj = taslak.trim();
    if (GONDERIM_ACIK) {
      setGonderiliyor(true);
      setGonderHata(null);
      const ek = foto ? await ekHazirla({ uri: foto, ...fotoBoyut }) : null;
      if (foto && !ek) {
        setGonderiliyor(false);
        setGonderHata('Ekran görüntüsü hazırlanamadı. Kaldırıp tekrar dene.');
        return;
      }
      const sonuc = await geriBildirimGonder(
        { baseUrl: API_BASE_URL, fetch, getToken },
        { konu, mesaj, ek, platform: Platform.OS, osVersion: String(Platform.Version ?? ''), appVersion: UYGULAMA_SURUMU },
      );
      setGonderiliyor(false);
      if (sonuc) {
        setGonderHata(sonuc);
        return;
      }
    }
    setBitti({ konu, ek: Boolean(foto) });
  };

  const bastan = () => {
    setBitti(null);
    setKonu(null);
    setTaslak('');
    setFoto(null);
    setHata(null);
    setGonderHata(null);
  };

  if (bitti) {
    return (
      <Screen sigdir
        header={<AppHeader />}
        footer={
          <>
            <Dugme testID="iletisim-yeni" etiket="Tamam" yukseklik={56} onPress={bastan} />
            <SiteYazisi />
          </>
        }>
        <View style={styles.tesekkur} testID="iletisim-bitti">
          <View style={styles.tesekkurIkon}>
            <Icon name={GONDERIM_ACIK ? 'circle-check' : 'clock'} size={36} color={Brand.yellow} />
          </View>
          <Text style={styles.tesekkurBaslik}>{GONDERIM_ACIK ? 'Kapını çaldık, duyduk!' : 'Çok yakında!'}</Text>
          <Text style={styles.tesekkurAlt}>
            {GONDERIM_ACIK ? onayMetni(bitti.konu, bitti.ek) : 'Çok yakında bu form doğrudan bize ulaşacak. Şu an mesajın hiçbir yere gönderilmedi.'}
          </Text>
        </View>
      </Screen>
    );
  }

  return (
    <Screen sigdir
      header={<AppHeader />}
      footer={
        <>
          {gonderHata ? <Text style={styles.hataYazi}>{gonderHata}</Text> : null}
          <Dugme
            testID="iletisim-gonder"
            etiket="Gönder"
            yukseklik={56}
            yukleniyor={gonderiliyor}
            ikon={<Icon name="send" size={20} color={Brand.onAccent} />}
            onPress={gonder}
          />
          <SiteYazisi />
        </>
      }>
      <SayfaBasligi>Bize ulaşın</SayfaBasligi>
      <Text style={styles.alt}>Hata mı buldun, bir şey mi eksik, yoksa aklına bir fikir mi geldi?</Text>

      <View style={styles.segment} accessibilityRole="radiogroup">
        {SEGMENT.map((id) => {
          const k = KONULAR.find((x) => x.id === id);
          const on = konu === id;
          return (
            <Pressable
              key={id}
              testID={`iletisim-konu-${id}`}
              onPress={() => {
                setKonu(id);
                if (hata) setHata(null);
              }}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              style={[styles.segBtn, on && styles.segOn]}>
              <Text style={[styles.segText, on && styles.segTextOn]} numberOfLines={1} maxFontSizeMultiplier={1.2}>
                {k?.baslik ?? id}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.mesajKutu}>
        <TextInput
          testID="iletisim-mesaj"
          value={taslak}
          onChangeText={(t) => {
            setTaslak(t);
            if (hata) setHata(null);
          }}
          placeholder={secili?.ipucu ?? IPUCU_VARSAYILAN}
          placeholderTextColor={Brand.textFaint}
          multiline
          maxLength={MESAJ_EN_COK}
          style={styles.input}
          textAlignVertical="top"
        />
        <Text style={[styles.sayac, hata && { color: Brand.danger }]}>{hata ?? `${taslak.trim().length}/${MESAJ_EN_COK}`}</Text>
      </View>

      {foto ? (
        <View style={styles.ekSatir}>
          <Image source={{ uri: foto }} style={styles.ekOnizleme} contentFit="cover" />
          <Text style={styles.ekYazi} numberOfLines={1}>
            1 ekran görüntüsü
          </Text>
          <Pressable onPress={fotoSec} accessibilityRole="button" style={styles.ekBag} hitSlop={6}>
            <Text style={styles.ekBagYazi}>Değiştir</Text>
          </Pressable>
          <Pressable testID="iletisim-foto-kaldir" onPress={() => setFoto(null)} accessibilityRole="button" accessibilityLabel="Görüntüyü kaldır" style={styles.ekBag} hitSlop={6}>
            <Icon name="x" size={18} color={Brand.textMuted} />
          </Pressable>
        </View>
      ) : (
        <Dugme
          testID="iletisim-foto-ekle"
          etiket="Ekran görüntüsü ekle"
          tur="ikinci"
          yukseklik={48}
          ikon={<Icon name="plus" size={18} color={Brand.text} />}
          onPress={fotoSec}
          style={{ marginTop: Bosluk.b16 }}
        />
      )}

      <Text style={styles.not}>Her mesajı okuyoruz. KimGeliyo?&apos;yu birlikte büyütüyoruz.</Text>
      {!GONDERIM_ACIK ? <Text style={styles.not}>Önizleme: mesaj gönderme yakında açılıyor.</Text> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  alt: { fontFamily: BrandFonts.body, fontSize: Yazi.metin + 1, lineHeight: 22, color: Brand.textMuted, marginTop: Bosluk.b6 },
  segment: { flexDirection: 'row', backgroundColor: Brand.surface, borderRadius: Kose.k12, padding: Bosluk.b4, minHeight: TOUCH_MIN, marginTop: Bosluk.b20 },
  segBtn: { flex: 1, minHeight: 40, borderRadius: Kose.k8, alignItems: 'center', justifyContent: 'center', paddingHorizontal: Bosluk.b4 },
  segOn: { backgroundColor: Brand.surfaceRaised },
  segText: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.kucuk + 1, color: Brand.textMuted },
  segTextOn: { fontFamily: BrandFonts.bodySemiBold, color: Brand.text },
  mesajKutu: { height: 180, marginTop: Bosluk.b16, backgroundColor: Brand.surface, borderWidth: 1, borderColor: Brand.line, borderRadius: Kose.k16, padding: Bosluk.b16 },
  input: { flex: 1, fontFamily: BrandFonts.body, fontSize: Yazi.metin + 1, lineHeight: 22, color: Brand.text, padding: 0 },
  sayac: { alignSelf: 'flex-end', fontFamily: BrandFonts.body, fontSize: Yazi.kucuk + 1, color: Brand.textFaint },
  ekSatir: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b12, minHeight: TOUCH_MIN, marginTop: Bosluk.b16 },
  ekOnizleme: { width: 40, height: 40, borderRadius: Kose.k8, backgroundColor: Brand.surfaceRaised },
  ekYazi: { flex: 1, fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.metin, color: Brand.text },
  ekBag: { minHeight: TOUCH_MIN, minWidth: 40, alignItems: 'center', justifyContent: 'center' },
  ekBagYazi: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.metin, color: Brand.yellow },
  not: { fontFamily: BrandFonts.body, fontSize: Yazi.kucuk + 1, lineHeight: 19, color: Brand.textMuted, marginTop: Bosluk.b16 },
  hataYazi: { fontFamily: BrandFonts.body, fontSize: Yazi.kucuk + 1, color: Brand.danger, textAlign: 'center', marginBottom: Bosluk.b8 },
  tesekkur: { alignItems: 'center', marginTop: Bosluk.b48, gap: Bosluk.b12, paddingHorizontal: Bosluk.b16 },
  tesekkurIkon: { width: 80, height: 80, borderRadius: 40, backgroundColor: Brand.yellowSoft, alignItems: 'center', justifyContent: 'center' },
  tesekkurBaslik: { fontFamily: BrandFonts.display, fontSize: Yazi.sayac, color: Brand.text, textAlign: 'center' },
  tesekkurAlt: { fontFamily: BrandFonts.body, fontSize: Yazi.metin + 1, lineHeight: 22, color: Brand.textMuted, textAlign: 'center' },
});
