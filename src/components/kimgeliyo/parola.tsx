import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Icon } from '@/components/kimgeliyo/icon';
import { FORM_YAZI_SINIRI } from '@/components/kimgeliyo/form-row';
import { GradyanDugme } from '@/components/sevdigim';
import { Brand, BrandFonts } from '@/constants/brand';
import { Yazi } from '@/constants/yazi';
import { errorToMessage } from '@/lib/errors';
import { MAX_PAROLA } from '@/lib/kimgeliyo-service';
import { Bosluk, Kose } from '@/constants/olcu';
import { dokunus } from '@/lib/dokunus';

/**
 * Etkinlik parolası: sahip kurarken koyar, davetli etkinlik başlayınca girer
 * (tasarım 18: /mnt/project-files/tasarim/parola/18-olusturma-parola.png).
 */

/** Kilit ikonlu, gizli yazılan parola alanı; göz düğmesiyle gösterilir/gizlenir. */
export function ParolaAlani({
  value,
  onChangeText,
  label = 'Etkinlik parolası',
  error,
  onSubmitEditing,
  testID,
}: {
  value: string;
  onChangeText: (v: string) => void;
  label?: string;
  error?: boolean;
  onSubmitEditing?: () => void;
  testID?: string;
}) {
  const [goster, setGoster] = useState(false);
  return (
    <View style={[styles.field, error && { borderColor: Brand.danger }]}>
      <View style={styles.fieldIcon}>
        <Icon name="lock" size={18} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.fieldLabel} maxFontSizeMultiplier={FORM_YAZI_SINIRI} numberOfLines={1}>
          {label}
        </Text>
        <TextInput
          testID={testID}
          value={value}
          onChangeText={onChangeText}
          secureTextEntry={!goster}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="off"
          textContentType="none"
          maxLength={MAX_PAROLA}
          returnKeyType="done"
          onSubmitEditing={onSubmitEditing}
          placeholder="Parolayı yaz"
          placeholderTextColor={Brand.textMuted}
          maxFontSizeMultiplier={FORM_YAZI_SINIRI}
          accessibilityLabel={label}
          style={styles.input}
        />
      </View>
      <Pressable
        onPress={() => setGoster((g) => !g)}
        accessibilityRole="button"
        accessibilityLabel={goster ? 'Parolayı gizle' : 'Parolayı göster'}
        hitSlop={6}
        style={({ pressed }) => [styles.eye, pressed && { opacity: 0.7 }]}>
        <Icon name={goster ? 'eye-off' : 'eye'} size={20} color={Brand.textMuted} />
      </Pressable>
    </View>
  );
}

/** Oluşturma ekranının en altındaki "Etkinlik için parola olsun mu?" kutusu. */
export function EtkinlikParolaSecimi({
  acik,
  onToggle,
  parola,
  onParola,
  hata,
}: {
  acik: boolean;
  onToggle: () => void;
  parola: string;
  onParola: (v: string) => void;
  /** Gösterilecek satır içi hata (ör. 4 karakterden kısa). */
  hata?: string;
}) {
  return (
    <View style={styles.box} testID="etkinlik-parola">
      <Pressable
        onPress={onToggle}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: acik }}
        accessibilityLabel="Etkinlik için parola olsun mu?"
        style={styles.toggleRow}>
        <View style={[styles.check, acik && styles.checkOn]}>{acik ? <Icon name="check" size={16} strokeWidth={3} color={Brand.black} /> : null}</View>
        <View style={{ flex: 1 }}>
          <Text style={styles.toggleTitle} maxFontSizeMultiplier={FORM_YAZI_SINIRI}>
            Etkinlik için parola olsun mu?
          </Text>
          <Text style={styles.toggleSub} maxFontSizeMultiplier={FORM_YAZI_SINIRI}>
            Katılanlar etkinlikte bu parolayı girer.
          </Text>
        </View>
      </Pressable>
      {acik ? (
        <>
          <ParolaAlani value={parola} onChangeText={onParola} error={!!hata} testID="etkinlik-parola-alani" />
          <Text style={[styles.hint, hata ? styles.hintErr : null]} accessibilityLiveRegion="polite" maxFontSizeMultiplier={FORM_YAZI_SINIRI}>
            {hata || 'En az 4 karakter'}
          </Text>
        </>
      ) : null}
    </View>
  );
}

/**
 * Davetlinin etkinlik ekranındaki kartı: etkinlik başlayınca parolayı girer.
 * tamam: parola zaten girildi (başarı hâli gösterilir).
 */
export function ParolaGirKarti({ tamam, onGonder }: { tamam: boolean; onGonder: (parola: string) => Promise<void> }) {
  const [parola, setParola] = useState('');
  const [hata, setHata] = useState('');
  const [gonderiliyor, setGonderiliyor] = useState(false);

  if (tamam) {
    return (
      <View style={[styles.box, styles.okBox]} testID="parola-tamam" accessibilityLiveRegion="polite">
        <View style={styles.toggleRow}>
          <View style={[styles.check, styles.checkOn]}>
            <Icon name="check" size={16} strokeWidth={3} color={Brand.black} />
          </View>
          <Text style={[styles.toggleTitle, { flex: 1 }]}>Parola doğru, katılımın işlendi</Text>
        </View>
      </View>
    );
  }

  async function gonder() {
    if (gonderiliyor) return;
    if (!parola.trim()) {
      dokunus('eksik');
      setHata('Parolayı yaz.');
      return;
    }
    setHata('');
    setGonderiliyor(true);
    try {
      await onGonder(parola);
    } catch (e) {
      dokunus('eksik');
      setHata(errorToMessage(e, 'Gönderilemedi.'));
      setGonderiliyor(false);
    }
  }

  return (
    <View style={[styles.box, styles.askBox]} testID="parola-gir">
      <Text style={styles.toggleTitle}>Parolayı gir</Text>
      <Text style={styles.toggleSub}>Etkinlik başladı. Düzenleyenin verdiği parolayı gir.</Text>
      <ParolaAlani
        value={parola}
        onChangeText={(v) => {
          setParola(v);
          if (hata) setHata('');
        }}
        label="Parola"
        error={!!hata}
        onSubmitEditing={() => void gonder()}
        testID="parola-gir-alani"
      />
      {hata ? (
        <Text style={[styles.hint, styles.hintErr]} accessibilityLiveRegion="polite">
          {hata}
        </Text>
      ) : null}
      <GradyanDugme etiket="Gönder" onPress={() => void gonder()} yukleniyor={gonderiliyor} yukseklik={52} testID="parola-gonder" />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { marginTop: Bosluk.b18, padding: Bosluk.b16, gap: Bosluk.b12, borderRadius: Kose.k16, borderWidth: 1.5, borderColor: Brand.line, backgroundColor: Brand.surface },
  // Etkinlik ekranındaki kart: diğer kartlarla aynı aralık, köşe ve kenar.
  askBox: { marginTop: Bosluk.b10, borderRadius: Kose.k24, borderWidth: 1, padding: Bosluk.b14, gap: Bosluk.b10 },
  okBox: { marginTop: Bosluk.b10, borderRadius: Kose.k24, borderWidth: 1, padding: Bosluk.b14, borderColor: Brand.success },
  toggleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: Bosluk.b12 },
  check: {
    width: 26,
    height: 26,
    borderRadius: Kose.k8,
    borderWidth: 2,
    borderColor: Brand.yellow,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  checkOn: { backgroundColor: Brand.yellow },
  toggleTitle: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kart, color: Brand.text },
  toggleSub: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, lineHeight: 19, color: Brand.textMuted, marginTop: Bosluk.b2 },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Bosluk.b12,
    minHeight: 56,
    borderWidth: 1.5,
    borderColor: Brand.line,
    borderRadius: Kose.k12,
    paddingHorizontal: Bosluk.b12,
    paddingVertical: Bosluk.b8,
    backgroundColor: Brand.surfaceRaised,
  },
  fieldIcon: { width: 34, height: 34, borderRadius: Kose.k12, backgroundColor: Brand.yellowSoft, alignItems: 'center', justifyContent: 'center' },
  fieldLabel: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kucuk, letterSpacing: 0.9, textTransform: 'uppercase', color: Brand.yellow },
  input: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, color: Brand.text, paddingVertical: Bosluk.b2, paddingHorizontal: 0, marginTop: Bosluk.b2 },
  eye: { width: 40, height: 40, borderRadius: Kose.k12, backgroundColor: Brand.surface, alignItems: 'center', justifyContent: 'center' },
  hint: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, color: Brand.textMuted, marginTop: -4 },
  hintErr: { color: Brand.danger },
});
