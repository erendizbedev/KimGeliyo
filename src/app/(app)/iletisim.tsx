import Constants from 'expo-constants';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppHeader } from '@/components/drawer/brand-ui';
import { Icon } from '@/components/kimgeliyo/icon';
import { SayfaBasligi } from '@/components/kimgeliyo/sayfa-ui';
import { Brand, BrandFonts, TOUCH_MIN } from '@/constants/brand';
import { useKlavyeKaydirma } from '@/hooks/use-klavye';
import { API_BASE_URL } from '@/lib/api-config';
import { useAuth } from '@/lib/auth';
import { getToken } from '@/lib/auth-backend';
import { ekHazirla } from '@/lib/geri-bildirim-ek';
import {
  GONDERIM_ACIK,
  KONULAR,
  geriBildirimGonder,
  onayMetni,
  MESAJ_EN_COK,
  cihazMetni,
  konuBul,
  mesajHatasi,
  type CihazBilgisi,
  type KonuId,
} from '@/lib/iletisim';
import { Yazi, YaziSatir } from '@/constants/yazi';
import { Bosluk, Kose } from '@/constants/olcu';

type Adim = 'konu' | 'mesaj' | 'ekran' | 'ozet' | 'bitti';

const CIHAZ: CihazBilgisi = {
  platform: Platform.OS === 'android' ? 'Android' : Platform.OS === 'ios' ? 'iOS' : 'Web',
  surum: String(Platform.Version ?? ''),
  uygulama: Constants.expoConfig?.version ?? '',
};

/** Menüdeki "Bize ulaşın": sohbet gibi ilerleyen geri bildirim akışı. */
export default function IletisimScreen() {
  const insets = useSafeAreaInsets();
  const { profile } = useAuth();
  const ad = (profile?.full_name || profile?.username || '').split(' ')[0];
  const { ref: scroll, onScroll, scrollEventThrottle } = useKlavyeKaydirma();

  const [adim, setAdim] = useState<Adim>('konu');
  const [konu, setKonu] = useState<KonuId | null>(null);
  const [taslak, setTaslak] = useState('');
  const [mesaj, setMesaj] = useState('');
  const [hata, setHata] = useState<string | null>(null);
  const [foto, setFoto] = useState<string | null>(null);
  const [fotoBoyut, setFotoBoyut] = useState<{ width?: number; height?: number }>({});
  const [gonderiliyor, setGonderiliyor] = useState(false);
  const [gonderHata, setGonderHata] = useState<string | null>(null);

  const secili = konuBul(konu);
  const asagi = () => setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 80);

  const konuSec = (id: KonuId) => {
    setKonu(id);
    setAdim('mesaj');
    asagi();
  };

  const mesajGonder = () => {
    const h = mesajHatasi(taslak);
    setHata(h);
    if (h) return;
    setMesaj(taslak.trim());
    setAdim('ekran');
    asagi();
  };

  const fotoSec = async () => {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7 });
    if (!r.canceled && r.assets[0]) {
      setFoto(r.assets[0].uri);
      setFotoBoyut({ width: r.assets[0].width, height: r.assets[0].height });
    }
    setAdim('ozet');
    asagi();
  };

  const gonder = async () => {
    if (!konu || gonderiliyor) return;
    if (GONDERIM_ACIK) {
      setGonderiliyor(true);
      setGonderHata(null);
      const ek = foto ? await ekHazirla({ uri: foto, ...fotoBoyut }) : null;
      if (foto && !ek) {
        setGonderiliyor(false);
        setGonderHata('Ekran görüntüsü hazırlanamadı. Kaldırıp tekrar dene.');
        return;
      }
      const h = await geriBildirimGonder(
        { baseUrl: API_BASE_URL, fetch, getToken },
        { konu, mesaj, ek, platform: Platform.OS, osVersion: String(Platform.Version ?? ''), appVersion: CIHAZ.uygulama },
      );
      setGonderiliyor(false);
      if (h) {
        setGonderHata(h);
        return;
      }
    }
    setAdim('bitti');
    asagi();
  };

  const bastan = () => {
    setAdim('konu');
    setKonu(null);
    setTaslak('');
    setMesaj('');
    setFoto(null);
    setHata(null);
    setGonderHata(null);
  };

  const sonra = (a: Adim) => ['konu', 'mesaj', 'ekran', 'ozet', 'bitti'].indexOf(adim) > ['konu', 'mesaj', 'ekran', 'ozet', 'bitti'].indexOf(a);

  return (
    // Android'de de "padding": pencere kenardan kenara olduğu için klavye pencereyi küçültmez.
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: Brand.black }} behavior="padding">
      <View style={{ flex: 1, paddingTop: insets.top }}>
        <AppHeader />
        <ScrollView
          ref={scroll}
          onScroll={onScroll}
          scrollEventThrottle={scrollEventThrottle}
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingHorizontal: Bosluk.b18, paddingTop: Bosluk.b6, paddingBottom: insets.bottom + 32 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          <SayfaBasligi>Bize ulaşın</SayfaBasligi>
          <Ilerleme adim={adim} />

          <Bot>{`Selam${ad ? ` ${ad}` : ''}! Kapımız sana hep açık.`}</Bot>
          <Bot>Hata mı buldun, bir şey mi eksik, yoksa aklına bir fikir mi geldi?</Bot>

          {adim === 'konu' ? (
            <View style={styles.grid}>
              {KONULAR.map((k) => (
                <Pressable
                  key={k.id}
                  testID={`iletisim-konu-${k.id}`}
                  onPress={() => konuSec(k.id)}
                  accessibilityRole="button"
                  accessibilityLabel={k.baslik}
                  style={({ pressed }) => [styles.kart, pressed && styles.kartBasili]}>
                  <View style={styles.kartIkon}>
                    <Icon name={k.ikon} size={22} color={Brand.black} />
                  </View>
                  <Text style={styles.kartBaslik}>{k.baslik}</Text>
                  <Text style={styles.kartAlt}>{k.alt}</Text>
                </Pressable>
              ))}
            </View>
          ) : secili ? (
            <Ben onEdit={adim !== 'bitti' ? bastan : undefined}>
              {secili.baslik}
            </Ben>
          ) : null}

          {secili && adim !== 'konu' ? <Bot>{secili.soru}</Bot> : null}

          {adim === 'mesaj' && secili ? (
            <View style={styles.yazKutu}>
              <TextInput
                testID="iletisim-mesaj"
                value={taslak}
                onChangeText={(t) => {
                  setTaslak(t);
                  if (hata) setHata(null);
                }}
                placeholder={secili.ipucu}
                placeholderTextColor={Brand.textMuted + '99'}
                multiline
                maxLength={MESAJ_EN_COK}
                autoFocus
                style={styles.input}
                onFocus={asagi}
              />
              <View style={styles.yazAlt}>
                <Text style={[styles.sayac, hata && { color: Brand.danger }]}>{hata ?? `${taslak.trim().length}/${MESAJ_EN_COK}`}</Text>
                <Pressable
                  testID="iletisim-mesaj-gonder"
                  onPress={mesajGonder}
                  accessibilityRole="button"
                  accessibilityLabel="Devam"
                  style={({ pressed }) => [styles.yuvarlak, pressed && { opacity: 0.75 }]}>
                  <Icon name="arrow-right" size={22} color={Brand.black} />
                </Pressable>
              </View>
            </View>
          ) : null}

          {sonra('mesaj') && mesaj ? <Ben onEdit={adim === 'ekran' || adim === 'ozet' ? () => setAdim('mesaj') : undefined}>{mesaj}</Ben> : null}

          {sonra('mesaj') ? <Bot>Ekran görüntüsü eklemek ister misin? Sorunu anlamamızı çok kolaylaştırır.</Bot> : null}

          {adim === 'ekran' ? (
            <View style={styles.ikiliSatir}>
              <Cip testID="iletisim-foto-ekle" ikon="plus" dolu onPress={fotoSec}>
                Görüntü ekle
              </Cip>
              <Cip
                testID="iletisim-foto-gec"
                onPress={() => {
                  setAdim('ozet');
                  asagi();
                }}>
                Gerek yok
              </Cip>
            </View>
          ) : null}

          {sonra('ekran') ? (
            foto ? (
              <View style={styles.benSatir}>
                <View style={styles.fotoKutu}>
                  <Image source={{ uri: foto }} style={styles.foto} contentFit="cover" />
                  {adim === 'ozet' ? (
                    <Pressable onPress={() => setFoto(null)} accessibilityLabel="Görüntüyü kaldır" style={styles.fotoSil} hitSlop={8}>
                      <Icon name="x" size={14} color={Brand.black} />
                    </Pressable>
                  ) : null}
                </View>
              </View>
            ) : (
              <Ben>Gerek yok</Ben>
            )
          ) : null}

          {adim === 'ozet' && secili ? (
            <>
              <Bot>Tamamdır! Göndermeden önce son bir bakış:</Bot>
              <View style={styles.ozet} testID="iletisim-ozet">
                <OzetSatir ikon={secili.ikon} etiket="Konu" deger={secili.baslik} />
                <OzetSatir ikon="align-left" etiket="Mesaj" deger={mesaj} />
                <OzetSatir ikon="file-text" etiket="Ek" deger={foto ? '1 ekran görüntüsü' : 'Yok'} />
                <OzetSatir ikon="info" etiket="Cihaz (otomatik)" deger={cihazMetni(CIHAZ)} />
                <Pressable
                  testID="iletisim-gonder"
                  onPress={gonder}
                  disabled={gonderiliyor}
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.gonder, (pressed || gonderiliyor) && { opacity: 0.75 }]}>
                  <Icon name="send" size={20} color={Brand.black} />
                  <Text style={styles.gonderYazi}>Gönder</Text>
                </Pressable>
                {gonderHata ? <Text style={styles.yakinda}>{gonderHata}</Text> : null}
                {!GONDERIM_ACIK ? <Text style={styles.yakinda}>Önizleme: mesaj gönderme yakında açılıyor.</Text> : null}
              </View>
            </>
          ) : null}

          {adim === 'bitti' ? (
            <>
              <Bot>
                {GONDERIM_ACIK
                  ? onayMetni(konu ?? 'diger', Boolean(foto))
                  : 'Teşekkürler! Mesaj gönderme çok yakında açılıyor. Şu an mesajın hiçbir yere gönderilmedi.'}
              </Bot>
              <View style={styles.tesekkur} testID="iletisim-bitti">
                <View style={styles.tesekkurIkon}>
                  <Icon name={GONDERIM_ACIK ? 'circle-check' : 'clock'} size={30} color={Brand.black} />
                </View>
                <Text style={styles.tesekkurBaslik}>{GONDERIM_ACIK ? 'Kapını çaldık, duyduk!' : 'Çok yakında!'}</Text>
                <Text style={styles.tesekkurAlt}>
                  {GONDERIM_ACIK
                    ? 'Her mesajı okuyoruz. KimGeliyo?yu birlikte büyütüyoruz.'
                    : 'Sunucumuz hazır olunca bu form doğrudan bize ulaşacak.'}
                </Text>
                <Cip testID="iletisim-yeni" ikon="plus" onPress={bastan}>
                  Yeni mesaj
                </Cip>
              </View>
            </>
          ) : null}
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  );
}

const ADIMLAR: Adim[] = ['konu', 'mesaj', 'ekran', 'ozet'];

function Ilerleme({ adim }: { adim: Adim }) {
  const i = adim === 'bitti' ? ADIMLAR.length : ADIMLAR.indexOf(adim);
  return (
    <View style={styles.ilerleme} accessibilityLabel={`Adım ${Math.min(i + 1, ADIMLAR.length)} / ${ADIMLAR.length}`}>
      {ADIMLAR.map((a, j) => (
        <View key={a} style={[styles.ilerlemeParca, j <= i && { backgroundColor: Brand.yellow }]} />
      ))}
    </View>
  );
}

function Bot({ children }: { children: string }) {
  return (
    <View style={styles.botSatir}>
      <View style={styles.avatar}>
        <Image source={require('@/assets/images/menu-icons/door.png')} style={{ width: 16, height: 16 }} tintColor={Brand.black} />
      </View>
      <View style={styles.botBalon}>
        <Text style={styles.botYazi}>{children}</Text>
      </View>
    </View>
  );
}

function Ben({ children, onEdit }: { children: string; onEdit?: () => void }) {
  return (
    <View style={styles.benSatir}>
      {onEdit ? (
        <Pressable onPress={onEdit} accessibilityRole="button" accessibilityLabel="Değiştir" hitSlop={8} style={styles.duzenle}>
          <Text style={styles.duzenleYazi}>Değiştir</Text>
        </Pressable>
      ) : null}
      <View style={styles.benBalon}>
        <Text style={styles.benYazi}>{children}</Text>
      </View>
    </View>
  );
}

function Cip({
  children,
  onPress,
  ikon,
  dolu,
  testID,
}: {
  children: string;
  onPress: () => void;
  ikon?: 'plus';
  dolu?: boolean;
  testID?: string;
}) {
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.cip, dolu && styles.cipDolu, pressed && { opacity: 0.75 }]}>
      {ikon ? <Icon name={ikon} size={18} color={dolu ? Brand.black : Brand.yellow} /> : null}
      <Text style={[styles.cipYazi, dolu && { color: Brand.black }]}>{children}</Text>
    </Pressable>
  );
}

function OzetSatir({ ikon, etiket, deger }: { ikon: Parameters<typeof Icon>[0]['name']; etiket: string; deger: string }) {
  return (
    <View style={styles.ozetSatir}>
      <Icon name={ikon} size={18} color={Brand.yellow} />
      <View style={{ flex: 1 }}>
        <Text style={styles.ozetEtiket}>{etiket}</Text>
        <Text style={styles.ozetDeger} numberOfLines={4}>
          {deger}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  ilerleme: { flexDirection: 'row', gap: Bosluk.b6, marginBottom: Bosluk.b18 },
  ilerlemeParca: { flex: 1, height: 4, borderRadius: Kose.k4, backgroundColor: Brand.line },
  botSatir: { flexDirection: 'row', alignItems: 'flex-end', gap: Bosluk.b8, marginBottom: Bosluk.b8, paddingRight: Bosluk.b40 },
  avatar: { width: 30, height: 30, borderRadius: 15, backgroundColor: Brand.yellow, alignItems: 'center', justifyContent: 'center' },
  botBalon: {
    flexShrink: 1,
    backgroundColor: Brand.surfaceRaised,
    borderRadius: Kose.k16,
    borderBottomLeftRadius: 6,
    paddingHorizontal: Bosluk.b14,
    paddingVertical: Bosluk.b10,
  },
  botYazi: { fontFamily: BrandFonts.body, fontSize: Yazi.govde, lineHeight: YaziSatir.govde, color: Brand.text },
  benSatir: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: Bosluk.b10, marginVertical: Bosluk.b8, paddingLeft: Bosluk.b40 },
  benBalon: {
    flexShrink: 1,
    backgroundColor: Brand.yellow,
    borderRadius: Kose.k16,
    borderBottomRightRadius: 6,
    paddingHorizontal: Bosluk.b14,
    paddingVertical: Bosluk.b10,
  },
  benYazi: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.govde, lineHeight: YaziSatir.govde, color: Brand.black },
  duzenle: { minHeight: 32, justifyContent: 'center' },
  duzenleYazi: { fontFamily: BrandFonts.body, fontSize: Yazi.govde, color: Brand.textMuted, textDecorationLine: 'underline' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: Bosluk.b10, marginTop: Bosluk.b8, marginBottom: Bosluk.b6 },
  kart: {
    width: '48%',
    flexGrow: 1,
    backgroundColor: Brand.surface,
    borderWidth: 1.5,
    borderColor: Brand.line,
    borderRadius: Kose.k16,
    padding: Bosluk.b14,
    gap: Bosluk.b4,
  },
  kartBasili: { borderColor: Brand.yellow, backgroundColor: Brand.yellowSoft },
  kartIkon: {
    width: 40,
    height: 40,
    borderRadius: Kose.k12,
    backgroundColor: Brand.yellow,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Bosluk.b8,
  },
  kartBaslik: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.vurgu, color: Brand.text },
  kartAlt: { fontFamily: BrandFonts.body, fontSize: Yazi.govde, color: Brand.textMuted },
  yazKutu: { marginTop: Bosluk.b8, backgroundColor: Brand.surface, borderWidth: 1.5, borderColor: Brand.line, borderRadius: Kose.k16, padding: Bosluk.b12 },
  input: {
    minHeight: 96,
    maxHeight: 200,
    fontFamily: BrandFonts.body,
    fontSize: Yazi.govde,
    lineHeight: YaziSatir.govde,
    color: Brand.text,
    textAlignVertical: 'top',
    padding: 0,
  },
  yazAlt: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: Bosluk.b8 },
  sayac: { fontFamily: BrandFonts.body, fontSize: Yazi.kucuk, color: Brand.textMuted, flexShrink: 1 },
  yuvarlak: { width: TOUCH_MIN, height: TOUCH_MIN, borderRadius: TOUCH_MIN / 2, backgroundColor: Brand.yellow, alignItems: 'center', justifyContent: 'center' },
  ikiliSatir: { flexDirection: 'row', gap: Bosluk.b10, justifyContent: 'flex-end', marginTop: Bosluk.b8 },
  cip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Bosluk.b6,
    minHeight: 44,
    paddingHorizontal: Bosluk.b16,
    borderRadius: Kose.tam,
    borderWidth: 1.5,
    borderColor: Brand.yellow,
  },
  cipDolu: { backgroundColor: Brand.yellow },
  cipYazi: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.govde, color: Brand.yellow },
  fotoKutu: { borderRadius: Kose.k16, overflow: 'hidden', borderWidth: 1.5, borderColor: Brand.line },
  foto: { width: 120, height: 200 },
  fotoSil: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 24,
    height: 24,
    borderRadius: Kose.k12,
    backgroundColor: Brand.yellow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ozet: { marginTop: Bosluk.b8, backgroundColor: Brand.surface, borderWidth: 1.5, borderColor: Brand.line, borderRadius: Kose.k16, padding: Bosluk.b16, gap: Bosluk.b12 },
  ozetSatir: { flexDirection: 'row', gap: Bosluk.b12, alignItems: 'flex-start' },
  ozetEtiket: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kucuk, letterSpacing: 1, textTransform: 'uppercase', color: Brand.textMuted },
  ozetDeger: { fontFamily: BrandFonts.body, fontSize: Yazi.govde, lineHeight: YaziSatir.govde, color: Brand.text, marginTop: Bosluk.b2 },
  gonder: {
    marginTop: Bosluk.b4,
    height: 52,
    borderRadius: Kose.k16,
    backgroundColor: Brand.yellow,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Bosluk.b10,
  },
  gonderYazi: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.vurgu, color: Brand.black },
  yakinda: { fontFamily: BrandFonts.body, fontSize: Yazi.kucuk, color: Brand.textMuted, textAlign: 'center' },
  tesekkur: {
    marginTop: Bosluk.b12,
    alignItems: 'center',
    backgroundColor: Brand.surface,
    borderWidth: 1.5,
    borderColor: Brand.line,
    borderRadius: Kose.k16,
    padding: Bosluk.b22,
    gap: Bosluk.b8,
  },
  tesekkurIkon: { width: 60, height: 60, borderRadius: Kose.k24, backgroundColor: Brand.yellow, alignItems: 'center', justifyContent: 'center' },
  tesekkurBaslik: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.altBaslik, color: Brand.text, marginTop: Bosluk.b6 },
  tesekkurAlt: { fontFamily: BrandFonts.body, fontSize: Yazi.govde, lineHeight: YaziSatir.govde, color: Brand.textMuted, textAlign: 'center', marginBottom: Bosluk.b6 },
});
