import { StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';

import type { IconName } from '@/components/kimgeliyo/icon-data';
import { IkonKutu, LogoYazi, YuvarlakIkonDugme } from '@/components/sevdigim';
import { Brand, BrandFonts } from '@/constants/brand';
import { Yazi } from '@/constants/yazi';
import { Bosluk, Kose, SAYFA_KENAR } from '@/constants/olcu';

/**
 * Telefonun yazı boyutu büyütülse de form satırları taşmasın diye yazı büyümesi sınırlanır (6.9).
 * Erişilebilirlik için büyüme tamamen kapatılmaz.
 */
export const FORM_YAZI_SINIRI = 1.15;

/**
 * İç sayfa üst çubuğu, geri düğmesi ekrana ait: formdan çıkmadan önce sorulabilsin ya da pencere kapansın.
 * Ölçüsü AppHeader (brand-ui) ile aynıdır: 64 yükseklik, solda geri, tam ortada logo.
 */
export function GeriCubugu({ onGeri, testID }: { onGeri: () => void; testID?: string }) {
  return (
    <View style={styles.cubuk}>
      <View style={styles.cubukLogo} pointerEvents="none">
        <LogoYazi boyut={Yazi.sayfa + 2} />
      </View>
      <YuvarlakIkonDugme testID={testID} onPress={onGeri} etiket="Geri" ikon="chevron-left" />
    </View>
  );
}

/** Yazı alanı. Yazı girilince çerçeve belirginleşir. */
export function TextRow({ icon, label, ...props }: TextInputProps & { icon: IconName; label: string }) {
  const filled = !!props.value?.trim();
  return (
    <View style={[styles.box, filled && styles.boxFilled]}>
      <IkonKutu ikon={icon} boyut={40} />
      <View style={styles.orta}>
        <Text style={styles.label} maxFontSizeMultiplier={FORM_YAZI_SINIRI} numberOfLines={1}>
          {label}
        </Text>
        <TextInput
          placeholderTextColor={Brand.textFaint}
          selectionColor={Brand.nane}
          cursorColor={Brand.nane}
          maxFontSizeMultiplier={FORM_YAZI_SINIRI}
          style={[styles.input, props.multiline && styles.inputMulti]}
          accessibilityLabel={label}
          {...props}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Bosluk.b12,
    borderWidth: 1,
    borderColor: Brand.line,
    borderRadius: Kose.k16,
    paddingHorizontal: Bosluk.b12,
    paddingVertical: Bosluk.b10,
    backgroundColor: Brand.surface,
  },
  boxFilled: { borderColor: Brand.kenarGuclu },
  orta: { flex: 1, minWidth: 0 },
  label: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, color: Brand.textMuted },
  input: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.kart, color: Brand.text, paddingVertical: Bosluk.b2, paddingHorizontal: 0, marginTop: Bosluk.b2 },
  inputMulti: { minHeight: 48, textAlignVertical: 'top' },
  cubuk: { height: 64, flexDirection: 'row', alignItems: 'center', paddingHorizontal: SAYFA_KENAR },
  cubukLogo: { position: 'absolute', top: 0, bottom: 0, left: 72, right: 72, alignItems: 'center', justifyContent: 'center' },
});
