import { useMemo, useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, LinearGradient } from 'react-native-svg';

import { Icon } from '@/components/kimgeliyo/icon';
import {
  AuroraArkaPlan,
  EtkinlikIkonu,
  GradyanDugme,
  GradyanKenarKart,
  HarfAvatar,
  Kart,
  LogoYazi,
  pastelDuraklar,
  useSvgId,
  YuvarlakIkonDugme,
} from '@/components/sevdigim';
import { Brand, BrandFonts } from '@/constants/brand';
import { Bosluk } from '@/constants/olcu';
import { Yazi } from '@/constants/yazi';
import { personSubtitle, type PersonSummary } from '@/lib/people-service';

const norm = (s: string) => s.toLocaleLowerCase('tr').trim();

/**
 * Davet Et (Sevdiğim Tasarım 49): tam ekran kişi seçici. Yalnızca takip ettiğin kişiler
 * (sunucu yalnızca onların davet edilmesine izin verir); ad ya da kullanıcı adıyla süzme + çoklu seçim.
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

  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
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

        <GradyanKenarKart parilti={false} dolgu={0} style={styles.ara}>
          <View style={styles.araIc}>
            <Icon name="search" size={20} color={Brand.lavanta} strokeWidth={2.4} />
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
        </GradyanKenarKart>

        {friends.length ? (
          <View style={styles.listeBaslik}>
            <Text style={styles.listeBaslikYazi} numberOfLines={1}>
              Takip ettiklerin · {friends.length}
            </Text>
            <Pressable onPress={() => setPicked(allOn ? [] : friends.map((f) => f.id))} accessibilityRole="button" hitSlop={8} style={styles.hepsi}>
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
                  {on ? <SeciliIsaret /> : <View style={styles.bosDaire} />}
                </View>
              );
              return (
                <Pressable
                  onPress={() => toggle(item.id)}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: on }}
                  accessibilityLabel={item.full_name}
                  style={({ pressed }) => pressed && { opacity: 0.85 }}>
                  {on ? (
                    <GradyanKenarKart parilti={false} dolgu={Bosluk.b12}>
                      {ic}
                    </GradyanKenarKart>
                  ) : (
                    <Kart dolgu={Bosluk.b12}>{ic}</Kart>
                  )}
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

/** Seçili kişi: pastel gradyan dolu daire, koyu tik. */
function SeciliIsaret() {
  const id = useSvgId('tik');
  return (
    <View style={styles.daire}>
      <Svg width="100%" height="100%" style={StyleSheet.absoluteFill} pointerEvents="none">
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            {pastelDuraklar()}
          </LinearGradient>
        </Defs>
        <Circle cx="50%" cy="50%" r="50%" fill={`url(#${id})`} />
      </Svg>
      <View>
        <Icon name="check" size={18} strokeWidth={3} color={Brand.koyuYazi} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  kok: { flex: 1, backgroundColor: Brand.black },
  ustCubuk: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: Bosluk.b20, paddingTop: Bosluk.b8, gap: Bosluk.b8 },
  logo: { flex: 1, alignItems: 'center' },
  bosluk: { width: 53 },
  baslikSatir: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b12, paddingHorizontal: Bosluk.b20, marginTop: Bosluk.b8 },
  baslik: { fontFamily: BrandFonts.bold, fontSize: Yazi.sayfaBaslik, lineHeight: 44, letterSpacing: -0.6, color: Brand.text },
  alt: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.bolum, color: Brand.textMuted, marginTop: Bosluk.b4 },
  ara: { marginHorizontal: Bosluk.b20, marginTop: Bosluk.b16 },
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
  daire: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  bosDaire: { width: 34, height: 34, borderRadius: 17, borderWidth: 2, borderColor: Brand.text },
  empty: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, color: Brand.textMuted, textAlign: 'center', padding: Bosluk.b24 },
  alt2: { paddingHorizontal: Bosluk.b20, paddingTop: Bosluk.b12 },
});
