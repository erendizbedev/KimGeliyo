import * as Clipboard from 'expo-clipboard';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Linking, Modal, Pressable, Share, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { Brand, BrandFonts } from '@/constants/brand';
import { Yazi } from '@/constants/yazi';
import { Bosluk, Kose } from '@/constants/olcu';
import { dokunus } from '@/lib/dokunus';

// WhatsApp logosu: Simple Icons (CC0).
export const WHATSAPP_PATH =
  'M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z';

/** Mesajdaki ilk https bağlantısı. */
export function firstLink(message: string): string | null {
  const m = message.match(/https:\/\/[^\s]+/);
  return m ? m[0] : null;
}

async function openWithFallback(primary: string, fallback: string) {
  try {
    await Linking.openURL(primary);
  } catch {
    await Linking.openURL(fallback).catch(() => undefined);
  }
}

/** RN Animated.timing'in varsayılan eğrisi (önceki his korunur). */
const NOTICE_EASING = Easing.inOut(Easing.ease);

/** Kısa bildirim: ~2 sn görünür, sonra kaybolur. */
export function useNotice() {
  const [text, setText] = useState<string | null>(null);
  const opacity = useSharedValue(0);
  const opacityStyle = useAnimatedStyle(() => ({ opacity: opacity.get() }));
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);
  function show(t: string) {
    if (timer.current) clearTimeout(timer.current);
    setText(t);
    opacity.set(0);
    opacity.set(withTiming(1, { duration: 150, easing: NOTICE_EASING, reduceMotion: ReduceMotion.Never }));
    timer.current = setTimeout(() => {
      opacity.set(withTiming(0, { duration: 250, easing: NOTICE_EASING, reduceMotion: ReduceMotion.Never }, (finished) => {
        if (finished) scheduleOnRN(setText, null);
      }));
    }, 2000);
  }
  const node = text ? (
    <Animated.View style={[styles.notice, opacityStyle]} pointerEvents="none" accessibilityLiveRegion="polite">
      <Text style={styles.noticeText}>{text}</Text>
    </Animated.View>
  ) : null;
  return { show, node };
}

/** Satır ikon kutusunun koyu tonlu zemini (Sevdiğim Tasarım 49). */
const KUTU_ZEMIN: Record<string, string> = {
  wa: Brand.naneZemin,
  ig: Brand.pembeZemin,
  fb: Brand.maviZemin,
  tg: Brand.maviZemin,
  copy: Brand.lavantaZemin,
  more: Brand.surfaceRaised,
};

type Item = { key: string; label: string; a11y: string; glyph: ReactNode; run: () => Promise<void> | void };

const G = { width: 24, height: 24, viewBox: '0 0 24 24' } as const;
const stroke = (color: string) => ({ fill: 'none', stroke: color, strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const });

/** Etkinlik paylaşım sayfası: alttan açılan, sosyal medya seçenekli. */
export function ShareSheet({
  visible,
  onClose,
  message,
  onNotice,
}: {
  visible: boolean;
  onClose: () => void;
  message: string;
  onNotice: (text: string) => void;
}) {
  const insets = useSafeAreaInsets();
  const link = firstLink(message);
  const text = encodeURIComponent(message);

  const items: Item[] = [
    {
      key: 'wa',
      label: 'WhatsApp',
      a11y: 'WhatsApp ile paylaş',
      glyph: (
        <Svg {...G}>
          <Path d={WHATSAPP_PATH} fill="#6FCF8E" />
        </Svg>
      ),
      run: () => openWithFallback(`whatsapp://send?text=${text}`, `https://wa.me/?text=${text}`),
    },
    {
      key: 'ig',
      label: 'Instagram',
      a11y: 'Instagram ile paylaş',
      glyph: (
        <Svg {...G} {...stroke('#E59AC0')}>
          <Rect x="2" y="2" width="20" height="20" rx="5" />
          <Circle cx="12" cy="12" r="4" />
          <Circle cx="17.5" cy="6.5" r="0.6" fill="#E59AC0" />
        </Svg>
      ),
      run: async () => {
        await Clipboard.setStringAsync(message).catch(() => undefined);
        onNotice("Bağlantı kopyalandı, Instagram'da yapıştırabilirsin");
        await openWithFallback('instagram://direct-inbox', 'https://www.instagram.com/direct/inbox/');
      },
    },
    {
      key: 'fb',
      label: 'Facebook',
      a11y: 'Facebook ile paylaş',
      glyph: (
        <Svg {...G} {...stroke('#8FA8E8')}>
          <Path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
        </Svg>
      ),
      run: () => {
        const u = encodeURIComponent(link ?? message);
        return Linking.openURL(`https://www.facebook.com/sharer/sharer.php?u=${u}`).catch(() => undefined);
      },
    },
    {
      key: 'tg',
      label: 'Telegram',
      a11y: 'Telegram ile paylaş',
      glyph: (
        <Svg {...G} {...stroke('#7FC4EA')}>
          <Path d="M22 2 11 13" />
          <Path d="M22 2 15 22 11 13 2 9 22 2z" />
        </Svg>
      ),
      run: () => {
        const fallback = link
          ? `https://t.me/share/url?url=${encodeURIComponent(link)}&text=${text}`
          : `https://t.me/share/url?url=${text}`;
        return openWithFallback(`tg://msg?text=${text}`, fallback);
      },
    },
    {
      key: 'copy',
      label: 'Bağlantıyı kopyala',
      a11y: 'Bağlantıyı kopyala',
      glyph: (
        <Svg {...G} {...stroke(Brand.lavanta)}>
          <Path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
          <Path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
        </Svg>
      ),
      run: async () => {
        await Clipboard.setStringAsync(link ?? message).catch(() => undefined);
        dokunus('tamam');
        onNotice('Bağlantı kopyalandı');
      },
    },
    {
      key: 'more',
      label: 'Diğer',
      a11y: 'Diğer uygulamalarla paylaş',
      glyph: (
        <Svg {...G}>
          <Circle cx="5" cy="12" r="2" fill={Brand.textMuted} />
          <Circle cx="12" cy="12" r="2" fill={Brand.textMuted} />
          <Circle cx="19" cy="12" r="2" fill={Brand.textMuted} />
        </Svg>
      ),
      run: () => Share.share({ message }).then(() => undefined).catch(() => undefined),
    },
  ];

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.root}>
        <Pressable style={styles.scrim} onPress={onClose} accessibilityRole="button" accessibilityLabel="Kapat" />
        <View style={[styles.sheet, { paddingBottom: Bosluk.b20 + insets.bottom }]}>
          <View style={styles.handle} />
          <Text style={styles.title} accessibilityRole="header">
            Bağlantı paylaş
          </Text>
          <View style={styles.liste}>
            {items.map((it) => (
              <Pressable
                key={it.key}
                accessibilityRole="button"
                accessibilityLabel={it.a11y}
                onPress={() => {
                  if (it.key !== 'copy') dokunus('hafif');
                  onClose();
                  void it.run();
                }}
                style={({ pressed }) => [styles.item, pressed && { backgroundColor: Brand.surfaceRaised }]}>
                <View style={[styles.circle, { backgroundColor: KUTU_ZEMIN[it.key] ?? Brand.lavantaZemin }]}>{it.glyph}</View>
                <Text style={styles.label} numberOfLines={1}>
                  {it.key === 'wa' ? 'WhatsApp ile paylaş' : it.label}
                </Text>
                <Svg {...G} width={20} height={20} {...stroke(Brand.text)}>
                  <Path d="m9 18 6-6-6-6" />
                </Svg>
              </Pressable>
            ))}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end' },
  scrim: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: Brand.scrim },
  sheet: {
    backgroundColor: Brand.black,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: 1.5,
    borderBottomWidth: 0,
    borderColor: Brand.line,
    paddingHorizontal: Bosluk.b20,
    paddingTop: Bosluk.b10,
  },
  handle: { alignSelf: 'center', width: 40, height: 4, borderRadius: Kose.k4, backgroundColor: Brand.line, marginBottom: Bosluk.b14 },
  title: { fontFamily: BrandFonts.bold, fontSize: Yazi.bolum + 4, letterSpacing: -0.4, color: Brand.text, marginBottom: Bosluk.b14 },
  liste: { gap: Bosluk.b10 },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Bosluk.b14,
    minHeight: 64,
    paddingHorizontal: Bosluk.b12,
    paddingVertical: Bosluk.b8,
    borderRadius: Kose.k24,
    borderWidth: 1,
    borderColor: Brand.line,
    backgroundColor: Brand.surface,
  },
  circle: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  label: { flex: 1, fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.bolum, color: Brand.text },
  notice: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: '100%',
    marginBottom: Bosluk.b8,
    alignItems: 'center',
  },
  noticeText: {
    fontFamily: BrandFonts.bodyMedium,
    fontSize: Yazi.metin,
    color: Brand.text,
    backgroundColor: Brand.surfaceRaised,
    borderWidth: 1.5,
    borderColor: Brand.line,
    borderRadius: Kose.k12,
    paddingHorizontal: Bosluk.b14,
    paddingVertical: Bosluk.b8,
    overflow: 'hidden',
  },
});
