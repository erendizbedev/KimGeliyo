import { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { FriendAvatar } from '@/components/kimgeliyo/friend-avatar';
import { Sheet, SheetButton } from '@/components/kimgeliyo/sheet';
import { Brand, BrandFonts } from '@/constants/brand';
import type { Friend } from '@/lib/demo-friends';

const norm = (s: string) => s.toLocaleLowerCase('tr').trim();

/** Arkadaş seçimi: arama + çoklu seçim. */
export function FriendPicker({
  visible,
  friends,
  value,
  onDone,
  onClose,
}: {
  visible: boolean;
  friends: Friend[];
  value: string[];
  onDone: (ids: string[]) => void;
  onClose: () => void;
}) {
  const [picked, setPicked] = useState<string[]>(value);
  const [q, setQ] = useState('');
  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      setPicked(value);
      setQ('');
    }
  }

  const list = useMemo(() => {
    const n = norm(q);
    return n ? friends.filter((f) => norm(f.full_name).includes(n) || f.username.includes(n)) : friends;
  }, [friends, q]);

  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const allOn = friends.length > 0 && picked.length === friends.length;

  return (
    <Sheet
      visible={visible}
      title="Kimler gelsin?"
      onClose={onClose}
      tall
      footer={
        <SheetButton
          label={picked.length ? `${picked.length} kişiyi seç` : 'Kişi seç'}
          disabled={!picked.length}
          onPress={() => {
            onDone(picked);
            onClose();
          }}
        />
      }>
      <View style={styles.tools}>
        <TextInput
          value={q}
          onChangeText={setQ}
          placeholder="İsim ara"
          placeholderTextColor={Brand.textMuted}
          style={styles.search}
          accessibilityLabel="Arkadaş ara"
        />
        <Pressable
          onPress={() => setPicked(allOn ? [] : friends.map((f) => f.id))}
          accessibilityRole="button"
          style={styles.all}>
          <Text style={styles.allText}>{allOn ? 'Temizle' : 'Hepsi'}</Text>
        </Pressable>
      </View>
      {friends.length === 0 ? (
        <Text style={styles.empty}>Henüz arkadaşın yok.</Text>
      ) : (
        <FlatList
          data={list}
          keyExtractor={(f) => f.id}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingHorizontal: 12, paddingBottom: 8 }}
          ListEmptyComponent={<Text style={styles.empty}>Bulunamadı.</Text>}
          renderItem={({ item }) => {
            const on = picked.includes(item.id);
            return (
              <Pressable
                onPress={() => toggle(item.id)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
                accessibilityLabel={item.full_name}
                style={({ pressed }) => [styles.row, pressed && { backgroundColor: Brand.surfaceRaised }]}>
                <FriendAvatar look={item.avatar} size={46} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.name}>{item.full_name}</Text>
                  <Text style={styles.sub}>
                    @{item.username} · {item.city}
                  </Text>
                </View>
                <View style={[styles.box, on && styles.boxOn]}>{on ? <Text style={styles.tick}>✓</Text> : null}</View>
              </Pressable>
            );
          }}
        />
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  tools: { flexDirection: 'row', gap: 10, paddingHorizontal: 20, paddingBottom: 10 },
  search: {
    flex: 1,
    height: 48,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: Brand.yellow,
    paddingHorizontal: 14,
    color: Brand.text,
    fontFamily: BrandFonts.body,
    fontSize: 16,
  },
  all: { height: 48, paddingHorizontal: 16, borderRadius: 14, backgroundColor: Brand.surfaceRaised, justifyContent: 'center' },
  allText: { fontFamily: BrandFonts.bodySemiBold, fontSize: 15, color: Brand.yellow },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, paddingHorizontal: 8, borderRadius: 14 },
  name: { fontFamily: BrandFonts.bodyMedium, fontSize: 16, color: Brand.text },
  sub: { fontFamily: BrandFonts.body, fontSize: 13, color: Brand.textMuted, marginTop: 2 },
  box: { width: 28, height: 28, borderRadius: 8, borderWidth: 2, borderColor: Brand.line, alignItems: 'center', justifyContent: 'center' },
  boxOn: { backgroundColor: Brand.yellow, borderColor: Brand.yellow },
  tick: { fontFamily: BrandFonts.bodySemiBold, fontSize: 16, color: Brand.black },
  empty: { fontFamily: BrandFonts.body, fontSize: 15, color: Brand.textMuted, textAlign: 'center', padding: 24 },
});
