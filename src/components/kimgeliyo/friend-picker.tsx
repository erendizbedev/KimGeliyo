import { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Icon } from '@/components/kimgeliyo/icon';
import { Sheet, SheetButton } from '@/components/kimgeliyo/sheet';
import { UyeAvatar } from '@/components/takip/uye-ui';
import { Brand, BrandFonts } from '@/constants/brand';
import { Yazi } from '@/constants/yazi';
import { personSubtitle, type PersonSummary } from '@/lib/people-service';
import { Bosluk, Kose } from '@/constants/olcu';

const norm = (s: string) => s.toLocaleLowerCase('tr').trim();

/**
 * Davet edilecek kişileri seçme: yalnızca takip ettiğin kişiler (sunucu yalnızca onların
 * davet edilmesine izin verir). Listede ad ya da kullanıcı adıyla süzme + çoklu seçim.
 */
export function FriendPicker({
  visible,
  friends,
  value,
  onDone,
  onClose,
}: {
  visible: boolean;
  friends: PersonSummary[];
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
    return n ? friends.filter((f) => norm(f.full_name).includes(n) || (f.username ?? '').includes(n)) : friends;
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
        <View style={styles.search}>
          <Icon name="search" size={16} color={Brand.textMuted} />
          <TextInput
            value={q}
            onChangeText={setQ}
            placeholder="İsim ara"
            placeholderTextColor={Brand.textMuted}
            style={styles.searchInput}
            accessibilityLabel="Arkadaş ara"
            maxFontSizeMultiplier={1.15}
          />
        </View>
        <Pressable
          onPress={() => setPicked(allOn ? [] : friends.map((f) => f.id))}
          accessibilityRole="button"
          style={styles.all}>
          <Text style={styles.allText} maxFontSizeMultiplier={1.15}>{allOn ? 'Temizle' : 'Hepsi'}</Text>
        </Pressable>
      </View>
      {friends.length === 0 ? (
        <Text style={styles.empty}>Henüz kimseyi takip etmiyorsun. Kişileri kullanıcı adıyla bulup takip et; isteğini kabul edenleri davet edebilirsin.</Text>
      ) : (
        <FlatList
          data={list}
          keyExtractor={(f) => f.id}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingHorizontal: Bosluk.b12, paddingBottom: Bosluk.b8 }}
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
                <UyeAvatar person={item} size={38} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.name} maxFontSizeMultiplier={1.15} numberOfLines={1}>
                    {item.full_name}
                  </Text>
                  <Text style={styles.sub} maxFontSizeMultiplier={1.15} numberOfLines={1}>
                    {personSubtitle(item)}
                  </Text>
                </View>
                <View style={[styles.box, on && styles.boxOn]}>{on ? <Icon name="check" size={14} strokeWidth={3} color={Brand.black} /> : null}</View>
              </Pressable>
            );
          }}
        />
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  tools: { flexDirection: 'row', gap: Bosluk.b8, paddingHorizontal: Bosluk.b20, paddingBottom: Bosluk.b8 },
  search: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Bosluk.b8,
    height: 44,
    borderRadius: Kose.k12,
    borderWidth: 1,
    borderColor: Brand.yellowA45,
    backgroundColor: Brand.black,
    paddingHorizontal: Bosluk.b12,
  },
  searchInput: { flex: 1, height: 44, color: Brand.text, fontFamily: BrandFonts.body, fontSize: Yazi.metin, paddingVertical: 0 },
  all: { height: 44, paddingHorizontal: Bosluk.b14, borderRadius: Kose.k12, backgroundColor: Brand.surfaceRaised, justifyContent: 'center' },
  allText: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.metin, color: Brand.yellow },
  row: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b12, minHeight: 54, paddingHorizontal: Bosluk.b8, borderRadius: Kose.k12 },
  name: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.metin, color: Brand.text },
  sub: { fontFamily: BrandFonts.body, fontSize: Yazi.kucuk, color: Brand.textMuted, marginTop: 1 },
  box: { width: 24, height: 24, borderRadius: 7, borderWidth: 1.5, borderColor: Brand.checkboxLine, alignItems: 'center', justifyContent: 'center' },
  boxOn: { backgroundColor: Brand.yellow, borderColor: Brand.yellow },
  empty: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, color: Brand.textMuted, textAlign: 'center', padding: Bosluk.b24 },
});
