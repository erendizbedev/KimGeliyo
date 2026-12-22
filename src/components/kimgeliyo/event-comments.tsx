import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';

import { BosDurumKarti } from '@/components/kimgeliyo/bos-durum-karti';
import { Icon } from '@/components/kimgeliyo/icon';
import { UyeAvatar } from '@/components/takip/uye-ui';
import { Brand, BrandFonts } from '@/constants/brand';
import { Marka, MarkaFont } from '@/constants/marka';
import { Yazi } from '@/constants/yazi';
import { ETKIN_OLCEK } from '@/lib/arayuz-olcegi';
import { formatEventDate } from '@/lib/date-utils';
import { MAX_COMMENT, REACTION_KINDS, type KimGeliyoEvent, type ReactionKind, type ReactionSummary } from '@/lib/kimgeliyo-service';
import { Bosluk, Kose } from '@/constants/olcu';
import { dokunus } from '@/lib/dokunus';

/**
 * Her tepki türünün emojisi; label yalnızca ekran okuyucu için (ekranda yazı yok).
 * Yeni tür eklenince buraya bir satır yazılır.
 */
export const REACTION_UI: Record<ReactionKind, { emoji: string; label: string }> = {
  heart: { emoji: '❤️', label: 'Kalp' },
  like: { emoji: '👍', label: 'Beğen' },
  eyes: { emoji: '👀', label: 'Bakıyorum' },
};

type Props = {
  ev: KimGeliyoEvent;
  me: string;
  myName: string;
  onReact: (kind: ReactionKind, commentId?: string) => Promise<void>;
  onDelete: (commentId: string) => Promise<void>;
  onError: (e: unknown) => void;
};

/**
 * Kapanmış etkinlikte yorumlar ve yorum tepkileri. Yalnızca katılanlar (organizatör + gelenler)
 * yazar ve tepki verir; kimin ne yapabileceğini sunucu söyler (permissions, canDelete).
 */
export function EventComments({ ev, me, myName, onReact, onDelete, onError }: Props) {
  if (!ev.comments.length)
    return (
      <BosDurumKarti
        testID="yorum-bos"
        ikon="message-circle"
        ton="nane"
        baslik="Henüz yorum yok"
        aciklama={ev.permissions.canComment ? 'Nasıldı? İlk yorumu aşağıya sen yaz.' : 'Katılanlar yazınca yorumlar burada görünür.'}
      />
    );
  return (
    <>
      {ev.comments.map((c) => {
        const name = c.authorId === me ? myName || 'Sen' : (c.author?.full_name ?? 'Biri');
        return (
          <View key={c.id} style={styles.comment}>
            {c.author ? <UyeAvatar person={c.author} size={40 * ETKIN_OLCEK} /> : <MeAvatar name={name} />}
            <View style={styles.yorumOrta}>
              <Text style={styles.author}>
                {name}
              </Text>
              <Text style={styles.time}>{formatEventDate(c.createdAt)}</Text>
              <Text style={styles.text}>{c.text}</Text>
              <View style={styles.commentActions}>
                <Reactions summary={c.reactions} onPress={(k) => onReact(k, c.id).catch(onError)} disabled={!ev.permissions.canReactToComments} />
                {c.canDelete ? (
                  <Pressable onPress={() => onDelete(c.id).catch(onError)} accessibilityRole="button" accessibilityLabel="Yorumu sil" hitSlop={16}>
                    <Text style={styles.del}>Sil</Text>
                  </Pressable>
                ) : null}
              </View>
            </View>
          </View>
        );
      })}
    </>
  );
}

/** Yorum kutusu: pencerenin altında sabit durur, liste uzasa da hep görünür. */
export function YorumYaz({ onComment, onError }: { onComment: (text: string) => Promise<void>; onError: (e: unknown) => void }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);

  const send = () => {
    if (!text.trim() || busy) return;
    setBusy(true);
    onComment(text)
      .then(() => {
        dokunus('hafif');
        setText('');
      })
      .catch(onError)
      .finally(() => setBusy(false));
  };

  return (
    <View style={styles.inputRow}>
      <TextInput
        value={text}
        onChangeText={setText}
        placeholder="Yorum yaz…"
        placeholderTextColor={Brand.textMuted}
        style={styles.input}
        maxLength={MAX_COMMENT}
        multiline
        accessibilityLabel="Yorum"
      />
      <Pressable
        onPress={send}
        disabled={!text.trim() || busy}
        accessibilityRole="button"
        accessibilityLabel="Yorumu gönder"
        style={({ pressed }) => [styles.send, (!text.trim() || busy) && { opacity: 0.4 }, pressed && { opacity: 0.7 }]}>
        <Icon name="send" size={20} color={Brand.black} />
      </Pressable>
    </View>
  );
}

/**
 * Tepki düğmeleri (tasarım 6, ❤️ 👍 👀): emoji + sayı yan yana, hap biçiminde. Dokununca düğme
 * büyüyüp geri oturur ve tepki verilir; her şeye bir kez, sessiz, sonra değişmez. Seçili olan sarı çerçeveyle kalır, diğerleri solar.
 * big: etkinlik altında büyük; değilse yorum altında küçük. showUsers: etkinlik sahibi
 * her emojinin altında tepki verenleri görür (sunucu users gönderirse).
 */
export function Reactions({
  summary,
  onPress,
  big,
  disabled,
  showUsers,
}: {
  summary: ReactionSummary;
  onPress: (k: ReactionKind) => void;
  big?: boolean;
  disabled?: boolean;
  showUsers?: boolean;
}) {
  // Her şeye yalnızca bir kez tepki: biri seçildiyse değiştirme ve geri alma yok.
  const locked = REACTION_KINDS.some((k) => summary[k].mine);
  const owners = showUsers ? REACTION_KINDS.filter((k) => summary[k].users.length > 0) : [];
  return (
    <View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: big ? 12 : 8, paddingTop: Bosluk.b6 }}>
        {REACTION_KINDS.map((k) => (
          <Bubble key={k} kind={k} count={summary[k].count} mine={summary[k].mine} big={big} disabled={disabled} locked={locked} onPress={onPress} />
        ))}
      </View>
      {owners.length ? (
        <View style={{ marginTop: Bosluk.b10 }}>
          {owners.map((k, i) => {
            const { users, count } = summary[k];
            return (
              <View key={k} style={[styles.ownRow, i > 0 && styles.ownRowLine]} accessibilityLabel={`${REACTION_UI[k].label}: ${users.map((u) => u.full_name).join(', ')}`}>
                <Text style={styles.ownEmoji}>{REACTION_UI[k].emoji}</Text>
                <View style={{ flexDirection: 'row' }}>
                  {users.slice(0, 5).map((u, j) => (
                    <View key={u.id} style={[styles.ownAv, j > 0 && { marginLeft: -8 }]}>
                      <UyeAvatar person={u} size={32 * ETKIN_OLCEK} />
                    </View>
                  ))}
                </View>
                <Text style={styles.ownCount}>{count}</Text>
              </View>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}

/** RN Animated'ın varsayılan zamanlama eğrisi ve yaylarının Reanimated karşılıkları (aynı his). */
const TIMING = { easing: Easing.inOut(Easing.ease), reduceMotion: ReduceMotion.Never };
/** friction 4, tension 160 → stiffness (160-30)·3.62+194, damping (4-8)·3+25. */
const YAY_PATLAMA = { mass: 1, stiffness: 664.6, damping: 13, reduceMotion: ReduceMotion.Never };
/** friction 5, tension 40 (varsayılan) → stiffness 230.2, damping 16. */
const YAY_GERI = { mass: 1, stiffness: 230.2, damping: 16, reduceMotion: ReduceMotion.Never };

function Bubble({
  kind,
  count,
  mine,
  big,
  disabled,
  locked,
  onPress,
}: {
  kind: ReactionKind;
  count: number;
  mine: boolean;
  big?: boolean;
  disabled?: boolean;
  locked?: boolean;
  onPress: (k: ReactionKind) => void;
}) {
  const scale = useSharedValue(1);
  const scaleStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  const ui = REACTION_UI[kind];
  const size = big ? 44 : 36;
  const press = () => {
    // Tek seferlik tepki, sessiz: yalnızca baloncuk patlar ve hafif titrer. Seçimden sonra dokunuş bir şey yapmaz.
    if (locked) return;
    dokunus('hafif');
    scale.set(0.86);
    scale.set(withSequence(withTiming(1.28, { duration: 150, ...TIMING }), withSpring(1, YAY_PATLAMA)));
    onPress(kind);
  };
  return (
    <Pressable
      onPress={press}
      onPressIn={() => {
        scale.set(withTiming(0.86, { duration: 80, ...TIMING }));
      }}
      onPressOut={() => {
        if (mine) scale.set(withSpring(1, YAY_GERI));
      }}
      disabled={disabled || locked}
      hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
      accessibilityRole="button"
      accessibilityState={{ selected: mine, disabled: disabled || locked }}
      accessibilityLabel={`${ui.label}${count ? `, ${count}` : ''}`}
      style={locked && !mine ? { opacity: 0.35 } : disabled ? { opacity: 0.5 } : undefined}>
      <Animated.View
        style={[
          styles.bubble,
          { height: size, borderRadius: size / 2, paddingHorizontal: big ? 16 : 12, gap: big ? 10 : 7 },
          scaleStyle,
          mine && styles.bubbleOn,
        ]}>
        <Text style={{ fontSize: big ? 19 : 15 }}>{ui.emoji}</Text>
        <Text style={[styles.count, big && { fontSize: Yazi.kart }, mine && { color: Marka.sari }]} maxFontSizeMultiplier={1.2}>
          {count}
        </Text>
      </Animated.View>
    </Pressable>
  );
}

function MeAvatar({ name }: { name: string }) {
  return (
    <View style={styles.me}>
      <Text style={styles.meText}>{(name.trim()[0] ?? '?').toLocaleUpperCase('tr-TR')}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  empty: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, color: Brand.textMuted, marginVertical: Bosluk.b6 },
  comment: { flexDirection: 'row', gap: Bosluk.b10, paddingVertical: Bosluk.b12, borderBottomWidth: 1, borderBottomColor: Brand.line },
  yorumOrta: { flex: 1, minWidth: 0, gap: Bosluk.b2 },
  author: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.metin, color: Brand.text },
  time: { fontFamily: BrandFonts.body, fontSize: Yazi.kucuk, color: Brand.textMuted },
  text: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, lineHeight: 20, color: Brand.text },
  commentActions: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b14 },
  del: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.metin, color: Brand.textMuted },
  bubble: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: Brand.surfaceRaised, borderWidth: 1.5, borderColor: Marka.ayrac },
  bubbleOn: { borderWidth: 2, borderColor: Marka.sari, backgroundColor: Brand.yellowA20 },
  count: { fontFamily: MarkaFont.kalin, fontSize: Yazi.metin, color: Marka.krem },
  ownRow: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b10, paddingVertical: Bosluk.b8 },
  ownRowLine: { borderTopWidth: 1.5, borderTopColor: Marka.ayrac },
  ownEmoji: { fontSize: Yazi.bolum, width: 24, textAlign: 'center' },
  ownAv: { borderRadius: Kose.tam, borderWidth: 2, borderColor: Marka.kanat },
  ownCount: { fontFamily: MarkaFont.orta, fontSize: Yazi.kucuk, color: Marka.gri },
  me: { width: 40, height: 40, borderRadius: Kose.tam, backgroundColor: Brand.yellow, alignItems: 'center', justifyContent: 'center' },
  meText: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.bolum, color: Brand.black },
  inputRow: { flexDirection: 'row', alignItems: 'flex-end', gap: Bosluk.b8 },
  input: {
    flex: 1,
    minHeight: 48,
    maxHeight: 120,
    borderRadius: Kose.k12,
    borderWidth: 1,
    borderColor: Brand.kenarGuclu,
    paddingHorizontal: Bosluk.b14,
    paddingVertical: Bosluk.b12,
    color: Brand.text,
    fontFamily: BrandFonts.body,
    fontSize: Yazi.kart,
  },
  send: { width: 48, height: 48, borderRadius: Kose.k12, backgroundColor: Brand.yellow, alignItems: 'center', justifyContent: 'center' },
});
