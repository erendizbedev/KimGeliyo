import { useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { Sheet, SheetButton } from '@/components/kimgeliyo/sheet';
import { CizgiDugme } from '@/components/sevdigim';
import { Brand, BrandFonts } from '@/constants/brand';
import { useKlavyeKaydirma } from '@/hooks/use-klavye';
import { mapsUrl, type EventLocation } from '@/lib/kimgeliyo-service';
import { Yazi } from '@/constants/yazi';
import { Bosluk, Kose, SAYFA_KENAR } from '@/constants/olcu';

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
          label={has ? 'Konumu kaydet' : 'Yer eklemeden devam et'}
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
        contentContainerStyle={styles.icerik}
        keyboardShouldPersistTaps="handled">
        <View style={styles.chips}>
          {QUICK.map((q) => (
            <Pressable key={q} onPress={() => setName(q)} hitSlop={2} style={[styles.chip, name === q && styles.chipOn]} accessibilityRole="button" accessibilityState={{ selected: name === q }}>
              <Text style={[styles.chipText, name === q && { color: Brand.koyuYazi }]} maxFontSizeMultiplier={1.15}>
                {q}
              </Text>
            </Pressable>
          ))}
        </View>
        <Text style={styles.label} maxFontSizeMultiplier={1.15}>
          Yer adı
        </Text>
        <TextInput value={name} onChangeText={setName} placeholder="Örn. Moda Sahili" placeholderTextColor={Brand.textFaint}
          selectionColor={Brand.nane}
          cursorColor={Brand.nane} style={styles.input} maxLength={80} accessibilityLabel="Yer adı" maxFontSizeMultiplier={1.15} />
        <Text style={styles.label} maxFontSizeMultiplier={1.15}>
          Adres
        </Text>
        <TextInput
          value={address}
          onChangeText={setAddress}
          placeholder="Mahalle, sokak, ilçe, şehir"
          placeholderTextColor={Brand.textFaint}
          selectionColor={Brand.nane}
          cursorColor={Brand.nane}
          style={[styles.input, styles.inputMulti]}
          maxFontSizeMultiplier={1.15}
          multiline
          accessibilityLabel="Adres"
          maxLength={200}
        />
        <CizgiDugme
          etiket="Haritada gör"
          ikon="map-pin"
          ikonRengi={Brand.lavanta}
          yukseklik={52}
          kapali={!has}
          onPress={() => void Linking.openURL(mapsUrl({ name, address })).catch(() => undefined)}
        />
      </ScrollView>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  icerik: { paddingHorizontal: SAYFA_KENAR, gap: Bosluk.b8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Bosluk.b8 },
  chip: { paddingHorizontal: Bosluk.b16, minHeight: 48, borderRadius: Kose.tam, borderWidth: 1, borderColor: Brand.kenarGuclu, justifyContent: 'center' },
  chipOn: { backgroundColor: Brand.lavanta, borderColor: Brand.lavanta },
  chipText: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.metin, color: Brand.text },
  label: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, color: Brand.textMuted, marginTop: Bosluk.b4 },
  input: {
    minHeight: 52,
    borderRadius: Kose.k16,
    borderWidth: 1,
    borderColor: Brand.kenarGuclu,
    backgroundColor: Brand.black,
    paddingHorizontal: Bosluk.b14,
    color: Brand.text,
    fontFamily: BrandFonts.bodyMedium,
    fontSize: Yazi.kart,
  },
  inputMulti: { minHeight: 76, textAlignVertical: 'top', paddingTop: Bosluk.b12, marginBottom: Bosluk.b8 },
});
