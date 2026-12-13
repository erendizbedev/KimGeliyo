import { useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { H2 } from '@/components/drawer/brand-ui';
import { Icon } from '@/components/kimgeliyo/icon';
import { UyeAvatar } from '@/components/takip/uye-ui';
import { Brand, BrandFonts } from '@/constants/brand';
import { Marka, MarkaFont } from '@/constants/marka';
import { Yazi } from '@/constants/yazi';
import { formatEventDate } from '@/lib/date-utils';
import { MAX_COMMENT, REACTION_KINDS, type KimGeliyoEvent, type ReactionKind, type ReactionSummary } from '@/lib/kimgeliyo-service';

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
  onComment: (text: string) => Promise<void>;
  onDelete: (commentId: string) => Promise<void>;
  onError: (e: unknown) => void;
};

/**
 * Kapanmış etkinlikte yorumlar ve yorum tepkileri. Yalnızca katılanlar (organizatör + gelenler)
 * yazar ve tepki verir; kimin ne yapabileceğini sunucu söyler (permissions, canDelete).
 */
export function EventComments({ ev, me, myName, onReact, onComment, onDelete, onError }: Props) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);

  const send = () => {
    if (!text.trim() || busy) return;
    setBusy(true);
    onComment(text)
      .then(() => setText(''))
      .catch(onError)
      .finally(() => setBusy(false));
  };

  return (
    <>
      <H2>Yorumlar · {ev.comments.length}</H2>

      {ev.comments.length === 0 ? <Text style={styles.empty}>İlk yorumu sen yaz: nasıldı?</Text> : null}
      {ev.comments.map((c) => {
        const name = c.authorId === me ? myName || 'Sen' : (c.author?.full_name ?? 'Biri');
        return (
          <View key={c.id} style={styles.comment}>
            {c.author ? <UyeAvatar person={c.author} size={36} /> : <MeAvatar name={name} />}
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={styles.author}>
                {name} <Text style={styles.time}>· {formatEventDate(c.createdAt)}</Text>
              </Text>
              <Text style={styles.text}>{c.text}</Text>
              <View style={styles.commentActions}>
                <Reactions summary={c.reactions} onPress={(k) => onReact(k, c.id).catch(onError)} disabled={!ev.permissions.canReactToComments} />
                {c.canDelete ? (
                  <Pressable onPress={() => onDelete(c.id).catch(onError)} accessibilityRole="button" accessibilityLabel="Yorumu sil" hitSlop={8}>
                    <Text style={styles.del}>Sil</Text>
                  </Pressable>
                ) : null}
              </View>
            </View>
          </View>
        );
      })}

      {ev.permissions.canComment ? (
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
      ) : null}
    </>
  );
}

/**
 * Tepki baloncukları (❤️ 👍 👀): yalnızca emoji, köşede sayı rozeti. Dokununca baloncuk
 * büyüyüp sarı halkayla geri oturur ve tepki verilir; her şeye bir kez, sessiz, sonra değişmez. Seçili olan sarı halkayla kalır.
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
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: big ? 12 : 10, paddingTop: 6, paddingRight: 6 }}>
        {REACTION_KINDS.map((k) => (
          <Bubble key={k} kind={k} count={summary[k].count} mine={summary[k].mine} big={big} disabled={disabled} locked={locked} onPress={onPress} />
        ))}
      </View>
      {owners.length ? (
        <View style={{ marginTop: 10 }}>
          {owners.map((k, i) => {
            const { users, count } = summary[k];
            return (
              <View key={k} style={[styles.ownRow, i > 0 && styles.ownRowLine]} accessibilityLabel={`${REACTION_UI[k].label}: ${users.map((u) => u.full_name).join(', ')}`}>
                <Text style={styles.ownEmoji}>{REACTION_UI[k].emoji}</Text>
                <View style={{ flexDirection: 'row' }}>
                  {users.slice(0, 5).map((u, j) => (
                    <View key={u.id} style={[styles.ownAv, j > 0 && { marginLeft: -8 }]}>
                      <UyeAvatar person={u} size={24} />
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
  const [scale] = useState(() => new Animated.Value(1));
  const ui = REACTION_UI[kind];
  const size = big ? 46 : 36;
  const press = () => {
    // Tek seferlik tepki, sessiz: yalnızca baloncuk patlar. Seçimden sonra dokunuş bir şey yapmaz.
    if (locked) return;
    scale.setValue(0.86);
    Animated.sequence([
      Animated.timing(scale, { toValue: 1.28, duration: 150, useNativeDriver: true }),
      Animated.spring(scale, { toValue: 1, friction: 4, tension: 160, useNativeDriver: true }),
    ]).start();
    onPress(kind);
  };
  return (
    <Pressable
      onPress={press}
      onPressIn={() => Animated.timing(scale, { toValue: 0.86, duration: 80, useNativeDriver: true }).start()}
      onPressOut={() => {
        if (mine) Animated.spring(scale, { toValue: 1, friction: 5, useNativeDriver: true }).start();
      }}
      disabled={disabled || locked}
      hitSlop={4}
      accessibilityRole="button"
      accessibilityState={{ selected: mine, disabled: disabled || locked }}
      accessibilityLabel={`${ui.label}${count ? `, ${count}` : ''}`}
      style={disabled || (locked && !mine) ? { opacity: 0.5 } : undefined}>
      <Animated.View
        style={[
          styles.bubble,
          { width: size, height: size, borderRadius: size / 2, transform: [{ scale }] },
          mine && styles.bubbleOn,
        ]}>
        <Text style={{ fontSize: big ? 22 : 17 }}>{ui.emoji}</Text>
        {count ? (
          <View style={[styles.badge, mine && styles.badgeOn]}>
            <Text style={[styles.badgeText, mine && { color: Marka.siyah }]}>{count}</Text>
          </View>
        ) : null}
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
  empty: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, color: Brand.textMuted, marginVertical: 6 },
  comment: { flexDirection: 'row', gap: 10, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: Brand.line },
  author: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.metin, color: Brand.text },
  time: { fontFamily: BrandFonts.body, fontSize: Yazi.kucuk, color: Brand.textMuted },
  text: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, lineHeight: 20, color: Brand.text },
  commentActions: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  del: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.metin, color: Brand.textMuted },
  bubble: { alignItems: 'center', justifyContent: 'center', backgroundColor: Marka.cerceve, borderWidth: 1, borderColor: Marka.ayrac },
  bubbleOn: {
    borderWidth: 2,
    borderColor: Marka.sari,
    backgroundColor: '#2B2620',
    shadowColor: Marka.sari,
    shadowOpacity: 0.5,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 0 },
    elevation: 4,
  },
  badge: {
    position: 'absolute',
    top: -5,
    right: -6,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 5,
    borderRadius: 9,
    backgroundColor: Marka.ayrac,
    borderWidth: 2,
    borderColor: Marka.kanat,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeOn: { backgroundColor: Marka.sari },
  badgeText: { fontFamily: MarkaFont.kalin, fontSize: 10, color: Marka.krem },
  ownRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 },
  ownRowLine: { borderTopWidth: 1, borderTopColor: Marka.ayrac },
  ownEmoji: { fontSize: 18, width: 24, textAlign: 'center' },
  ownAv: { borderRadius: 14, borderWidth: 2, borderColor: Marka.kanat },
  ownCount: { fontFamily: MarkaFont.orta, fontSize: Yazi.kucuk, color: Marka.gri },
  me: { width: 36, height: 36, borderRadius: 18, backgroundColor: Brand.yellow, alignItems: 'center', justifyContent: 'center' },
  meText: { fontFamily: BrandFonts.heading, fontSize: Yazi.bolum, color: Brand.black },
  inputRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, marginTop: 14 },
  input: {
    flex: 1,
    minHeight: 48,
    maxHeight: 120,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: Brand.yellow,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: Brand.text,
    fontFamily: BrandFonts.body,
    fontSize: Yazi.kart,
  },
  send: { width: 48, height: 48, borderRadius: 14, backgroundColor: Brand.yellow, alignItems: 'center', justifyContent: 'center' },
});
