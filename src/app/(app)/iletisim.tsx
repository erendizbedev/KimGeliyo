import Constants from 'expo-constants';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { AppHeader, Screen } from '@/components/drawer/brand-ui';
import { SecimHapi } from '@/components/drawer/secim-hapi';
import { Icon } from '@/components/kimgeliyo/icon';
import { CizgiDugme, GradyanDugme, SayfaBasligi } from '@/components/sevdigim';
import { Brand, BrandFonts, TOUCH_MIN } from '@/constants/brand';
import { API_BASE_URL } from '@/lib/api-config';
import { getToken } from '@/lib/auth-backend';
import { ETKIN_OLCEK } from '@/lib/arayuz-olcegi';
import { ekHazirla } from '@/lib/geri-bildirim-ek';
import { GONDERIM_ACIK, KONULAR, geriBildirimGonder, onayMetni, MESAJ_EN_COK, konuBul, mesajHatasi, type KonuId } from '@/lib/iletisim';
import { goBackOrHome } from '@/lib/navigation';
import { Yazi } from '@/constants/yazi';
import { Bosluk, Ikon, Kose } from '@/constants/olcu';
import { dokunus } from '@/lib/dokunus';

const UYGULAMA_SURUMU = Constants.expoConfig?.version ?? '';
/** Tasarımdaki üç konu (yeni-1 / 21). */
const SEGMENT: KonuId[] = ['hata', 'eksik', 'fikir'];
/** Açılışta seçili konu: kutu hiç boş görünmez, isteyen değiştirir. */
const ILK_KONU: KonuId = 'fikir';

/** Menüdeki "Bize ulaşın" (tasarım yeni-1 / 21): tek ekranlık form, gönderince aynı ekranda teşekkür. */
export default function IletisimScreen() {
  const [konu, setKonu] = useState<KonuId>(ILK_KONU);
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
    setKonu(ILK_KONU);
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
          <View style={styles.altDugmeler}>
            <CizgiDugme testID="iletisim-yeni" etiket="Yeni mesaj" yukseklik={52} onPress={bastan} style={styles.yarim} />
            <GradyanDugme testID="iletisim-tamam" etiket="Tamam" yukseklik={52} onPress={() => goBackOrHome(router)} style={styles.yarim} />
          </View>
        }>
        <View style={styles.tesekkur} testID="iletisim-bitti">
          <View style={styles.tesekkurIkon}>
            <Icon name={GONDERIM_ACIK ? 'circle-check' : 'clock'} size={Ikon.dev * ETKIN_OLCEK} color={Brand.nane} />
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
          {gonderHata ? (
            <Text style={styles.hataYazi} accessibilityRole="alert" accessibilityLiveRegion="polite">
              {gonderHata}
            </Text>
          ) : null}
          <GradyanDugme testID="iletisim-gonder" etiket="Gönder" yukleniyor={gonderiliyor} ikon="send" onPress={gonder} />
        </>
      }>
      <SayfaBasligi baslik="Bize ulaşın" alt="Her mesajı okuyoruz. Konunu seç, kısaca yaz." />

      <SecimHapi
        etiket="Konu"
        secenekler={SEGMENT.map((id) => ({ anahtar: id, etiket: KONULAR.find((x) => x.id === id)?.baslik ?? id, testID: `iletisim-konu-${id}` }))}
        secili={konu}
        onSec={(id) => {
          setKonu(id);
          if (hata) setHata(null);
        }}
      />

      <View style={[styles.mesajKutu, hata ? styles.mesajHatali : null]}>
        <TextInput
          testID="iletisim-mesaj"
          value={taslak}
          onChangeText={(t) => {
            setTaslak(t);
            if (hata) setHata(null);
          }}
          placeholder={secili?.ipucu}
          placeholderTextColor={Brand.textMuted}
          accessibilityLabel="Mesajın"
          accessibilityHint={`En çok ${MESAJ_EN_COK} karakter`}
          multiline
          maxLength={MESAJ_EN_COK}
          style={styles.input}
          textAlignVertical="top"
        />
        <View style={styles.kutuAlt}>
          <Text style={styles.kutuHata} accessibilityRole="alert" accessibilityLiveRegion="polite">
            {hata ?? ''}
          </Text>
          <Text style={styles.sayac}>
            {taslak.trim().length}/{MESAJ_EN_COK}
          </Text>
        </View>
      </View>

      {foto ? (
        <View style={styles.ekSatir}>
          <Image source={{ uri: foto }} style={styles.ekOnizleme} contentFit="cover" />
          <Text style={styles.ekYazi} numberOfLines={2}>
            1 ekran görüntüsü
          </Text>
          <Pressable onPress={fotoSec} accessibilityRole="button" accessibilityLabel="Ekran görüntüsünü değiştir" style={styles.ekBag} hitSlop={6}>
            <Text style={styles.ekBagYazi}>Değiştir</Text>
          </Pressable>
          <Pressable testID="iletisim-foto-kaldir" onPress={() => setFoto(null)} accessibilityRole="button" accessibilityLabel="Görüntüyü kaldır" style={styles.ekBag} hitSlop={6}>
            <Icon name="x" size={Ikon.orta * ETKIN_OLCEK} color={Brand.textMuted} />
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
          style={{ marginTop: Bosluk.b12 }}
        />
      )}

      {!GONDERIM_ACIK ? <Text style={styles.not}>Önizleme: mesaj gönderme yakında açılıyor.</Text> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  mesajKutu: { height: 240, marginTop: Bosluk.b12, backgroundColor: Brand.surface, borderWidth: 1, borderColor: Brand.kenarGuclu, borderRadius: Kose.k24, padding: Bosluk.b16 },
  input: { flex: 1, fontFamily: BrandFonts.body, fontSize: Yazi.kart, lineHeight: 22, color: Brand.text, padding: 0 },
  mesajHatali: { borderColor: Brand.danger },
  kutuAlt: { flexDirection: 'row', alignItems: 'flex-end', gap: Bosluk.b10, marginTop: Bosluk.b6 },
  kutuHata: { flex: 1, fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.metin, color: Brand.danger },
  sayac: { fontFamily: BrandFonts.body, fontSize: Yazi.kucuk, color: Brand.textMuted },
  altDugmeler: { flexDirection: 'row', gap: Bosluk.b10 },
  yarim: { flex: 1 },
  ekSatir: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b12, minHeight: TOUCH_MIN, marginTop: Bosluk.b12 },
  ekOnizleme: { width: 40, height: 40, borderRadius: Kose.k8, backgroundColor: Brand.surfaceRaised },
  ekYazi: { flex: 1, fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.metin, color: Brand.text },
  ekBag: { minHeight: TOUCH_MIN, minWidth: TOUCH_MIN, alignItems: 'center', justifyContent: 'center' },
  ekBagYazi: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.metin, color: Brand.lavanta },
  not: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, lineHeight: 20, color: Brand.textMuted, marginTop: Bosluk.b16 },
  hataYazi: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.metin, color: Brand.danger, textAlign: 'center', marginBottom: Bosluk.b8 },
  tesekkur: { alignItems: 'center', marginTop: Bosluk.b48, gap: Bosluk.b12, paddingHorizontal: Bosluk.b16 },
  tesekkurIkon: { width: 80, height: 80, borderRadius: 40, backgroundColor: Brand.naneZemin, alignItems: 'center', justifyContent: 'center' },
  tesekkurBaslik: { fontFamily: BrandFonts.bold, fontSize: Yazi.sayfa, color: Brand.text, textAlign: 'center' },
  tesekkurAlt: { fontFamily: BrandFonts.body, fontSize: Yazi.kart, lineHeight: 23, color: Brand.textMuted, textAlign: 'center' },
});
