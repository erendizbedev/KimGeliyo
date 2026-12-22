import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/kimgeliyo/icon';
import { EtkinlikIkonu } from '@/components/sevdigim';
import { Brand, BrandFonts } from '@/constants/brand';
import { Bosluk, Kose } from '@/constants/olcu';
import { Yazi } from '@/constants/yazi';
import { ETKIN_OLCEK } from '@/lib/arayuz-olcegi';
import { EVENT_REASONS, findReason } from '@/lib/event-reasons';
import { FAVORITE_REASONS_MAX, toggleFavoriteReason } from '@/lib/profil-ekleri';

/** Profildeki rozet satırı (9.12): Premium, burç ve konum ortalı, aynı hizada tek satır (sığmazsa alta kayar). */
export function RozetSatiri({ children }: { children: ReactNode }) {
  return (
    <View style={styles.satir} testID="profil-rozet-satiri">
      {children}
    </View>
  );
}

/** Konum rozeti (9.11): pembe konum işareti + şehir adı. Şehir boşsa hiçbir şey çizmez. */
export function KonumRozeti({ city, testID = 'konum-rozet' }: { city: string | null | undefined; testID?: string }) {
  const sehir = city?.trim();
  if (!sehir) return null;
  return (
    <View style={styles.konum} testID={testID} accessible accessibilityLabel={`Konum: ${sehir}`}>
      <View style={styles.konumIkon}>
        <Icon name="map-pin" size={14} color={Brand.koyuYazi} strokeWidth={2.6} />
      </View>
      <Text style={styles.konumYazi} numberOfLines={1} maxFontSizeMultiplier={1.3}>
        {sehir}
      </Text>
    </View>
  );
}

/**
 * Sevdiği etkinlikler (9.13): istatistik kartının altında başlıksız satır; seçilen türlerin ikonu ve adı
 * (en çok 3). Hiç seçilmediyse satır hiç görünmez.
 */
export function SevdigiEtkinlikler({ reasons, testID = 'sevdigi-etkinlikler' }: { reasons: readonly string[] | null | undefined; testID?: string }) {
  const liste = (reasons ?? []).map((k) => findReason(k)).filter((r) => !!r).slice(0, FAVORITE_REASONS_MAX);
  if (!liste.length) return null;
  return (
    <View style={styles.sevdigi} testID={testID} accessible accessibilityLabel={`Sevdiği etkinlikler: ${liste.map((r) => r.label).join(', ')}`}>
      {liste.map((r) => (
        <View key={r.key} style={styles.sevdigiOge}>
          <EtkinlikIkonu reason={r.key} boyut={28} />
          <Text style={styles.sevdigiYazi} numberOfLines={1} maxFontSizeMultiplier={1.2}>
            {r.label}
          </Text>
        </View>
      ))}
    </View>
  );
}

/** Profili düzenle'de sevdiği etkinlik seçimi (en çok 3); sınır dolunca seçilmeyenler soluk. */
export function SevdigiSecici({ secili, onChange }: { secili: string[]; onChange: (v: string[]) => void }) {
  const dolu = secili.length >= FAVORITE_REASONS_MAX;
  return (
    <View style={{ gap: Bosluk.b8 }}>
      <Text style={styles.seciciBaslik} maxFontSizeMultiplier={1.2}>
        Sevdiğin etkinlikler ({secili.length}/{FAVORITE_REASONS_MAX}, isteğe bağlı)
      </Text>
      <View style={styles.secenekler} testID="profil-sevdigi-secici">
        {EVENT_REASONS.map((r) => {
          const acik = secili.includes(r.key);
          const kapali = !acik && dolu;
          return (
            <Pressable
              key={r.key}
              testID={`sevdigi-${r.key}`}
              onPress={() => onChange(toggleFavoriteReason(secili, r.key))}
              disabled={kapali}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: acik, disabled: kapali }}
              accessibilityLabel={r.label}
              style={({ pressed }) => [styles.secenek, acik && styles.secenekAcik, kapali && { opacity: 0.45 }, pressed && { opacity: 0.75 }]}>
              <EtkinlikIkonu reason={r.key} boyut={24} />
              <Text style={[styles.secenekYazi, acik && { color: Brand.lavanta }]} numberOfLines={1} maxFontSizeMultiplier={1.2}>
                {r.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  satir: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', alignSelf: 'stretch', gap: Bosluk.b8, marginTop: Bosluk.b8 },
  konum: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Bosluk.b6,
    backgroundColor: Brand.surfaceRaised,
    borderRadius: Kose.tam,
    paddingLeft: 3,
    paddingRight: Bosluk.b10,
    paddingVertical: 3,
    maxWidth: 200 * ETKIN_OLCEK,
  },
  konumIkon: { width: 24, height: 24, borderRadius: Kose.k12, backgroundColor: Brand.pembe, alignItems: 'center', justifyContent: 'center' },
  konumYazi: { flexShrink: 1, fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.kucuk, color: Brand.text },
  sevdigi: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', flexWrap: 'wrap', gap: Bosluk.b14, marginTop: Bosluk.b12 },
  sevdigiOge: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b6, maxWidth: '48%' },
  sevdigiYazi: { flexShrink: 1, fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.metin, color: Brand.text },
  seciciBaslik: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.metin, color: Brand.textMuted },
  secenekler: { flexDirection: 'row', flexWrap: 'wrap', gap: Bosluk.b8 },
  secenek: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Bosluk.b6,
    minHeight: 40,
    paddingLeft: Bosluk.b4,
    paddingRight: Bosluk.b12,
    borderRadius: Kose.tam,
    borderWidth: 1,
    borderColor: Brand.line,
    backgroundColor: Brand.surface,
  },
  secenekAcik: { borderColor: Brand.lavanta, borderWidth: 1.5, backgroundColor: Brand.lavantaZemin },
  secenekYazi: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kucuk, color: Brand.text },
});
