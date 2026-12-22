import { useState } from 'react';
import { Platform, StyleSheet, Text, TextInput, View } from 'react-native';

import { AuthScreen, AuthSus, FormKarti, PrimaryButton } from '@/components/auth-ui';
import { Icon } from '@/components/kimgeliyo/icon';
import { CizgiDugme, Hap } from '@/components/sevdigim';
import { Brand, BrandFonts } from '@/constants/brand';
import { Bosluk, Ikon, Kose } from '@/constants/olcu';
import { Yazi } from '@/constants/yazi';
import { ETKIN_OLCEK } from '@/lib/arayuz-olcegi';

type Props = {
  onGeri: () => void;
  /** Numara E.164 biçiminde gelir, ör. +905324180700. Verilmezse özellik kapalıdır: numara sorulmaz, "Yakında" gösterilir. */
  onKodGonder?: (telefon: string) => void;
  onKullaniciAdiyla: () => void;
  onUyeOl: () => void;
  gonderiliyor?: boolean;
};

/** 10 haneli numarayı "5xx xxx xx xx" biçiminde gösterir. */
function bicimle(rakamlar: string) {
  const r = rakamlar.slice(0, 10);
  return [r.slice(0, 3), r.slice(3, 6), r.slice(6, 8), r.slice(8, 10)].filter(Boolean).join(' ');
}

/**
 * Telefonla giriş. Özellik kapalıyken çalışmayan form ve düğme gösterilmez; ekran durumu açıkça söyler
 * ve çalışan yola (kullanıcı adı) götürür.
 */
export function TelefonGirisEkrani({ onGeri, onKodGonder, onKullaniciAdiyla, onUyeOl, gonderiliyor }: Props) {
  if (onKodGonder) return <TelefonFormu onGeri={onGeri} onKodGonder={onKodGonder} onKullaniciAdiyla={onKullaniciAdiyla} gonderiliyor={gonderiliyor} />;
  return (
    <AuthScreen
      title="Telefonla giriş"
      subtitle="Henüz açık değil, hazırlıyoruz."
      ortali
      sus={<AuthSus ikon="smartphone" />}
      onGeri={onGeri}
      alt={
        <View style={stil.dugmeler}>
          <PrimaryButton testID="telefon-kullanici-adi" title="Kullanıcı adıyla gir" onPress={onKullaniciAdiyla} />
          <CizgiDugme testID="telefon-uye-ol" etiket="Üye ol" onPress={onUyeOl} />
        </View>
      }>
      <FormKarti>
        <Hap etiket="Yakında" ton="seftali" tur="cerceve" ikon="clock" />
        <Text style={stil.metin} maxFontSizeMultiplier={1.3}>
          Açıldığında numarana gelen kodla, şifre yazmadan gireceksin. Şimdilik kullanıcı adın ve şifrenle girebilirsin.
        </Text>
      </FormKarti>
    </AuthScreen>
  );
}

/** Özellik açılınca kullanılacak numara formu. */
function TelefonFormu({ onGeri, onKodGonder, onKullaniciAdiyla, gonderiliyor }: Required<Pick<Props, 'onGeri' | 'onKodGonder' | 'onKullaniciAdiyla'>> & Pick<Props, 'gonderiliyor'>) {
  const [rakamlar, setRakamlar] = useState('');
  const gecerli = /^5\d{9}$/.test(rakamlar);
  return (
    <AuthScreen
      title="Telefonla giriş"
      subtitle="Numarana 6 haneli bir kod göndereceğiz."
      ortali
      sus={<AuthSus ikon="smartphone" />}
      onGeri={onGeri}
      alt={
        <>
          <PrimaryButton title="Kod gönder" kapali={!gecerli} loading={gonderiliyor} onPress={() => onKodGonder(`+90${rakamlar}`)} />
          <PrimaryButton variant="text" testID="telefon-kullanici-adi" title="Kullanıcı adıyla gir" onPress={onKullaniciAdiyla} />
        </>
      }>
      <FormKarti>
        <View style={stil.satir}>
          <View style={stil.onek}>
            <Text style={stil.onekYazi} maxFontSizeMultiplier={1.3}>
              +90
            </Text>
          </View>
          <View style={stil.alan}>
            <Icon name="phone" size={Ikon.orta * ETKIN_OLCEK} color={Brand.textMuted} />
            <TextInput
              value={bicimle(rakamlar)}
              onChangeText={(t) => setRakamlar(t.replace(/\D/g, '').replace(/^0/, '').slice(0, 10))}
              placeholder="5xx xxx xx xx"
              placeholderTextColor={Brand.textMuted}
              keyboardType="phone-pad"
              textContentType="telephoneNumber"
              autoComplete="tel"
              selectionColor={Brand.lavanta}
              accessibilityLabel="Telefon numarası"
              style={[stil.girdi, Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null]}
              maxLength={13}
            />
          </View>
        </View>
        <Text style={stil.metin} maxFontSizeMultiplier={1.3}>
          Numaran profilinde görünmez, sadece giriş için kullanılır.
        </Text>
      </FormKarti>
    </AuthScreen>
  );
}

const stil = StyleSheet.create({
  dugmeler: { gap: Bosluk.b10 },
  metin: { fontFamily: BrandFonts.body, fontSize: Yazi.kart, lineHeight: 22, color: Brand.textMuted },
  satir: { flexDirection: 'row', gap: Bosluk.b8 },
  onek: { minHeight: 52, paddingHorizontal: Bosluk.b14, borderRadius: Kose.k16, borderWidth: 1.5, borderColor: Brand.kenarGuclu, backgroundColor: Brand.black, justifyContent: 'center' },
  onekYazi: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kart, color: Brand.text },
  alan: { flex: 1, minWidth: 0, minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: Bosluk.b10, paddingLeft: Bosluk.b14, borderRadius: Kose.k16, borderWidth: 1.5, borderColor: Brand.kenarGuclu, backgroundColor: Brand.black },
  girdi: { flex: 1, minWidth: 0, borderWidth: 0, fontFamily: BrandFonts.body, fontSize: Yazi.kart, letterSpacing: 0.4, color: Brand.text },
});
