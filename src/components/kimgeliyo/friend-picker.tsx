import { useMemo, useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/kimgeliyo/icon';
import {
  AuroraArkaPlan,
  EtkinlikIkonu,
  GradyanDugme,
  HarfAvatar,
  Kart,
  LogoYazi,
  YuvarlakIkonDugme,
} from '@/components/sevdigim';
import { Brand, BrandFonts, TOUCH_MIN } from '@/constants/brand';
import { Bosluk, Kose } from '@/constants/olcu';
import { Yazi } from '@/constants/yazi';
import { dokunus } from '@/lib/dokunus';
import { personSubtitle, type PersonSummary } from '@/lib/people-service';

const norm = (s: string) => s.toLocaleLowerCase('tr').trim();

/**
 * Davet Et (Sevdiğim Tasarım 49): tam ekran kişi seçici. Yalnızca takip ettiğin kişiler
 * (sunucu yalnızca onların davet edilmesine izin verir); ad ya da kullanıcı adıyla süzme + çoklu seçim.
 * Üst çubuk iç sayfa standardında (geri, ortada logo; AppHeader ile aynı ölçü). Gradyan yalnız "Tamam" ana eyleminde;
 * arama kutusu ve seçili satır sade (ince belirgin kenar / düz lavanta).
 */
export function FriendPicker({
  visible,
  friends,
  value,
  onDone,
  onClose,
  baslik,
  reason,
}: {
  visible: boolean;
  friends: PersonSummary[];
  value: string[];
  onDone: (ids: string[]) => void;
  onClose: () => void;
  /** Başlığın altındaki etkinlik adı. */
  baslik?: string;
  /** Sağ üstteki etkinlik ikonu. */
  reason?: string | null;
}) {
  const insets = useSafeAreaInsets();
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

  const toggle = (id: string) => {
    dokunus('hafif');
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  };
  const allOn = friends.length > 0 && picked.length === friends.length;

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={[styles.kok, { paddingTop: insets.top }]}>
        <AuroraArkaPlan />
        <View style={styles.ustCubuk}>
          <YuvarlakIkonDugme ikon="chevron-left" etiket="Geri" onPress={onClose} testID="davet-geri" />
          <View style={styles.logo}>
            <LogoYazi boyut={Yazi.sayfa + 2} />
          </View>
          <View style={styles.bosluk} />
        </View>
        <View style={styles.baslikSatir}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.baslik} accessibilityRole="header" maxFontSizeMultiplier={1.15} numberOfLines={1}>
              Davet Et
            </Text>
            {baslik ? (
              <Text style={styles.alt} numberOfLines={1} maxFontSizeMultiplier={1.2}>
                {baslik}
              </Text>
            ) : null}
          </View>
          {reason ? <EtkinlikIkonu reason={reason} boyut={64} /> : null}
        </View>

        <View style={styles.ara}>
          <View style={styles.araIc}>
            <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              <Icon name="search" size={20} color={Brand.lavanta} strokeWidth={2.4} />
            </View>
            <TextInput
              value={q}
              onChangeText={setQ}
              placeholder="Arkadaş ara"
              placeholderTextColor={Brand.textMuted}
              style={styles.araInput}
              accessibilityLabel="Arkadaş ara"
              selectionColor={Brand.nane}
              maxFontSizeMultiplier={1.15}
            />
          </View>
        </View>

        {friends.length ? (
          <View style={styles.listeBaslik}>
            <Text style={styles.listeBaslikYazi} numberOfLines={1}>
              Takip ettiklerin · {friends.length}
            </Text>
            <Pressable
              onPress={() => {
                dokunus('hafif');
                setPicked(allOn ? [] : friends.map((f) => f.id));
              }}
              accessibilityRole="button"
              accessibilityLabel={allOn ? 'Seçimi temizle' : `Hepsini seç, ${friends.length} kişi`}
              hitSlop={8}
              style={styles.hepsi}>
              <Text style={styles.hepsiYazi} maxFontSizeMultiplier={1.15}>
                {allOn ? 'Temizle' : 'Hepsi'}
              </Text>
            </Pressable>
          </View>
        ) : null}

        {friends.length === 0 ? (
          <Text style={styles.empty}>Henüz kimseyi takip etmiyorsun. Kişileri kullanıcı adıyla bulup takip et; isteğini kabul edenleri davet edebilirsin.</Text>
        ) : (
          <FlatList
            data={list}
            keyExtractor={(f) => f.id}
            keyboardShouldPersistTaps="handled"
            style={{ flex: 1 }}
            contentContainerStyle={styles.liste}
            ListEmptyComponent={<Text style={styles.empty}>Bulunamadı.</Text>}
            renderItem={({ item }) => {
              const on = picked.includes(item.id);
              const ic = (
                <View style={styles.satir}>
                  <HarfAvatar ad={item.full_name} boyut={44} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={styles.ad} maxFontSizeMultiplier={1.15} numberOfLines={1}>
                      {item.full_name}
                    </Text>
                    <Text style={styles.kullanici} maxFontSizeMultiplier={1.15} numberOfLines={1}>
                      {item.username ? `@${item.username}` : personSubtitle(item)}
                    </Text>
                  </View>
                  <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                    {on ? <SeciliIsaret /> : <View style={styles.bosDaire} />}
                  </View>
                </View>
              );
              return (
                <Pressable
                  onPress={() => toggle(item.id)}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: on }}
                  accessibilityLabel={`${item.full_name}${item.username ? `, @${item.username}` : ''}`}
                  style={({ pressed }) => pressed && { opacity: 0.85 }}>
                  <Kart dolgu={Bosluk.b12} style={on ? styles.seciliKart : undefined}>
                    {ic}
                  </Kart>
                </Pressable>
              );
            }}
          />
        )}

        <View style={[styles.alt2, { paddingBottom: insets.bottom + Bosluk.b14 }]}>
          <GradyanDugme
            testID="davetli-sec-tamam"
            etiket={picked.length ? `${picked.length} kişi seçildi · Tamam` : 'Kişi seç'}
            kapali={!picked.length}
            onPress={() => {
              onDone(picked);
              onClose();
            }}
          />
        </View>
      </View>
    </Modal>
  );
}

/** Seçili kişi: düz lavanta daire, koyu tik (gradyan yalnız ana eylemde). */
function SeciliIsaret() {
  return (
    <View style={styles.daire}>
      <View>
        <Icon name="check" size={18} strokeWidth={3} color={Brand.koyuYazi} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  kok: { flex: 1, backgroundColor: Brand.black },
  // AppHeader (brand-ui) iç sayfa ölçüsü: 68 yükseklik, 16 yan boşluk, 48'lik düğme.
  ustCubuk: { height: 68, flexDirection: 'row', alignItems: 'center', paddingHorizontal: Bosluk.b16, gap: Bosluk.b8 },
  logo: { flex: 1, alignItems: 'center' },
  bosluk: { width: TOUCH_MIN },
  baslikSatir: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b12, paddingHorizontal: Bosluk.b20, marginTop: Bosluk.b8 },
  baslik: { fontFamily: BrandFonts.bold, fontSize: Yazi.sayfaBaslik, lineHeight: 44, letterSpacing: -0.6, color: Brand.text },
  alt: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.bolum, color: Brand.textMuted, marginTop: Bosluk.b4 },
  ara: { marginHorizontal: Bosluk.b20, marginTop: Bosluk.b16, borderRadius: Kose.tam, borderWidth: 1, borderColor: Brand.kenarGuclu, backgroundColor: Brand.surface },
  araIc: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b10, minHeight: 53, paddingHorizontal: Bosluk.b16 },
  araInput: { flex: 1, minHeight: 44, color: Brand.text, fontFamily: BrandFonts.body, fontSize: Yazi.bolum, paddingVertical: 0 },
  listeBaslik: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: Bosluk.b20, marginTop: Bosluk.b8 },
  listeBaslikYazi: { flex: 1, fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.metin + 1, color: Brand.textMuted },
  hepsi: { minHeight: 53, justifyContent: 'center', paddingLeft: Bosluk.b12 },
  hepsiYazi: { fontFamily: BrandFonts.bold, fontSize: Yazi.kart, color: Brand.lavanta },
  liste: { paddingHorizontal: Bosluk.b20, paddingBottom: Bosluk.b12, gap: Bosluk.b10 },
  satir: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b12 },
  ad: { fontFamily: BrandFonts.bold, fontSize: Yazi.bolum, color: Brand.text },
  kullanici: { fontFamily: BrandFonts.body, fontSize: Yazi.metin + 1, color: Brand.textMuted, marginTop: 1 },
  daire: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: Brand.lavanta },
  seciliKart: { borderColor: Brand.lavanta, borderWidth: 2 },
  bosDaire: { width: 34, height: 34, borderRadius: 17, borderWidth: 2, borderColor: Brand.text },
  empty: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, color: Brand.textMuted, textAlign: 'center', padding: Bosluk.b24 },
  alt2: { paddingHorizontal: Bosluk.b20, paddingTop: Bosluk.b12 },
});
