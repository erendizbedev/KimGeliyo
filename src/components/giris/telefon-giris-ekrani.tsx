import { useState } from 'react';
import { Platform, StyleSheet, Text, TextInput, View } from 'react-native';

import { AuthScreen, AuthSus, FormKarti, PrimaryButton } from '@/components/auth-ui';
import { Icon } from '@/components/kimgeliyo/icon';
import { Dugme } from '@/components/ui/dugme';
import { Brand, BrandFonts } from '@/constants/brand';
import { Bosluk, Kose } from '@/constants/olcu';
import { Yazi } from '@/constants/yazi';

type Props = {
  onGeri: () => void;
  /** Numara E.164 biçiminde gelir, ör. +905324180700 */
  onKodGonder: (telefon: string) => void;
  onHesapOlustur: () => void;
  /** Özellik kapalıyken sarı düğme: kullanıcı adıyla giriş ekranı. */
  onKullaniciAdiyla?: () => void;
  gonderiliyor?: boolean;
};

/** 10 haneli numarayı "5xx xxx xx xx" biçiminde gösterir. */
function bicimle(rakamlar: string) {
  const r = rakamlar.slice(0, 10);
  return [r.slice(0, 3), r.slice(3, 6), r.slice(6, 8), r.slice(8, 10)].filter(Boolean).join(' ');
}

/**
 * Telefonla giriş (yeni-1 tasarımı 4). Özellik henüz kapalı: "Kod gönder" ikincil ve numara geçerli olunca çalışır,
 * sarı düğme kullanıcı adıyla giriş ekranına götürür.
 */
export function TelefonGirisEkrani({ onGeri, onKodGonder, onKullaniciAdiyla, gonderiliyor }: Props) {
  const [rakamlar, setRakamlar] = useState('');
  const gecerli = /^5\d{9}$/.test(rakamlar);

  return (
    <AuthScreen
      title="Telefonla giriş"
      subtitle="Numarana 6 haneli bir doğrulama kodu göndereceğiz."
      sus={<AuthSus ikon="smartphone" boyut={124} />}
      susUstte
      onGeri={onGeri}
      alt={onKullaniciAdiyla ? <PrimaryButton testID="telefon-kullanici-adi" title="Kullanıcı adıyla gir" onPress={onKullaniciAdiyla} ok /> : null}>
      <FormKarti>
        <View style={stil.satir}>
          <View style={stil.onek}>
            <Text style={stil.onekYazi}>TR +90</Text>
          </View>
          <View style={stil.alan}>
            <Icon name="phone" size={20} color={Brand.textMuted} />
            <TextInput
              value={bicimle(rakamlar)}
              onChangeText={(t) => setRakamlar(t.replace(/\D/g, '').replace(/^0/, '').slice(0, 10))}
              placeholder="5xx xxx xx xx"
              placeholderTextColor={Brand.textMuted}
              keyboardType="phone-pad"
              textContentType="telephoneNumber"
              autoComplete="tel"
              selectionColor={Brand.yellow}
              accessibilityLabel="Telefon numarası"
              style={[stil.girdi, Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null]}
              maxLength={13}
            />
          </View>
        </View>
        <View style={stil.ipucu}>
          <Icon name="lock" size={16} color={Brand.textFaint} />
          <Text style={stil.ipucuYazi}>Numaran profilinde görünmez, sadece giriş için kullanılır.</Text>
        </View>
      </FormKarti>
      <View style={stil.yakinda}>
        <Icon name="clock" size={16} color={Brand.warning} />
        <Text style={stil.yakindaYazi} numberOfLines={1} adjustsFontSizeToFit>
          Yakında açılıyor, şimdilik kullanıcı adıyla gir.
        </Text>
      </View>
      <Dugme
        tur="ikinci"
        etiket={gonderiliyor ? 'Gönderiliyor…' : 'Kod gönder'}
        yukseklik={48}
        kapali={!gecerli || gonderiliyor}
        ikon={<Icon name="send" size={18} color={gecerli ? Brand.text : Brand.textFaint} />}
        onPress={() => onKodGonder(`+90${rakamlar}`)}
        style={stil.kod}
      />
    </AuthScreen>
  );
}

const stil = StyleSheet.create({
  satir: { flexDirection: 'row', gap: Bosluk.b8 },
  onek: { height: 52, paddingHorizontal: Bosluk.b14, borderRadius: Kose.k16, borderWidth: 1.5, borderColor: Brand.line, backgroundColor: Brand.black, justifyContent: 'center' },
  onekYazi: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kart, color: Brand.text },
  alan: { flex: 1, minWidth: 0, height: 52, flexDirection: 'row', alignItems: 'center', gap: Bosluk.b10, paddingLeft: Bosluk.b14, borderRadius: Kose.k16, borderWidth: 1.5, borderColor: Brand.line, backgroundColor: Brand.black },
  girdi: { flex: 1, minWidth: 0, height: '100%', borderWidth: 0, fontFamily: BrandFonts.body, fontSize: Yazi.kart, letterSpacing: 0.4, color: Brand.text },
  ipucu: { flexDirection: 'row', gap: Bosluk.b8, alignItems: 'flex-start', paddingHorizontal: Bosluk.b4 },
  ipucuYazi: { flex: 1, fontFamily: BrandFonts.body, fontSize: Yazi.metin, lineHeight: 19, color: Brand.textFaint },
  yakinda: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Bosluk.b6, paddingHorizontal: Bosluk.b8, paddingVertical: Bosluk.b10, borderRadius: Kose.k20, borderWidth: 1, borderColor: Brand.warning, backgroundColor: Brand.surface },
  yakindaYazi: { flexShrink: 1, fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.kucuk, color: Brand.warning },
  kod: { borderStyle: 'dashed' },
});
