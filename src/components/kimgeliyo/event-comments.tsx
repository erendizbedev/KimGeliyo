import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { H2 } from '@/components/drawer/brand-ui';
import { Icon } from '@/components/kimgeliyo/icon';
import type { IconName } from '@/components/kimgeliyo/icon-data';
import { UyeAvatar } from '@/components/takip/uye-ui';
import { Brand, BrandFonts } from '@/constants/brand';
import { Yazi } from '@/constants/yazi';
import { formatEventDate } from '@/lib/date-utils';
import { sesCal } from '@/lib/ses';
import { MAX_COMMENT, REACTION_KINDS, type KimGeliyoEvent, type ReactionKind, type ReactionSummary } from '@/lib/kimgeliyo-service';

/** Her tepki türünün ikonu ve etiketi. Yeni tür eklenince buraya bir satır yazılır. */
export const REACTION_UI: Record<ReactionKind, { icon: IconName; label: string }> = {
  like: { icon: 'thumbs-up', label: 'Beğen' },
  heart: { icon: 'heart', label: 'Kalp' },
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

/** Tepki düğmeleri (beğeni, kalp). big: etkinlik altında etiketli; değilse yorum altında küçük. */
export function Reactions({ summary, onPress, big, disabled }: { summary: ReactionSummary; onPress: (k: ReactionKind) => void; big?: boolean; disabled?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {REACTION_KINDS.map((k) => {
        const { count, mine } = summary[k];
        const ui = REACTION_UI[k];
        return (
          <Pressable
            key={k}
            onPress={() => {
              // Tepki eklenirken çalar, geri alınırken çalmaz.
              if (!mine) sesCal('tepki');
              onPress(k);
            }}
            disabled={disabled}
            accessibilityRole="button"
            accessibilityState={{ selected: mine, disabled }}
            accessibilityLabel={`${ui.label}${count ? `, ${count}` : ''}`}
            style={[styles.react, big && styles.reactBig, mine && styles.reactOn, disabled && { opacity: 0.5 }]}>
            <Icon name={ui.icon} size={big ? 20 : 16} color={mine ? Brand.black : Brand.yellow} />
            <Text style={[styles.reactText, mine && { color: Brand.black }]}>{big ? `${ui.label}${count ? ` · ${count}` : ''}` : count || ''}</Text>
          </Pressable>
        );
      })}
    </View>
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
  react: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 32, paddingHorizontal: 10, borderRadius: 10, backgroundColor: Brand.surfaceRaised },
  reactBig: { minHeight: 44, paddingHorizontal: 16, borderRadius: 12 },
  reactOn: { backgroundColor: Brand.yellow },
  reactText: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.metin, color: Brand.text },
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
