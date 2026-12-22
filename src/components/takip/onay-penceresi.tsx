import { useCallback, useEffect, useRef, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { CizgiDugme } from '@/components/sevdigim';
import { onayPenceresiKaydet, type OnaySorusu } from '@/components/takip/onay';
import { Brand, BrandFonts } from '@/constants/brand';
import { Bosluk, Kose, SAYFA_KENAR } from '@/constants/olcu';
import { Yazi } from '@/constants/yazi';

/**
 * Tek onay penceresi (silme, çıkış, vazgeçme): ortada kart, solda "Vazgeç", sağda pembe onay.
 * Kökte bir kez çizilir (src/app/_layout.tsx); `confirmAction` ile açılır. Dışına ya da geri tuşuna basmak = Vazgeç.
 */
export function OnayPenceresi() {
  const [soru, setSoru] = useState<OnaySorusu | null>(null);
  const acik = useRef<OnaySorusu | null>(null);

  const cevapla = useCallback((evet: boolean) => {
    const s = acik.current;
    acik.current = null;
    setSoru(null);
    s?.bitir(evet);
  }, []);

  useEffect(() => {
    const birak = onayPenceresiKaydet((s) => {
      // Üst üste iki soru gelirse öncekine "Vazgeç" sayılır.
      acik.current?.bitir(false);
      acik.current = s;
      setSoru(s);
    });
    return () => {
      birak();
      acik.current?.bitir(false);
      acik.current = null;
    };
  }, []);

  if (!soru) return null;
  return (
    <Modal visible transparent animationType="fade" onRequestClose={() => cevapla(false)} statusBarTranslucent>
      <View style={styles.kok}>
        <Pressable style={StyleSheet.absoluteFill} onPress={() => cevapla(false)} accessibilityLabel="Vazgeç" />
        <View style={styles.kart} accessibilityViewIsModal testID="onay-penceresi">
          <Text style={styles.baslik} accessibilityRole="header" maxFontSizeMultiplier={1.3}>
            {soru.baslik}
          </Text>
          {soru.metin ? (
            <Text style={styles.metin} maxFontSizeMultiplier={1.3}>
              {soru.metin}
            </Text>
          ) : null}
          <View style={styles.dugmeler}>
            <CizgiDugme etiket="Vazgeç" yukseklik={52} testID="onay-vazgec" onPress={() => cevapla(false)} style={styles.yarim} />
            <CizgiDugme etiket={soru.onay} yukseklik={52} renk={Brand.pembe} testID="onay-evet" onPress={() => cevapla(true)} style={[styles.yarim, styles.evet]} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  kok: { flex: 1, justifyContent: 'center', paddingHorizontal: SAYFA_KENAR, backgroundColor: Brand.scrim },
  kart: { backgroundColor: Brand.surface, borderRadius: Kose.k24, borderWidth: 1, borderColor: Brand.line, padding: Bosluk.b20, gap: Bosluk.b8 },
  baslik: { fontFamily: BrandFonts.bold, fontSize: Yazi.bolum + 2, lineHeight: 26, letterSpacing: -0.3, color: Brand.text },
  metin: { fontFamily: BrandFonts.body, fontSize: Yazi.metin + 1, lineHeight: 21, color: Brand.textMuted },
  dugmeler: { flexDirection: 'row', gap: Bosluk.b10, marginTop: Bosluk.b12 },
  yarim: { flex: 1 },
  evet: { borderColor: Brand.pembe },
});
