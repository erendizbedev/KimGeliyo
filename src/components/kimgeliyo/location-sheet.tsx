import { useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { Icon } from '@/components/kimgeliyo/icon';
import { Sheet, SheetButton } from '@/components/kimgeliyo/sheet';
import { Brand, BrandFonts } from '@/constants/brand';
import { useKlavyeKaydirma } from '@/hooks/use-klavye';
import { mapsUrl, type EventLocation } from '@/lib/kimgeliyo-service';
import { Yazi } from '@/constants/yazi';
import { Bosluk, Kose } from '@/constants/olcu';

const QUICK = ['Benim evim', 'Kafe', 'Restoran', 'Halı saha', 'Park', 'Ofis'];

/** Konum: yer adı + adres; "Haritada gör" telefondaki harita uygulamasını açar. */
export function LocationSheet({
  visible,
  value,
  onDone,
  onClose,
}: {
  visible: boolean;
  value: EventLocation | null;
  onDone: (loc: EventLocation | null) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState(value?.name ?? '');
  const [address, setAddress] = useState(value?.address ?? '');
  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      setName(value?.name ?? '');
      setAddress(value?.address ?? '');
    }
  }
  const has = !!(name.trim() || address.trim());
  const { ref: kaydirmaRef, onScroll, scrollEventThrottle } = useKlavyeKaydirma();

  return (
    <Sheet
      visible={visible}
      title="Nerede?"
      onClose={onClose}
      footer={
        <SheetButton
          label={has ? 'Konumu kaydet' : 'Konumsuz devam et'}
          onPress={() => {
            onDone(has ? { name: name.trim(), address: address.trim() } : null);
            onClose();
          }}
        />
      }>
      <ScrollView
        ref={kaydirmaRef}
        onScroll={onScroll}
        scrollEventThrottle={scrollEventThrottle}
        contentContainerStyle={{ paddingHorizontal: Bosluk.b20, gap: Bosluk.b12 }}
        keyboardShouldPersistTaps="handled">
        <View style={styles.chips}>
          {QUICK.map((q) => (
            <Pressable key={q} onPress={() => setName(q)} style={[styles.chip, name === q && styles.chipOn]} accessibilityRole="button">
              <Text style={[styles.chipText, name === q && { color: Brand.black }]} maxFontSizeMultiplier={1.15}>
                {q}
              </Text>
            </Pressable>
          ))}
        </View>
        <Text style={styles.label} maxFontSizeMultiplier={1.15}>
          Yer adı
        </Text>
        <TextInput value={name} onChangeText={setName} placeholder="Örn. Moda Sahili" placeholderTextColor={Brand.textMuted} style={styles.input} maxLength={80} maxFontSizeMultiplier={1.15} />
        <Text style={styles.label} maxFontSizeMultiplier={1.15}>
          Adres
        </Text>
        <TextInput
          value={address}
          onChangeText={setAddress}
          placeholder="Mahalle, sokak, ilçe, şehir"
          placeholderTextColor={Brand.textMuted}
          style={[styles.input, styles.inputMulti]}
          maxFontSizeMultiplier={1.15}
          multiline
          maxLength={200}
        />
        <Pressable
          disabled={!has}
          onPress={() => Linking.openURL(mapsUrl({ name, address }))}
          accessibilityRole="link"
          style={({ pressed }) => [styles.map, !has && { opacity: 0.4 }, pressed && { opacity: 0.7 }]}>
          <Icon name="map-pin" size={16} />
          <Text style={styles.mapText} maxFontSizeMultiplier={1.15}>
            Haritada gör
          </Text>
        </Pressable>
      </ScrollView>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Bosluk.b6 },
  chip: { paddingHorizontal: Bosluk.b14, height: 40, borderRadius: Kose.k16, backgroundColor: Brand.surfaceRaised, justifyContent: 'center' },
  chipOn: { backgroundColor: Brand.yellow },
  chipText: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.govde, color: Brand.text },
  label: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kucuk, letterSpacing: 1.2, textTransform: 'uppercase', color: Brand.textMuted, marginBottom: -4 },
  input: {
    height: 52,
    borderRadius: Kose.k12,
    borderWidth: 1.5,
    borderColor: Brand.line,
    backgroundColor: Brand.black,
    paddingHorizontal: Bosluk.b12,
    color: Brand.text,
    fontFamily: BrandFonts.body,
    fontSize: Yazi.govde,
  },
  inputMulti: { height: 76, textAlignVertical: 'top', paddingTop: Bosluk.b10 },
  map: { height: 46, borderRadius: Kose.k12, borderWidth: 1.5, borderColor: Brand.line, flexDirection: 'row', gap: Bosluk.b8, alignItems: 'center', justifyContent: 'center' },
  mapText: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.govde, color: Brand.yellow },
});
