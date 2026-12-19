import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/kimgeliyo/icon';
import { EtkinlikIkonu } from '@/components/sevdigim/hap';
import { Brand, BrandFonts, TOUCH_MIN } from '@/constants/brand';
import { Bosluk, Kose } from '@/constants/olcu';
import { Yazi } from '@/constants/yazi';
import { EVENT_REASONS, findReason } from '@/lib/event-reasons';
import { FAVORI_MAX, toggleFavori } from '@/lib/profil-ekleri';

/** Konum rozeti (Tasarım 351/352): burç rozetinin yanında pembe iğne + şehir. Şehir yoksa çizilmez. */
export function KonumRozeti({ city, testID = 'konum-rozet' }: { city: string | null | undefined; testID?: string }) {
  const sehir = (city ?? '').trim();
  if (!sehir) return null;
  return (
    <View style={styles.rozet} testID={testID} accessible accessibilityLabel={`Konum: ${sehir}`}>
      <Icon name="map-pin" size={18} color={Brand.pembe} strokeWidth={2.4} />
      <Text style={styles.rozetYazi} numberOfLines={1} maxFontSizeMultiplier={1.3}>
        {sehir}
      </Text>
    </View>
  );
}

/** Sevdiği etkinlikler (Tasarım 354): sayı kartının altında başlıksız satır; seçim yoksa çizilmez. */
export function SevdigiEtkinlikler({ keys, testID = 'sevdigi-etkinlikler' }: { keys: readonly string[] | null | undefined; testID?: string }) {
  const liste = (keys ?? []).map((k) => findReason(k)).filter((r) => !!r);
  if (!liste.length) return null;
  return (
    <View style={styles.satir} testID={testID} accessible accessibilityLabel={`Sevdiği etkinlikler: ${liste.map((r) => r.label).join(', ')}`}>
      {liste.map((r) => (
        <View key={r.key} style={styles.hucre}>
          <EtkinlikIkonu reason={r.key} boyut={26} style={styles.hucreIkon} />
          <Text style={styles.hucreYazi} numberOfLines={1} maxFontSizeMultiplier={1.2}>
            {r.label}
          </Text>
        </View>
      ))}
    </View>
  );
}

/** Profili düzenle: en çok 3 etkinlik türü seçimi (Premium kilidi yok; yalnızca gösterim). */
export function FavoriSecici({ value, onChange, testID = 'profil-favoriler' }: { value: readonly string[]; onChange: (v: string[]) => void; testID?: string }) {
  const dolu = value.length >= FAVORI_MAX;
  return (
    <View style={{ gap: Bosluk.b8 }} testID={testID}>
      <Text style={styles.etiket}>
        Sevdiğin etkinlikler ({value.length}/{FAVORI_MAX})
      </Text>
      <View style={styles.secenekler}>
        {EVENT_REASONS.map((r) => {
          const secili = value.includes(r.key);
          const kapali = !secili && dolu;
          return (
            <Pressable
              key={r.key}
              testID={`${testID}-${r.key}`}
              onPress={() => onChange(toggleFavori(value, r.key))}
              disabled={kapali}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: secili, disabled: kapali }}
              accessibilityLabel={r.label}
              style={({ pressed }) => [styles.secenek, secili && styles.secenekSecili, kapali && { opacity: 0.4 }, pressed && { opacity: 0.7 }]}>
              <Text style={[styles.secenekYazi, secili && { color: Brand.koyuYazi }]} numberOfLines={1}>
                {r.emoji} {r.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  rozet: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Bosluk.b4,
    backgroundColor: Brand.surfaceRaised,
    borderRadius: Kose.tam,
    paddingLeft: Bosluk.b6,
    paddingRight: Bosluk.b10,
    paddingVertical: 3,
    minHeight: 30,
    marginTop: Bosluk.b6,
    maxWidth: 180,
  },
  rozetYazi: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.kucuk, color: Brand.text, flexShrink: 1 },
  satir: { flexDirection: 'row', gap: Bosluk.b8, marginTop: Bosluk.b12 },
  hucre: {
    flex: 1,
    minWidth: 0,
    maxWidth: '33.4%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: Bosluk.b6,
    paddingHorizontal: Bosluk.b8,
    minHeight: 40,
    borderRadius: Kose.tam,
    backgroundColor: Brand.surface,
    borderWidth: 1,
    borderColor: Brand.line,
  },
  hucreIkon: { padding: 1 },
  hucreYazi: { flex: 1, minWidth: 0, fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kucuk, color: Brand.text },
  etiket: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.metin, color: Brand.text },
  secenekler: { flexDirection: 'row', flexWrap: 'wrap', gap: Bosluk.b6 },
  secenek: {
    minHeight: TOUCH_MIN - 8,
    justifyContent: 'center',
    paddingHorizontal: Bosluk.b10,
    borderRadius: Kose.tam,
    backgroundColor: Brand.surface,
    borderWidth: 1,
    borderColor: Brand.line,
  },
  secenekSecili: { backgroundColor: Brand.lavanta, borderColor: Brand.lavanta },
  secenekYazi: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.kucuk, color: Brand.text },
});
