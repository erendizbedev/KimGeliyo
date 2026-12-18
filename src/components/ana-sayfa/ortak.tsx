import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon, ReasonBadge } from '@/components/kimgeliyo/icon';
import { etkinligiAc } from '@/components/kimgeliyo/etkinlik-listesi';
import { Brand, BrandFonts } from '@/constants/brand';
import { Bosluk, Kose } from '@/constants/olcu';
import { Yazi } from '@/constants/yazi';
import { countdownParts, formatShortDate } from '@/lib/date-utils';
import { errorToMessage } from '@/lib/errors';
import { useKimGeliyo } from '@/lib/kimgeliyo-context';
import { myInvite, type KimGeliyoEvent } from '@/lib/kimgeliyo-service';
import { sesCal } from '@/lib/ses';

/** Ana sayfa seçeneklerinin (300, 301, 302) ortak parçaları. Süs, gölge, renk geçişi yok; boşluk 8'in katları. */

/** Bakanın bu etkinlikteki durumu, kısa yazı. */
export function durumYazisi(e: KimGeliyoEvent, me: string | undefined): { yazi: string; vurgu: boolean } {
  if (e.myRole === 'owner') return { yazi: 'Sen düzenliyorsun', vurgu: false };
  const r = myInvite(e, me)?.rsvp;
  if (r === 'going') return { yazi: 'Geliyorsun', vurgu: false };
  if (r === 'notGoing') return { yazi: 'Gelmiyorsun', vurgu: false };
  return { yazi: 'Yanıt bekliyor', vurgu: true };
}

/** Davete hızlı yanıt: Etkinlikler ekranındaki aynı istek ve aynı sesler. */
export function useHizliYanit() {
  const { respond, refreshEvents } = useKimGeliyo();
  const [hata, setHata] = useState('');
  const [bekleyen, setBekleyen] = useState<string | null>(null);
  const yanitla = (e: KimGeliyoEvent, rsvp: 'going' | 'notGoing') => {
    setHata('');
    setBekleyen(e.id);
    respond(e.id, rsvp)
      .then(() => {
        sesCal(rsvp === 'going' ? 'isaret_geliyor' : 'isaret_gelmiyor');
        void refreshEvents();
      })
      .catch((err: unknown) => {
        setHata(errorToMessage(err, 'Kaydedilemedi.'));
        sesCal('hata');
      })
      .finally(() => setBekleyen(null));
  };
  return { yanitla, hata, bekleyen };
}

/** Gün / saat / dakika: siyah kutularda büyük sarı sayılar. */
export function SayacKutulari({ target, now }: { target: number; now: number }) {
  const [g, s, d] = countdownParts(target, now);
  const parca: [string, string][] = [
    [g, 'gün'],
    [s, 'saat'],
    [d, 'dakika'],
  ];
  return (
    <View style={styles.sayac} accessibilityLabel={`Kalan süre ${g} gün ${s} saat ${d} dakika`}>
      {parca.map(([n, ad]) => (
        <View key={ad} style={styles.sayacKutu}>
          <Text style={styles.sayacSayi} maxFontSizeMultiplier={1}>
            {n}
          </Text>
          <Text style={styles.sayacAd} maxFontSizeMultiplier={1.1}>
            {ad}
          </Text>
        </View>
      ))}
    </View>
  );
}

/** Bölüm başlığı ve sağda "Tümü" bağlantısı (Etkinlikler sekmesine geçer). */
export function BolumSatiri({ baslik, tumu = true }: { baslik: string; tumu?: boolean }) {
  return (
    <View style={styles.bolum}>
      <Text style={styles.bolumYazi} maxFontSizeMultiplier={1.15} accessibilityRole="header">
        {baslik}
      </Text>
      {tumu ? (
        <Pressable onPress={() => router.navigate('/etkinlikler')} accessibilityRole="button" hitSlop={12} style={styles.tumu}>
          <Text style={styles.tumuYazi} maxFontSizeMultiplier={1.15}>
            Tümü
          </Text>
          <Icon name="chevron-right" size={18} color={Brand.yellow} />
        </Pressable>
      ) : null}
    </View>
  );
}

/** Liste satırı: ikon, başlık, tarih · yer, durum. */
export function EtkinlikSatiri({ e, me }: { e: KimGeliyoEvent; me: string | undefined }) {
  const d = durumYazisi(e, me);
  return (
    <Pressable
      onPress={() => etkinligiAc(e)}
      accessibilityRole="button"
      accessibilityLabel={`${e.title}, ${formatShortDate(e.startsAt)}`}
      style={({ pressed }) => [styles.satir, pressed && { opacity: 0.85 }]}>
      <ReasonBadge reason={e.reason} size={48} />
      <View style={{ flex: 1 }}>
        <Text style={styles.satirBaslik} numberOfLines={1}>
          {e.title}
        </Text>
        <Text style={styles.satirMeta} numberOfLines={1}>
          {formatShortDate(e.startsAt)}
          {e.location?.name ? ` · ${e.location.name}` : ''}
        </Text>
        <Text style={[styles.satirDurum, d.vurgu && { color: Brand.yellow }]} numberOfLines={1}>
          {d.yazi}
        </Text>
      </View>
      <Icon name="chevron-right" size={20} color={Brand.textMuted} />
    </Pressable>
  );
}

export function BosYazi({ children }: { children: string }) {
  return <Text style={styles.bos}>{children}</Text>;
}

export const ortakStil = StyleSheet.create({
  merhaba: { fontFamily: BrandFonts.display, fontSize: Yazi.baslik, lineHeight: 38, letterSpacing: 0.3, color: Brand.text },
  hata: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, color: Brand.danger, marginTop: Bosluk.b8 },
});

const styles = StyleSheet.create({
  sayac: { flexDirection: 'row', gap: Bosluk.b8 },
  sayacKutu: {
    flex: 1,
    minHeight: 72,
    borderRadius: Kose.k12,
    backgroundColor: Brand.black,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Bosluk.b8,
  },
  sayacSayi: { fontFamily: BrandFonts.display, fontSize: Yazi.sayac, lineHeight: 34, color: Brand.yellow },
  sayacAd: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.kucuk, color: Brand.text },
  bolum: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: Bosluk.b32, marginBottom: Bosluk.b8 },
  bolumYazi: { fontFamily: BrandFonts.display, fontSize: Yazi.sayfa, lineHeight: 28, letterSpacing: 0.3, color: Brand.text },
  tumu: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b4, minHeight: 44 },
  tumuYazi: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.metin, color: Brand.yellow },
  satir: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Bosluk.b12,
    padding: Bosluk.b12,
    marginTop: Bosluk.b8,
    borderRadius: Kose.k16,
    borderWidth: 1.5,
    borderColor: Brand.line,
    backgroundColor: Brand.surface,
  },
  satirBaslik: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kart, color: Brand.text },
  satirMeta: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, color: Brand.textMuted, marginTop: Bosluk.b2 },
  satirDurum: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.kucuk, color: Brand.textMuted, marginTop: Bosluk.b2 },
  bos: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, color: Brand.textMuted, marginTop: Bosluk.b8 },
});
