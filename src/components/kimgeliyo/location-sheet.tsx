import { useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { Sheet, SheetButton } from '@/components/kimgeliyo/sheet';
import { Brand, BrandFonts } from '@/constants/brand';
import { mapsUrl, type EventLocation } from '@/lib/kimgeliyo-service';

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
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, gap: 12 }} keyboardShouldPersistTaps="handled">
        <View style={styles.chips}>
          {QUICK.map((q) => (
            <Pressable key={q} onPress={() => setName(q)} style={[styles.chip, name === q && styles.chipOn]} accessibilityRole="button">
              <Text style={[styles.chipText, name === q && { color: Brand.black }]}>{q}</Text>
            </Pressable>
          ))}
        </View>
        <Text style={styles.label}>Yer adı</Text>
        <TextInput value={name} onChangeText={setName} placeholder="Örn. Moda Sahili" placeholderTextColor={Brand.textMuted} style={styles.input} maxLength={80} />
        <Text style={styles.label}>Adres</Text>
        <TextInput
          value={address}
          onChangeText={setAddress}
          placeholder="Mahalle, sokak, ilçe, şehir"
          placeholderTextColor={Brand.textMuted}
          style={[styles.input, { height: 84, textAlignVertical: 'top', paddingTop: 12 }]}
          multiline
          maxLength={200}
        />
        <Pressable
          disabled={!has}
          onPress={() => Linking.openURL(mapsUrl({ name, address }))}
          accessibilityRole="link"
          style={({ pressed }) => [styles.map, !has && { opacity: 0.4 }, pressed && { opacity: 0.7 }]}>
          <Text style={styles.mapText}>📍 Haritada gör</Text>
        </Pressable>
      </ScrollView>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 14, height: 40, borderRadius: 20, backgroundColor: Brand.surfaceRaised, justifyContent: 'center' },
  chipOn: { backgroundColor: Brand.yellow },
  chipText: { fontFamily: BrandFonts.bodyMedium, fontSize: 14, color: Brand.text },
  label: { fontFamily: BrandFonts.bodySemiBold, fontSize: 12, letterSpacing: 1.2, color: Brand.yellow, marginBottom: -4 },
  input: {
    height: 52,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: Brand.yellow,
    paddingHorizontal: 14,
    color: Brand.text,
    fontFamily: BrandFonts.body,
    fontSize: 16,
  },
  map: { height: 50, borderRadius: 14, borderWidth: 1, borderColor: Brand.line, alignItems: 'center', justifyContent: 'center' },
  mapText: { fontFamily: BrandFonts.bodySemiBold, fontSize: 16, color: Brand.yellow },
});
