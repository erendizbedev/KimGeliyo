import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';

import { Icon } from '@/components/kimgeliyo/icon';
import type { IconName } from '@/components/kimgeliyo/icon-data';
import { Brand, BrandFonts } from '@/constants/brand';

/** Dokununca pencere açan form satırı (sarı çerçeveli). */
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
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${value || placeholder}`}
      style={({ pressed }) => [styles.box, error && { borderColor: Brand.danger }, pressed && { backgroundColor: Brand.surfaceRaised }]}>
      <View style={styles.iconWrap}>
        <Icon name={icon} size={22} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.label}>{label}</Text>
        <Text style={[styles.value, !value && { color: Brand.textMuted }]} numberOfLines={2}>
          {value || placeholder}
        </Text>
        {children}
      </View>
      <Icon name="chevron-right" size={20} color={Brand.textMuted} />
    </Pressable>
  );
}

/** Yazı alanı (sarı çerçeveli). */
export function TextRow({ icon, label, ...props }: TextInputProps & { icon: IconName; label: string }) {
  return (
    <View style={[styles.box, { alignItems: 'flex-start' }]}>
      <View style={[styles.iconWrap, { marginTop: 2 }]}>
        <Icon name={icon} size={22} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.label}>{label}</Text>
        <TextInput
          placeholderTextColor={Brand.textMuted}
          style={[styles.input, props.multiline && { minHeight: 72, textAlignVertical: 'top' }]}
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
    gap: 12,
    minHeight: 72,
    borderWidth: 1.5,
    borderColor: 'rgba(242,183,5,0.55)',
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: Brand.surface,
  },
  iconWrap: { width: 40, height: 40, borderRadius: 12, backgroundColor: Brand.yellowSoft, alignItems: 'center', justifyContent: 'center' },
  label: { fontFamily: BrandFonts.bodySemiBold, fontSize: 12, letterSpacing: 1.1, textTransform: 'uppercase', color: Brand.yellow },
  value: { fontFamily: BrandFonts.bodyMedium, fontSize: 16, color: Brand.text, marginTop: 3 },
  input: { fontFamily: BrandFonts.body, fontSize: 16, color: Brand.text, paddingVertical: 4, marginTop: 2 },
});
