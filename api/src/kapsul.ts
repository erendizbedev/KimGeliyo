import type { Env } from './auth';
import { notifyStmt } from './bildirim';
import { TR_OFFSET_MS } from './premium';
import { MAX_PUSHES_PER_REQUEST, sendPush } from './push';

/**
 * Fotoğraf kapsülü: etkinlik kapanınca katılanlar birer fotoğraf bırakır; hiç kimse (bırakan da) etkinlikten
 * bir yıl sonrasına kadar göremez. Açılınca katılanlara bildirim gider (saatlik iş). Uçlar events.ts'te.
 */

/** Kapanıştan sonra fotoğraf bırakma süresi. */
export const CAPSULE_ADD_MS = 7 * 24 * 60 * 60_000;
export const CAPSULE_MAX_PHOTOS = 30;
/** Bir fotoğraf en çok 250 KB JPEG (veritabanı alanı sınırlı). */
export const CAPSULE_MAX_BYTES = 250 * 1024;
export const CAPSULE_UPLOADS_PER_HOUR = 30;
/** Ayrı cron: çalışma başına telefon bildirimi payını (MAX_PUSHES_PER_REQUEST) tekrarlayan etkinlik işiyle bölüşmesin. */
export const CAPSULE_CRON = '30 * * * *';
/** Çalışma başına en çok bu kadar kapsül; kalanı sonraki saate. */
export const CAPSULES_PER_RUN = 5;

/** Bir yıl sonra aynı gün ve saat (Türkiye); 29 Şubat → 28 Şubat. */
export function capsuleOpensAt(startsAt: number): number {
  const d = new Date(startsAt + TR_OFFSET_MS);
  const month = d.getUTCMonth();
  d.setUTCFullYear(d.getUTCFullYear() + 1);
  if (d.getUTCMonth() !== month) d.setUTCDate(0);
  return d.getTime() - TR_OFFSET_MS;
}

type Due = { event_id: string; owner_id: string };

/** Günü gelen kapsüllerin "açıldı" bildirimini yazar ve yollar. Birinin hatası diğerlerini durdurmaz. */
export async function runCapsules(env: Env, t: number): Promise<number> {
  const db = env.DB;
  // Bütün fotoğrafları silinmiş kapsül için bildirim gitmez.
  await db
    .prepare('DELETE FROM event_capsules WHERE notified_at IS NULL AND opens_at <= ? AND NOT EXISTS (SELECT 1 FROM capsule_photos p WHERE p.event_id = event_capsules.event_id)')
    .bind(t)
    .run();
  const due = (
    await db
      .prepare(
        `SELECT k.event_id, e.owner_id FROM event_capsules k JOIN events e ON e.id = k.event_id
         WHERE k.notified_at IS NULL AND k.opens_at <= ? ORDER BY k.opens_at LIMIT ?`,
      )
      .bind(t, CAPSULES_PER_RUN)
      .all<Due>()
  ).results;
  const opened: { k: Due; ids: string[] }[] = [];
  for (const k of due) {
    try {
      const came = (
        await db.prepare("SELECT user_id FROM event_invitees WHERE event_id = ? AND rsvp = 'going' AND attended = 1").bind(k.event_id).all<{ user_id: string }>()
      ).results;
      const ids = [k.owner_id, ...came.map((i) => i.user_id)];
      await db.batch([
        notifyStmt(db, ids, 'event_capsule', { event: k.event_id, by: k.owner_id }, t),
        db.prepare('UPDATE event_capsules SET notified_at = ? WHERE event_id = ?').bind(t, k.event_id),
      ]);
      opened.push({ k, ids });
    } catch (e) {
      console.error('kapsul', k.event_id, e);
    }
  }
  if (env.FCM_SERVICE_ACCOUNT) {
    const limit = Math.floor(MAX_PUSHES_PER_REQUEST / Math.max(1, opened.length));
    for (const { k, ids } of opened) {
      await sendPush(db, env.FCM_SERVICE_ACCOUNT, ids, 'event_capsule', { event: k.event_id, by: k.owner_id }, limit).catch((e) => console.error('push', e));
    }
  }
  return opened.length;
}
