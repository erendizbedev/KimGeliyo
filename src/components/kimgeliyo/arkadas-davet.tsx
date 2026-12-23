import * as Clipboard from 'expo-clipboard';
import { Linking, Pressable, Share, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { BosDurumKarti } from '@/components/kimgeliyo/bos-durum-karti';
import { Icon } from '@/components/kimgeliyo/icon';
import type { IconName } from '@/components/kimgeliyo/icon-data';
import { useNotice, WHATSAPP_PATH } from '@/components/kimgeliyo/share-sheet';
import { DugmeIkonu } from '@/components/profil/sevdigim-profil';
import { CizgiDugme, GradyanDugme, IkonKutu, Kart } from '@/components/sevdigim';
import { Brand, BrandFonts, TOUCH_MIN, type PastelTon } from '@/constants/brand';
import { Bosluk, Ikon, Kose } from '@/constants/olcu';
import { Yazi } from '@/constants/yazi';
import { ETKIN_OLCEK } from '@/lib/arayuz-olcegi';
import { useAuth } from '@/lib/auth';
import { DAVET_INDIRME_ADRESI, davetAdresleri, davetMetni } from '@/lib/davet';
import { dokunus } from '@/lib/dokunus';
import { profilBaglantisi } from '@/lib/paylasim-baglantisi';

/** Sistem paylaşım sayfası (kapatılırsa sessizce geçer). */
function sistemPaylas(message: string) {
  return Share.share({ message })
    .then(() => undefined)
    .catch(() => undefined);
}

/** Uygulamayı açmayı dener; yüklü değilse sistem paylaşım sayfası açılır. */
async function uygulamaylaPaylas(adres: string, message: string) {
  try {
    await Linking.openURL(adres);
  } catch {
    await sistemPaylas(message);
  }
}

/** Listenin altındaki "Arkadaşını davet et": sade ikincil düğme (Madde 3), sistem paylaşım sayfası açılır. */
export function ArkadasDavetDugmesi() {
  const { profile, session } = useAuth();
  const metin = davetMetni(
    profile?.username ?? session?.username,
    session?.userId ? profilBaglantisi(session.userId) : DAVET_INDIRME_ADRESI,
  );
  return (
    <CizgiDugme testID="arkadas-davet-et" etiket="Arkadaşını davet et" yukseklik={52} onPress={() => void sistemPaylas(metin)} ikon={<DugmeIkonu ad="user-plus" renk={Brand.lavanta} />} />
  );
}

/**
 * Boş durum: ne yapınca dolacağını söyler; davet bağlantısı (ana düğme), kullanıcı adıyla bul ve
 * WhatsApp / Telegram / Kopyala kısayolları. Davet metni: src/lib/davet.ts.
 */
export function ArkadasDavetBos({
  baslik = 'Arkadaşlarını topla',
  aciklama = 'Davet et ya da kullanıcı adıyla bul. İsteğini kabul edenler burada görünür.',
  ikon = 'users',
  onAra,
  adimlar,
  testID = 'arkadaslar-bos',
}: {
  baslik?: string;
  aciklama?: string;
  ikon?: IconName;
  /** Verilirse "Kullanıcı adıyla bul" düğmesi görünür. */
  onAra?: () => void;
  /** Kartın altında üç adımlık "nasıl çalışır" şeridi. */
  adimlar?: boolean;
  testID?: string;
}) {
  const { profile, session } = useAuth();
  const notice = useNotice();
  const metin = davetMetni(
    profile?.username ?? session?.username,
    session?.userId ? profilBaglantisi(session.userId) : DAVET_INDIRME_ADRESI,
  );
  const adres = davetAdresleri(metin);

  async function kopyala() {
    try {
      await Clipboard.setStringAsync(metin);
      dokunus('tamam');
      notice.show('Davet metni kopyalandı');
    } catch {
      notice.show('Kopyalanamadı');
    }
  }

  const kisayollar: { key: string; etiket: string; a11y: string; ikon: IconName; renk: string; zemin: string; run: () => void }[] = [
    { key: 'wa', etiket: 'WhatsApp', a11y: 'WhatsApp ile davet et', ikon: 'message-circle', renk: Brand.nane, zemin: Brand.naneZemin, run: () => void uygulamaylaPaylas(adres.whatsapp, metin) },
    { key: 'tg', etiket: 'Telegram', a11y: 'Telegram ile davet et', ikon: 'send', renk: Brand.mavi, zemin: Brand.maviZemin, run: () => void uygulamaylaPaylas(adres.telegram, metin) },
    { key: 'kopya', etiket: 'Kopyala', a11y: 'Davet metnini kopyala', ikon: 'copy', renk: Brand.lavanta, zemin: Brand.lavantaZemin, run: () => void kopyala() },
  ];

  const kart = (
    <BosDurumKarti
      testID={testID}
      ikon={ikon}
      baslik={baslik}
      aciklama={aciklama}
      eylemler={
        <>
          <GradyanDugme etiket="Davet bağlantısı paylaş" onPress={() => void sistemPaylas(metin)} ikon={<DugmeIkonu ad="link" />} testID="davet-paylas" />
          {onAra ? <CizgiDugme etiket="Kullanıcı adıyla bul" ikon="search" yukseklik={52} onPress={onAra} testID="davet-ara" /> : null}
          <View style={styles.satir}>
            {notice.node}
            {kisayollar.map((k) => (
              <Pressable
                key={k.key}
                onPress={() => {
                  if (k.key !== 'kopya') dokunus('hafif');
                  k.run();
                }}
                accessibilityRole="button" accessibilityLabel={k.a11y} testID={`davet-${k.key}`} style={({ pressed }) => [styles.kisayol, pressed && { opacity: 0.7 }]}>
                <View style={[styles.daire, { backgroundColor: k.zemin }]}>
                  {k.key === 'wa' ? (
                    <Svg width={Ikon.buyuk * ETKIN_OLCEK} height={Ikon.buyuk * ETKIN_OLCEK} viewBox="0 0 24 24">
                      <Path d={WHATSAPP_PATH} fill={k.renk} />
                    </Svg>
                  ) : (
                    <Icon name={k.ikon} size={Ikon.buyuk * ETKIN_OLCEK} color={k.renk} strokeWidth={2} />
                  )}
                </View>
                <Text style={styles.etiket} maxFontSizeMultiplier={1.2} numberOfLines={1}>
                  {k.etiket}
                </Text>
              </Pressable>
            ))}
          </View>
        </>
      }
    />
  );
  return adimlar ? (
    <View style={styles.kok}>
      {kart}
      <Kart dolgu={Bosluk.b14} style={styles.adimlar} testID="arkadas-adimlar">
        {ADIMLAR.map((a) => (
          <View key={a.etiket} style={styles.adim} accessible accessibilityLabel={a.etiket}>
            <IkonKutu ikon={a.ikon} ton={a.ton} boyut={40} />
            <Text style={styles.etiket} maxFontSizeMultiplier={1.2}>
              {a.etiket}
            </Text>
          </View>
        ))}
      </Kart>
    </View>
  ) : (
    kart
  );
}

/** Arkadaşlık tek modelle anlatılır: istek → kabul → etkinliğe davet. */
const ADIMLAR: { ikon: IconName; ton: PastelTon; etiket: string }[] = [
  { ikon: 'user-plus', ton: 'lavanta', etiket: 'İstek gönder' },
  { ikon: 'user-check', ton: 'nane', etiket: 'Kabul etsin' },
  { ikon: 'calendar-days', ton: 'seftali', etiket: 'Davet et' },
];

const styles = StyleSheet.create({
  kok: { gap: Bosluk.b10 },
  adimlar: { flexDirection: 'row', gap: Bosluk.b8 },
  adim: { flex: 1, minWidth: 0, alignItems: 'center', gap: Bosluk.b6 },
  satir: { flexDirection: 'row', justifyContent: 'space-evenly', marginTop: Bosluk.b6, position: 'relative' },
  kisayol: { flex: 1, alignItems: 'center', gap: Bosluk.b6, minWidth: TOUCH_MIN },
  daire: { width: TOUCH_MIN, height: TOUCH_MIN, borderRadius: Kose.tam, alignItems: 'center', justifyContent: 'center' },
  etiket: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.metin, color: Brand.textMuted, textAlign: 'center' },
});
