import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';

import { Icon } from '@/components/kimgeliyo/icon';
import type { IconName } from '@/components/kimgeliyo/icon-data';
import { Brand, BrandFonts } from '@/constants/brand';
import { Yazi } from '@/constants/yazi';
import { Bosluk, Kose } from '@/constants/olcu';

/**
 * Telefonun yazı boyutu büyütülse de form satırları taşmasın diye yazı büyümesi sınırlanır (6.9).
 * Erişilebilirlik için büyüme tamamen kapatılmaz.
 */
export const FORM_YAZI_SINIRI = 1.15;

/**
 * Dokununca alttan pencere açan form satırı.
 * Boşken ince çerçeve ve aşağı ok; seçim yapılınca sarı çerçeve ve onay işareti.
 */
export function PickerRow({
  icon,
  label,
  value,
  placeholder,
  onPress,
  error,
  children,
}: {
  icon: IconName;
  label: string;
  value?: string;
  placeholder: string;
  onPress: () => void;
  error?: boolean;
  children?: ReactNode;
}) {
  const filled = !!value;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${value || placeholder}`}
      style={({ pressed }) => [styles.box, filled && styles.boxFilled, error && { borderColor: Brand.danger }, pressed && { backgroundColor: Brand.surfaceRaised }]}>
      <View style={[styles.iconWrap, filled && styles.iconWrapFilled]}>
        <Icon name={icon} size={18} color={filled ? Brand.black : Brand.yellow} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.label} maxFontSizeMultiplier={FORM_YAZI_SINIRI} numberOfLines={1}>
          {label}
        </Text>
        <Text style={[styles.value, !filled && styles.placeholder]} numberOfLines={2} maxFontSizeMultiplier={FORM_YAZI_SINIRI}>
          {value || placeholder}
        </Text>
        {children}
      </View>
      <View style={[styles.chev, filled && styles.chevFilled]}>
        <Icon name={filled ? 'check' : 'chevron-down'} size={14} strokeWidth={2.6} color={filled ? Brand.black : Brand.yellow} />
      </View>
    </Pressable>
  );
}

/** Yazı alanı. Yazı girilince çerçeve sarıya döner. */
export function TextRow({ icon, label, ...props }: TextInputProps & { icon: IconName; label: string }) {
  const filled = !!props.value?.trim();
  return (
    <View style={[styles.box, { alignItems: 'flex-start' }, filled && styles.boxFilled]}>
      <View style={[styles.iconWrap, { marginTop: 1 }]}>
        <Icon name={icon} size={18} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.label} maxFontSizeMultiplier={FORM_YAZI_SINIRI} numberOfLines={1}>
          {label}
        </Text>
        <TextInput
          placeholderTextColor={Brand.textMuted}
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
    alignItems: 'center',
    gap: Bosluk.b12,
    minHeight: 60,
    borderWidth: 1,
    borderColor: Brand.yellowA28,
    borderRadius: Kose.k12,
    paddingHorizontal: Bosluk.b12,
    paddingVertical: Bosluk.b10,
    backgroundColor: Brand.surface,
  },
  boxFilled: { borderColor: Brand.yellow },
  iconWrap: { width: 34, height: 34, borderRadius: Kose.k12, backgroundColor: Brand.yellowSoft, alignItems: 'center', justifyContent: 'center' },
  iconWrapFilled: { backgroundColor: Brand.yellow },
  label: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kucuk, letterSpacing: 0.9, textTransform: 'uppercase', color: Brand.yellow },
  value: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.metin, color: Brand.text, marginTop: Bosluk.b2 },
  placeholder: { fontFamily: BrandFonts.body, color: Brand.textMuted },
  chev: { width: 26, height: 26, borderRadius: 13, backgroundColor: Brand.surfaceRaised, alignItems: 'center', justifyContent: 'center' },
  chevFilled: { backgroundColor: Brand.yellow },
  input: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, color: Brand.text, paddingVertical: Bosluk.b2, paddingHorizontal: 0, marginTop: Bosluk.b2 },
  inputMulti: { minHeight: 48, textAlignVertical: 'top' },
});
