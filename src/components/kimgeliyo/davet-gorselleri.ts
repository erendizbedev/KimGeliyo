import type { KartTasarimi } from '@/lib/invite-cards';

/** Davet kartı çizimleri (şeffaf zeminli WebP, 1080x708). Yalnızca kart çizilince açılır. */
export const DAVET_GORSELLERI: Record<KartTasarimi['gorsel'], number> = {
  'dogum-gunu': require('@/assets/images/davet-kartlari/dogum-gunu.webp'),
  kahvalti: require('@/assets/images/davet-kartlari/kahvalti.webp'),
  'hali-saha': require('@/assets/images/davet-kartlari/hali-saha.webp'),
  sinema: require('@/assets/images/davet-kartlari/sinema.webp'),
  dugun: require('@/assets/images/davet-kartlari/dugun.webp'),
  kina: require('@/assets/images/davet-kartlari/kina.webp'),
  kahve: require('@/assets/images/davet-kartlari/kahve.webp'),
  konser: require('@/assets/images/davet-kartlari/konser.webp'),
  kamp: require('@/assets/images/davet-kartlari/kamp.webp'),
  'oyun-gecesi': require('@/assets/images/davet-kartlari/oyun-gecesi.webp'),
};
