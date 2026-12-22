import { useMemo, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BosDurumKarti } from '@/components/kimgeliyo/bos-durum-karti';
import { GeriCubugu } from '@/components/kimgeliyo/form-row';
import { Icon } from '@/components/kimgeliyo/icon';
import { ListeIskelet } from '@/components/kimgeliyo/iskelet-kart';
import {
  AuroraArkaPlan,
  EtkinlikIkonu,
  GradyanDugme,
  HarfAvatar,
  Kart,
} from '@/components/sevdigim';
import { Brand, BrandFonts } from '@/constants/brand';
import { Bosluk, Ikon, Kose, SAYFA_KENAR } from '@/constants/olcu';
import { Yazi } from '@/constants/yazi';
import { useKlavyeAcik } from '@/hooks/use-klavye';
import { ETKIN_OLCEK } from '@/lib/arayuz-olcegi';
import { dokunus } from '@/lib/dokunus';
import { personSubtitle, type PersonSummary } from '@/lib/people-service';

const norm = (s: string) => s.toLocaleLowerCase('tr').trim();

/**
 * Davet et (Sevdiğim Tasarım 49): tam ekran kişi seçici. Yalnızca takip ettiğin kişiler
 * (sunucu yalnızca onların davet edilmesine izin verir); ad ya da kullanıcı adıyla süzme + çoklu seçim.
 * Üst çubuk iç sayfa standardında (GeriCubugu). Klavye açılınca liste daralır, "Tamam" klavyenin üstünde kalır (Sheet ile aynı kalıp). Gradyan yalnız "Tamam" ana eyleminde;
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
  yukleniyor,
  onKisiBul,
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
  /** Liste sunucudan geliyor: boş uyarısı yerine iskelet çizilir. */
  yukleniyor?: boolean;
  /** Kimse takip edilmiyorsa gösterilen "Kişi bul" düğmesi. */
  onKisiBul: () => void;
}) {
  const insets = useSafeAreaInsets();
  const klavyeAcik = useKlavyeAcik();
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
  const allOn = friends.length > 0 && friends.every((f) => picked.includes(f.id));

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView behavior="padding" style={[styles.kok, { paddingTop: insets.top }]}>
        <AuroraArkaPlan />
        <GeriCubugu onGeri={onClose} testID="davet-geri" />
        <View style={styles.baslikSatir}>
          <View style={styles.esnek}>
            <Text style={styles.baslik} accessibilityRole="header" maxFontSizeMultiplier={1.15} numberOfLines={1}>
              Davet et
            </Text>
            {baslik ? (
              <Text style={styles.alt} numberOfLines={2} maxFontSizeMultiplier={1.2}>
                {baslik}
              </Text>
            ) : null}
          </View>
          {reason ? <EtkinlikIkonu reason={reason} boyut={56} /> : null}
        </View>

        {friends.length ? (
          <>
          <View style={styles.ara}>
            <View style={styles.araIc}>
              <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                <Icon name="search" size={Ikon.orta * ETKIN_OLCEK} color={Brand.lavanta} strokeWidth={2.4} />
              </View>
              <TextInput
                value={q}
                onChangeText={setQ}
                placeholder="Arkadaş ara"
                placeholderTextColor={Brand.textFaint}
                cursorColor={Brand.nane}
                style={styles.araInput}
                accessibilityLabel="Arkadaş ara"
                selectionColor={Brand.nane}
                maxFontSizeMultiplier={1.15}
              />
            </View>
          </View>
            <View style={styles.listeBaslik}>
              <Text style={styles.listeBaslikYazi} numberOfLines={1} maxFontSizeMultiplier={1.15}>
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
          </>
        ) : null}

        {friends.length === 0 ? (
          <View style={styles.bosAlan}>
            {yukleniyor ? (
              <ListeIskelet adet={5} etiket="Arkadaşların yükleniyor" />
            ) : (
              <BosDurumKarti
                ikon="users"
                baslik="Davet edecek kimse yok"
                aciklama="Arkadaşlarını kullanıcı adıyla bulup takip et. İsteğini kabul edenler burada görünür."
                eylemler={<GradyanDugme etiket="Kişi bul" ikon="plus" testID="davet-kisi-bul" onPress={onKisiBul} />}
              />
            )}
          </View>
        ) : (
          <FlatList
            data={list}
            keyExtractor={(f) => f.id}
            keyboardShouldPersistTaps="handled"
            style={{ flex: 1 }}
            contentContainerStyle={styles.liste}
            ListEmptyComponent={
              <Text style={styles.empty} maxFontSizeMultiplier={1.3}>
                “{q.trim()}” ile eşleşen arkadaşın yok. Yazımı kontrol et ya da aramayı temizle.
              </Text>
            }
            renderItem={({ item }) => {
              const on = picked.includes(item.id);
              const ic = (
                <View style={styles.satir}>
                  <HarfAvatar ad={item.full_name} boyut={44} />
                  <View style={styles.esnek}>
                    <Text style={styles.ad} maxFontSizeMultiplier={1.15} numberOfLines={2}>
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

        {friends.length ? (
          <View style={[styles.alt2, { paddingBottom: (klavyeAcik ? 0 : insets.bottom) + 14 }]}>
            {/* Önceden seçilenlerin hepsi çıkarılabilsin: seçim boşalsa da onaylanır. */}
            <GradyanDugme
              testID="davetli-sec-tamam"
              etiket={picked.length ? `${picked.length} kişi seçildi · Tamam` : value.length ? 'Kimse seçili değil · Tamam' : 'Kişi seç'}
              kapali={!picked.length && !value.length}
              onPress={() => {
                onDone(picked);
                onClose();
              }}
            />
          </View>
        ) : null}
      </KeyboardAvoidingView>
    </Modal>
  );
}

/** Seçili kişi: düz lavanta daire, koyu tik (gradyan yalnız ana eylemde). */
function SeciliIsaret() {
  return (
    <View style={styles.daire}>
      <Icon name="check" size={Ikon.orta * ETKIN_OLCEK} strokeWidth={3} color={Brand.koyuYazi} />
    </View>
  );
}

const styles = StyleSheet.create({
  kok: { flex: 1, backgroundColor: Brand.black },
  esnek: { flex: 1, minWidth: 0 },
  baslikSatir: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b12, paddingHorizontal: SAYFA_KENAR, marginTop: Bosluk.b8 },
  bosAlan: { flex: 1, paddingHorizontal: SAYFA_KENAR, paddingTop: Bosluk.b18 },
  baslik: { fontFamily: BrandFonts.bold, fontSize: Yazi.sayfaBaslik, lineHeight: 36, letterSpacing: -0.6, color: Brand.text },
  alt: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.kart, color: Brand.textMuted, marginTop: Bosluk.b2 },
  ara: { marginHorizontal: SAYFA_KENAR, marginTop: Bosluk.b14, borderRadius: Kose.tam, borderWidth: 1, borderColor: Brand.kenarGuclu, backgroundColor: Brand.surface },
  araIc: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b10, minHeight: 48, paddingHorizontal: Bosluk.b16 },
  araInput: { flex: 1, minHeight: 44, color: Brand.text, fontFamily: BrandFonts.body, fontSize: Yazi.kart, paddingVertical: 0 },
  listeBaslik: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: SAYFA_KENAR, marginTop: Bosluk.b8 },
  listeBaslikYazi: { flex: 1, fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.metin, color: Brand.textMuted },
  hepsi: { minHeight: 48, justifyContent: 'center', paddingLeft: Bosluk.b12 },
  hepsiYazi: { fontFamily: BrandFonts.bold, fontSize: Yazi.kart, color: Brand.lavanta },
  liste: { paddingHorizontal: SAYFA_KENAR, paddingBottom: Bosluk.b12, gap: Bosluk.b10 },
  satir: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b12 },
  ad: { fontFamily: BrandFonts.bold, fontSize: Yazi.kart, color: Brand.text },
  kullanici: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, color: Brand.textMuted, marginTop: 1 },
  daire: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: Brand.lavanta },
  seciliKart: { borderColor: Brand.lavanta, borderWidth: 2 },
  bosDaire: { width: 34, height: 34, borderRadius: 17, borderWidth: 2, borderColor: Brand.kenarGuclu },
  empty: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, color: Brand.textMuted, lineHeight: 20, textAlign: 'center', padding: Bosluk.b24 },
  alt2: { paddingHorizontal: SAYFA_KENAR, paddingTop: Bosluk.b12 },
});
