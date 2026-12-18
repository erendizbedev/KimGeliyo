import * as Clipboard from 'expo-clipboard';
import { Linking, Pressable, Share, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/kimgeliyo/icon';
import type { IconName } from '@/components/kimgeliyo/icon-data';
import { useNotice } from '@/components/kimgeliyo/share-sheet';
import { Dugme } from '@/components/ui/dugme';
import { Brand, BrandFonts, TOUCH_MIN } from '@/constants/brand';
import { Yazi } from '@/constants/yazi';
import { useAuth } from '@/lib/auth';
import { DAVET_INDIRME_ADRESI, davetAdresleri, davetMetni } from '@/lib/davet';
import { profilBaglantisi } from '@/lib/paylasim-baglantisi';
import { Bosluk } from '@/constants/olcu';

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

/** Yeni-1 tasarımı 8: listenin altındaki sarı "Arkadaşını davet et" (sistem paylaşım sayfası açılır). */
export function ArkadasDavetDugmesi() {
  const { profile, session } = useAuth();
  const metin = davetMetni(
    profile?.username ?? session?.username,
    session?.userId ? profilBaglantisi(session.userId) : DAVET_INDIRME_ADRESI,
  );
  return (
    <Dugme
      testID="arkadas-davet-et"
      etiket="Arkadaşını davet et"
      onPress={() => void sistemPaylas(metin)}
      ikon={<Icon name="user-plus" size={22} color={Brand.black} strokeWidth={2.2} />}
    />
  );
}

/**
 * Arkadaşlar boşken (tasarım 33): iki kişi ikonu, "Henüz kimse yok", davet düğmesi ve
 * WhatsApp / Telegram / Kopyala kısayolları. Davet metni: src/lib/davet.ts.
 */
export function ArkadasDavetBos() {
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
      notice.show('Davet metni kopyalandı');
    } catch {
      notice.show('Kopyalanamadı');
    }
  }

  const kisayollar: { key: string; etiket: string; a11y: string; ikon: IconName; run: () => void }[] = [
    { key: 'wa', etiket: 'WhatsApp', a11y: 'WhatsApp ile davet et', ikon: 'message-circle', run: () => void uygulamaylaPaylas(adres.whatsapp, metin) },
    { key: 'tg', etiket: 'Telegram', a11y: 'Telegram ile davet et', ikon: 'send', run: () => void uygulamaylaPaylas(adres.telegram, metin) },
    { key: 'kopya', etiket: 'Kopyala', a11y: 'Davet metnini kopyala', ikon: 'copy', run: () => void kopyala() },
  ];

  return (
    <View style={styles.kok} testID="arkadaslar-bos">
      <View style={styles.ikonDaire} importantForAccessibility="no-hide-descendants">
        <Icon name="users" size={40} strokeWidth={1.8} />
      </View>
      <Text style={styles.baslik} accessibilityRole="header">
        Henüz kimse yok
      </Text>
      <Text style={styles.aciklama}>Arkadaşlarını davet et, buluşmalara birlikte katılın.</Text>
      <Dugme
        etiket="Davet bağlantısı paylaş"
        onPress={() => void sistemPaylas(metin)}
        ikon={<Icon name="link" size={22} color={Brand.black} strokeWidth={2.2} />}
        yukseklik={56}
        testID="davet-paylas"
        style={styles.anaDugme}
      />
      <View style={styles.satir}>
        {notice.node}
        {kisayollar.map((k) => (
          <Pressable key={k.key} onPress={k.run} accessibilityRole="button" accessibilityLabel={k.a11y} testID={`davet-${k.key}`} style={styles.kisayol}>
            {({ pressed }) => (
              <>
                <View style={[styles.daire, pressed && { backgroundColor: Brand.surfaceRaised, transform: [{ scale: 0.97 }] }]}>
                  <Icon name={k.ikon} size={24} color={Brand.text} strokeWidth={2} />
                </View>
                <Text style={styles.etiket}>{k.etiket}</Text>
              </>
            )}
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  kok: { alignItems: 'center', paddingTop: 36, paddingHorizontal: Bosluk.b8 },
  ikonDaire: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: Brand.surface,
    borderWidth: 1.5,
    borderColor: Brand.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  baslik: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.bolum, color: Brand.text, marginTop: Bosluk.b22, textAlign: 'center' },
  aciklama: {
    fontFamily: BrandFonts.body,
    fontSize: Yazi.metin,
    lineHeight: 21,
    color: Brand.textMuted,
    marginTop: Bosluk.b8,
    textAlign: 'center',
    maxWidth: 280,
  },
  anaDugme: { alignSelf: 'stretch', marginTop: Bosluk.b24, marginHorizontal: Bosluk.b16, borderRadius: 28 },
  satir: { flexDirection: 'row', justifyContent: 'center', gap: Bosluk.b24, marginTop: Bosluk.b24, position: 'relative' },
  kisayol: { alignItems: 'center', gap: Bosluk.b8, minWidth: TOUCH_MIN + 16 },
  daire: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: Brand.surface,
    borderWidth: 1.5,
    borderColor: Brand.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  etiket: { fontFamily: BrandFonts.body, fontSize: Yazi.kucuk, color: Brand.textMuted },
});
