import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/kimgeliyo/icon';
import { Sheet, SheetButton } from '@/components/kimgeliyo/sheet';
import { EtkinlikIkonu } from '@/components/sevdigim/hap';
import { Brand, BrandFonts, TOUCH_MIN } from '@/constants/brand';
import { Bosluk, Ikon, Kose, SAYFA_KENAR } from '@/constants/olcu';
import { Yazi } from '@/constants/yazi';
import { ETKIN_OLCEK } from '@/lib/arayuz-olcegi';
import { EVENT_REASONS, findReason } from '@/lib/event-reasons';
import { FAVORI_MAX, toggleFavori } from '@/lib/profil-ekleri';

/** Konum rozeti (Tasarım 351/352): burç rozetinin yanında pembe iğne + şehir. Şehir yoksa çizilmez. */
export function KonumRozeti({ city, testID = 'konum-rozet' }: { city: string | null | undefined; testID?: string }) {
  const sehir = (city ?? '').trim();
  if (!sehir) return null;
  return (
    <View style={styles.rozet} testID={testID} accessible accessibilityLabel={`Konum: ${sehir}`}>
      <Icon name="map-pin" size={Ikon.kucuk * ETKIN_OLCEK} color={Brand.pembe} strokeWidth={2.4} />
      <Text style={styles.rozetYazi} numberOfLines={1} maxFontSizeMultiplier={1.3}>
        {sehir}
      </Text>
    </View>
  );
}

/** Sevdiği etkinlikler (Tasarım 354): sayı kartının altında başlıksız haplar; ad kesilmez, sığmayan hap alt satıra iner. Seçim yoksa çizilmez. */
export function SevdigiEtkinlikler({ keys, testID = 'sevdigi-etkinlikler' }: { keys: readonly string[] | null | undefined; testID?: string }) {
  const liste = (keys ?? []).map((k) => findReason(k)).filter((r) => !!r);
  if (!liste.length) return null;
  return (
    <View style={styles.satir} testID={testID} accessible accessibilityLabel={`Sevdiği etkinlikler: ${liste.map((r) => r.label).join(', ')}`}>
      {liste.map((r) => (
        <View key={r.key} style={styles.hucre}>
          <EtkinlikIkonu reason={r.key} boyut={24} style={styles.hucreIkon} />
          <Text style={styles.hucreYazi} maxFontSizeMultiplier={1.2}>
            {r.label}
          </Text>
        </View>
      ))}
    </View>
  );
}

/**
 * Profili düzenle: en çok 3 etkinlik türü (Premium kilidi yok; yalnızca gösterim). Formda yalnız seçilenler ve "Seç" durur;
 * 40'tan fazla tür alttan açılan pencerede seçilir (form uzamasın).
 */
export function FavoriSecici({ value, onChange, testID = 'profil-favoriler' }: { value: readonly string[]; onChange: (v: string[]) => void; testID?: string }) {
  const [acik, setAcik] = useState(false);
  const dolu = value.length >= FAVORI_MAX;
  const secilenler = value.map((k) => findReason(k)).filter((r) => !!r);
  return (
    <View style={styles.favori} testID={testID}>
      <Text style={styles.etiket}>
        Sevdiğin etkinlikler ({value.length}/{FAVORI_MAX})
      </Text>
      <View style={styles.secenekler}>
        {secilenler.map((r) => (
          <Pressable
            key={r.key}
            onPress={() => onChange(toggleFavori(value, r.key))}
            hitSlop={2}
            accessibilityRole="button"
            accessibilityLabel={`${r.label}: kaldır`}
            style={({ pressed }) => [styles.secenek, pressed && { opacity: 0.7 }]}>
            <EtkinlikIkonu reason={r.key} boyut={24} style={styles.hucreIkon} />
            <Text style={styles.secenekYazi} maxFontSizeMultiplier={1.2}>
              {r.label}
            </Text>
            <Icon name="x" size={Ikon.kucuk * ETKIN_OLCEK} color={Brand.textMuted} strokeWidth={2.4} />
          </Pressable>
        ))}
        <Pressable
          testID={`${testID}-sec`}
          onPress={() => setAcik(true)}
          hitSlop={2}
          accessibilityRole="button"
          accessibilityLabel={secilenler.length ? 'Sevdiğin etkinlikleri değiştir' : 'Sevdiğin etkinlikleri seç'}
          style={({ pressed }) => [styles.secenek, styles.secDugme, pressed && { opacity: 0.7 }]}>
          <Icon name={secilenler.length ? 'notebook-pen' : 'plus'} size={Ikon.kucuk * ETKIN_OLCEK} color={Brand.lavanta} strokeWidth={2.4} />
          <Text style={[styles.secenekYazi, { color: Brand.lavanta }]} maxFontSizeMultiplier={1.2}>
            {secilenler.length ? 'Değiştir' : 'Seç'}
          </Text>
        </Pressable>
      </View>
      <Sheet visible={acik} title="Sevdiğin etkinlikler" onClose={() => setAcik(false)} tall footer={<SheetButton label="Tamam" onPress={() => setAcik(false)} />}>
        <Text style={styles.pencereNot} accessibilityLiveRegion="polite" maxFontSizeMultiplier={1.3}>
          {dolu ? `${FAVORI_MAX} seçim doldu. Değiştirmek için birini kaldır.` : `En çok ${FAVORI_MAX} tane seç, profilinde görünsün.`}
        </Text>
        <ScrollView style={styles.pencereListe} contentContainerStyle={[styles.secenekler, styles.pencereIc]}>
          {EVENT_REASONS.map((r) => {
            const secili = value.includes(r.key);
            const kapali = !secili && dolu;
            return (
              <Pressable
                key={r.key}
                testID={`${testID}-${r.key}`}
                onPress={() => onChange(toggleFavori(value, r.key))}
                disabled={kapali}
                hitSlop={2}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: secili, disabled: kapali }}
                accessibilityLabel={r.label}
                style={({ pressed }) => [styles.secenek, secili && styles.secenekSecili, kapali && { opacity: 0.5 }, pressed && { opacity: 0.7 }]}>
                <EtkinlikIkonu reason={r.key} boyut={24} style={styles.hucreIkon} />
                <Text style={[styles.secenekYazi, secili && { color: Brand.koyuYazi }]} maxFontSizeMultiplier={1.2}>
                  {r.label}
                </Text>
                {secili ? <Icon name="check" size={Ikon.kucuk * ETKIN_OLCEK} color={Brand.koyuYazi} strokeWidth={2.8} /> : null}
              </Pressable>
            );
          })}
        </ScrollView>
      </Sheet>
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
    paddingLeft: Bosluk.b8,
    paddingRight: Bosluk.b10,
    paddingVertical: 3,
    minHeight: 30,
    maxWidth: '100%',
  },
  rozetYazi: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.metin, color: Brand.text, flexShrink: 1 },
  satir: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: Bosluk.b6, marginTop: Bosluk.b10 },
  hucre: {
    maxWidth: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: Bosluk.b6,
    paddingLeft: Bosluk.b4,
    paddingRight: Bosluk.b10,
    minHeight: 32,
    borderRadius: Kose.tam,
    backgroundColor: Brand.surface,
    borderWidth: 1,
    borderColor: Brand.line,
  },
  hucreIkon: { padding: 1 },
  hucreYazi: { flexShrink: 1, fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.metin, color: Brand.text },
  favori: { gap: Bosluk.b8 },
  etiket: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.metin, color: Brand.textMuted },
  secenekler: { flexDirection: 'row', flexWrap: 'wrap', gap: Bosluk.b8 },
  secenek: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Bosluk.b6,
    maxWidth: '100%',
    minHeight: TOUCH_MIN - 4,
    paddingLeft: Bosluk.b8,
    paddingRight: Bosluk.b12,
    borderRadius: Kose.tam,
    backgroundColor: Brand.surfaceRaised,
    borderWidth: 1,
    borderColor: Brand.line,
  },
  secenekSecili: { backgroundColor: Brand.lavanta, borderColor: Brand.lavanta },
  secDugme: { paddingLeft: Bosluk.b12, backgroundColor: 'transparent', borderColor: Brand.lavanta },
  secenekYazi: { flexShrink: 1, fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.metin, color: Brand.text },
  pencereNot: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, lineHeight: 20, color: Brand.textMuted, paddingHorizontal: SAYFA_KENAR, marginBottom: Bosluk.b10 },
  pencereListe: { flex: 1 },
  pencereIc: { paddingHorizontal: SAYFA_KENAR, paddingBottom: Bosluk.b16 },
});
