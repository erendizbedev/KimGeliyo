import Constants from 'expo-constants';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { AppHeader, Screen } from '@/components/drawer/brand-ui';
import { DugmeIkonu } from '@/components/drawer/sevdigim-ikon';
import { Icon } from '@/components/kimgeliyo/icon';
import { SiteYazisi } from '@/components/kimgeliyo/sayfa-ui';
import { CizgiDugme, GradyanDugme, SayfaBasligi, SegmentHap } from '@/components/sevdigim';
import { Brand, BrandFonts, TOUCH_MIN } from '@/constants/brand';
import { API_BASE_URL } from '@/lib/api-config';
import { getToken } from '@/lib/auth-backend';
import { ekHazirla } from '@/lib/geri-bildirim-ek';
import { GONDERIM_ACIK, KONULAR, geriBildirimGonder, onayMetni, MESAJ_EN_COK, konuBul, mesajHatasi, type KonuId } from '@/lib/iletisim';
import { Yazi } from '@/constants/yazi';
import { Bosluk, Kose } from '@/constants/olcu';
import { dokunus } from '@/lib/dokunus';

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
      dokunus('eksik');
      setHata('Önce konu seç: Hata, Eksik özellik ya da Fikir.');
      return;
    }
    const h = mesajHatasi(taslak);
    setHata(h);
    if (h) {
      dokunus('eksik');
      return;
    }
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
        dokunus('eksik');
        setGonderHata(sonuc);
        return;
      }
    }
    setBitti({ konu, ek: Boolean(foto) });
    dokunus('tamam');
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
      <Screen
        header={<AppHeader />}
        footer={
          <>
            <GradyanDugme testID="iletisim-yeni" etiket="Tamam" onPress={bastan} />
            <SiteYazisi />
          </>
        }>
        <View style={styles.tesekkur} testID="iletisim-bitti">
          <View style={styles.tesekkurIkon}>
            <Icon name={GONDERIM_ACIK ? 'circle-check' : 'clock'} size={36} color={Brand.nane} />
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
    <Screen
      header={<AppHeader />}
      footer={
        <>
          {gonderHata ? <Text style={styles.hataYazi}>{gonderHata}</Text> : null}
          <GradyanDugme testID="iletisim-gonder" etiket="Gönder" yukleniyor={gonderiliyor} ikon={<DugmeIkonu ad="send" />} onPress={gonder} />
          <SiteYazisi />
        </>
      }>
      <SayfaBasligi baslik="Bize ulaşın" alt="Hata mı buldun, bir şey mi eksik, yoksa aklına bir fikir mi geldi?" />

      <SegmentHap
        secenekler={SEGMENT.map((id) => ({ anahtar: id, etiket: KONULAR.find((x) => x.id === id)?.baslik ?? id, testID: `iletisim-konu-${id}` }))}
        secili={konu ?? ''}
        onSec={(id) => {
          setKonu(id as KonuId);
          if (hata) setHata(null);
        }}
      />

      <View style={styles.mesajKutu}>
        <TextInput
          testID="iletisim-mesaj"
          value={taslak}
          onChangeText={(t) => {
            setTaslak(t);
            if (hata) setHata(null);
          }}
          placeholder={secili?.ipucu ?? IPUCU_VARSAYILAN}
          placeholderTextColor={Brand.textMuted}
          accessibilityLabel="Mesajın"
          accessibilityHint={`En çok ${MESAJ_EN_COK} karakter`}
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
          <Pressable onPress={fotoSec} accessibilityRole="button" accessibilityLabel="Ekran görüntüsünü değiştir" style={styles.ekBag} hitSlop={6}>
            <Text style={styles.ekBagYazi}>Değiştir</Text>
          </Pressable>
          <Pressable testID="iletisim-foto-kaldir" onPress={() => setFoto(null)} accessibilityRole="button" accessibilityLabel="Görüntüyü kaldır" style={styles.ekBag} hitSlop={6}>
            <Icon name="x" size={18} color={Brand.textMuted} />
          </Pressable>
        </View>
      ) : (
        <CizgiDugme
          testID="iletisim-foto-ekle"
          etiket="Ekran görüntüsü ekle"
          yukseklik={52}
          ikon="plus"
          ikonRengi={Brand.lavanta}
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
  mesajKutu: { height: 180, marginTop: Bosluk.b16, backgroundColor: Brand.surface, borderWidth: 1, borderColor: Brand.kenarGuclu, borderRadius: Kose.k24, padding: Bosluk.b16 },
  input: { flex: 1, fontFamily: BrandFonts.body, fontSize: Yazi.kart, lineHeight: 22, color: Brand.text, padding: 0 },
  sayac: { alignSelf: 'flex-end', fontFamily: BrandFonts.body, fontSize: Yazi.kucuk + 1, color: Brand.textMuted },
  ekSatir: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b12, minHeight: TOUCH_MIN, marginTop: Bosluk.b16 },
  ekOnizleme: { width: 40, height: 40, borderRadius: Kose.k8, backgroundColor: Brand.surfaceRaised },
  ekYazi: { flex: 1, fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.metin, color: Brand.text },
  ekBag: { minHeight: TOUCH_MIN, minWidth: TOUCH_MIN, alignItems: 'center', justifyContent: 'center' },
  ekBagYazi: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.metin, color: Brand.lavanta },
  not: { fontFamily: BrandFonts.body, fontSize: Yazi.kucuk + 1, lineHeight: 19, color: Brand.textMuted, marginTop: Bosluk.b16 },
  hataYazi: { fontFamily: BrandFonts.body, fontSize: Yazi.kucuk + 1, color: Brand.danger, textAlign: 'center', marginBottom: Bosluk.b8 },
  tesekkur: { alignItems: 'center', marginTop: Bosluk.b48, gap: Bosluk.b12, paddingHorizontal: Bosluk.b16 },
  tesekkurIkon: { width: 80, height: 80, borderRadius: 40, backgroundColor: Brand.naneZemin, alignItems: 'center', justifyContent: 'center' },
  tesekkurBaslik: { fontFamily: BrandFonts.bold, fontSize: Yazi.sayac, color: Brand.text, textAlign: 'center' },
  tesekkurAlt: { fontFamily: BrandFonts.body, fontSize: Yazi.metin + 1, lineHeight: 22, color: Brand.textMuted, textAlign: 'center' },
});
