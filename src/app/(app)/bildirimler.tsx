import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ErrorText } from '@/components/auth-ui';
import { AppHeader, Screen } from '@/components/drawer/brand-ui';
import { BosDurumKarti } from '@/components/kimgeliyo/bos-durum-karti';
import { Icon } from '@/components/kimgeliyo/icon';
import { LoadError } from '@/components/kimgeliyo/load-error';
import { openPerson } from '@/components/kimgeliyo/person';
import { DugmeIkonu, KisiAvatar } from '@/components/profil/sevdigim-profil';
import { CizgiDugme, EtkinlikIkonu, GradyanDugme, Kart, SayfaBasligi } from '@/components/sevdigim';
import { Brand, BrandFonts, TOUCH_MIN } from '@/constants/brand';
import { Bosluk, Kose } from '@/constants/olcu';
import { Yazi } from '@/constants/yazi';
import { useNow } from '@/hooks/use-now';
import { formatShortDate } from '@/lib/date-utils';
import { dokunus } from '@/lib/dokunus';
import { errorToMessage } from '@/lib/errors';
import { useFollow } from '@/lib/follow-context';
import { useKimGeliyo } from '@/lib/kimgeliyo-context';
import type { KimGeliyoEvent } from '@/lib/kimgeliyo-service';
import { notificationEventId, notificationText, timeAgo, type AppNotification } from '@/lib/people-service';

/** Gün grupları (Sevdiğim Tasarım 51): başlık rengi gruba göre. */
const GRUPLAR = [
  { anahtar: 'bugun', baslik: 'Bugün', renk: Brand.seftali },
  { anahtar: 'dun', baslik: 'Dün', renk: Brand.nane },
  { anahtar: 'once', baslik: 'Daha önce', renk: Brand.lavanta },
] as const;
type Grup = (typeof GRUPLAR)[number]['anahtar'];

function grubu(at: number, now: number): Grup {
  const bugun = new Date(now);
  bugun.setHours(0, 0, 0, 0);
  const t = bugun.getTime();
  if (at >= t) return 'bugun';
  if (at >= t - 864e5) return 'dun';
  return 'once';
}

/**
 * Bildirimler (Sevdiğim Tasarım 51), sunucudan: takip istekleri ve kabulleri, etkinlik davetleri,
 * yanıtlar, iptal, kapanış ve yorumlar; Bugün / Dün / Daha önce gruplarında kartlar.
 * Bekleyen takip isteği ve yanıtlanmamış davet belirgin lavanta kenarlı kartta: Kabul et / Reddet, Geliyorum / Gelemem
 * (Gelemem mazeret için etkinliği açar). Gradyan yalnız ana eylem düğmesinde (Madde 3). Dokunulan bildirim okunmuş
 * sayılır; etkinlik bildirimi etkinliği açar. Başlığın altındaki "Tümünü okundu say" düğmesi (yalnız okunmamış varken)
 * hepsini okundu yapar (Madde 6). Kişisel mesaj yoktur. Bildirimler yalnızca uygulama içindedir (push yok).
 */
export default function NotificationsScreen() {
  const { notifications, unread, requests, refreshNotifications, markNotificationsRead, markNotificationRead, acceptRequest, rejectRequest } =
    useFollow();
  const { events, selfId, respond } = useKimGeliyo();
  const [status, setStatus] = useState<{ loaded: boolean; error: string }>({ loaded: false, error: '' });
  const [actionError, setActionError] = useState('');
  const [answered, setAnswered] = useState<Record<string, 'accepted' | 'rejected' | 'going'>>({});
  const [busy, setBusy] = useState('');
  const now = useNow(60_000);

  // Ekran açılınca (ve her dönüşte) sunucudan tazelenir.
  const load = useCallback(async () => {
    const error = await refreshNotifications();
    setStatus({ loaded: true, error });
  }, [refreshNotifications]);
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  function openEvent(id: string) {
    router.push({ pathname: '/etkinlik/[id]', params: { id } });
  }

  /** Dokununca: okundu say, etkinliği ya da profili aç. */
  function openNotification(n: AppNotification) {
    void markNotificationRead(n.id);
    if (n.type.startsWith('event_')) {
      const eventId = notificationEventId(n);
      if (eventId) openEvent(eventId);
      return;
    }
    if (n.user) openPerson(n.user.id);
  }

  async function markAll() {
    setActionError('');
    try {
      await markNotificationsRead();
    } catch (e) {
      setActionError(errorToMessage(e, 'Bildirimler okundu yapılamadı. Tekrar dene.'));
    }
  }

  async function answer(n: AppNotification, accept: boolean) {
    if (!n.user) return;
    setActionError('');
    try {
      if (accept) await acceptRequest(n.user.id);
      else await rejectRequest(n.user.id);
      void markNotificationRead(n.id);
      setAnswered((a) => ({ ...a, [n.id]: accept ? 'accepted' : 'rejected' }));
      dokunus(accept ? 'tamam' : 'hafif');
    } catch (e) {
      dokunus('olmadi');
      setActionError(errorToMessage(e, 'İstek yanıtlanamadı. Tekrar dene.'));
    }
  }

  async function geliyorum(n: AppNotification, eventId: string) {
    if (busy) return;
    setActionError('');
    setBusy(n.id);
    try {
      await respond(eventId, 'going');
      void markNotificationRead(n.id);
      setAnswered((a) => ({ ...a, [n.id]: 'going' }));
      dokunus('geliyorum');
    } catch (e) {
      dokunus('olmadi');
      setActionError(errorToMessage(e, 'Yanıt gönderilemedi. Tekrar dene.'));
    } finally {
      setBusy('');
    }
  }

  const visible = notifications.filter((n) => notificationText(n));
  const isPending = (n: AppNotification) => n.type === 'follow_request' && !!n.user && requests.some((r) => r.id === n.user!.id);
  const etkinlik = (n: AppNotification): KimGeliyoEvent | undefined => {
    const id = notificationEventId(n);
    return id ? events.find((e) => e.id === id) : undefined;
  };
  /** Yanıtlanmamış davet: davetli bensem ve yanıtım bekliyorsa (etkinlik başlamadıysa). */
  const davetBekliyor = (n: AppNotification, ev: KimGeliyoEvent | undefined) =>
    n.type === 'event_invite' &&
    !!ev &&
    !ev.closedAt &&
    Date.parse(ev.startsAt) > now &&
    ev.invitees.some((i) => i.id === selfId && i.rsvp === 'pending');

  function kart(n: AppNotification) {
    const text = notificationText(n)!;
    const ev = etkinlik(n);
    const isEvent = n.type.startsWith('event_');
    const eventId = notificationEventId(n);
    const target = isEvent ? (eventId ? 'Etkinliği aç' : 'Etkinlik artık yok') : 'Profili aç';
    const istek = isPending(n) && !answered[n.id];
    const davet = davetBekliyor(n, ev) && !answered[n.id];
    const alt = answered[n.id]
      ? answered[n.id] === 'accepted'
        ? 'Kabul ettin.'
        : answered[n.id] === 'rejected'
          ? 'Reddettin.'
          : 'Geliyorum dedin.'
      : [ev ? formatShortDate(ev.startsAt) : null, ev?.location?.name, timeAgo(n.created_at, now)].filter(Boolean).join(' · ');
    // Etkinliğin kendisiyle ilgili bildirimde 3D ikon; kişinin yaptığı bir şeyde baş harf + küçük etkinlik ikonu.
    const etkinlikIkonlu = n.type === 'event_invite' || n.type === 'event_cancelled' || n.type === 'event_closed';
    const sol =
      etkinlikIkonlu && ev ? (
        <EtkinlikIkonu reason={ev.reason} boyut={52} />
      ) : (
        <View>
          <KisiAvatar ad={n.user?.full_name ?? '?'} url={n.user?.avatar_url} boyut={52} />
          {ev ? <EtkinlikIkonu reason={ev.reason} boyut={22} style={styles.rozet} /> : null}
        </View>
      );
    const satir = (
      <Pressable
        testID={istek ? undefined : `bildirim-${n.id}`}
        onPress={() => openNotification(n)}
        accessibilityRole="button"
        accessibilityLabel={`${!n.read ? 'Yeni. ' : ''}${text}. ${alt}. ${target}`}
        style={({ pressed }) => [styles.satir, pressed && { opacity: 0.75 }]}>
        {sol}
        <View style={styles.esnek}>
          <Text style={styles.baslik} numberOfLines={3} maxFontSizeMultiplier={1.2}>
            {text}
          </Text>
          <Text style={styles.alt} numberOfLines={2} maxFontSizeMultiplier={1.2}>
            {alt}
          </Text>
        </View>
        {!n.read ? <View style={styles.nokta} accessibilityElementsHidden importantForAccessibility="no" /> : null}
      </Pressable>
    );
    if (istek)
      return (
        <Kart key={n.id} testID={`bildirim-${n.id}`} dolgu={Bosluk.b14} style={[styles.kart, styles.bekleyen]}>
          {satir}
          <View style={styles.yarimlar}>
            <GradyanDugme
              etiket="Kabul et"
              ikon={<DugmeIkonu ad="check" />}
              yukseklik={48}
              onPress={() => answer(n, true)}
              testID={`bildirim-kabul-${n.id}`}
              style={styles.yarim}
            />
            <CizgiDugme
              etiket="Reddet"
              ikon="x"
              renk={Brand.pembe}
              yukseklik={48}
              onPress={() => answer(n, false)}
              testID={`bildirim-reddet-${n.id}`}
              style={styles.yarim}
            />
          </View>
        </Kart>
      );
    if (davet && eventId)
      return (
        <Kart key={n.id} dolgu={Bosluk.b14} style={[styles.kart, styles.bekleyen]}>
          {satir}
          <View style={styles.yarimlar}>
            <GradyanDugme
              etiket="Geliyorum"
              ikon={<DugmeIkonu ad="check" />}
              yukseklik={48}
              yukleniyor={busy === n.id}
              onPress={() => (ev?.hasParola && !ev.myParolaOk ? openNotification(n) : geliyorum(n, eventId))}
              testID={`bildirim-geliyorum-${n.id}`}
              style={styles.yarim}
            />
            <CizgiDugme
              etiket="Gelemem"
              ikon="x"
              renk={Brand.pembe}
              yukseklik={48}
              onPress={() => openNotification(n)}
              testID={`bildirim-gelemem-${n.id}`}
              style={styles.yarim}
            />
          </View>
        </Kart>
      );
    return (
      <Kart key={n.id} dolgu={Bosluk.b14} style={styles.kart}>
        {satir}
      </Kart>
    );
  }

  return (
    <Screen onRefresh={load} header={<AppHeader />}>
      <SayfaBasligi baslik="Bildirimler" alt={unread > 0 ? `${unread} yeni bildirim` : visible.length ? 'Hepsini okudun' : undefined} />
      {unread > 0 ? (
        <Pressable
          testID="bildirim-hepsi-okundu"
          onPress={markAll}
          hitSlop={4}
          accessibilityRole="button"
          accessibilityLabel={`Tümünü okundu say, ${unread} okunmamış bildirim`}
          style={({ pressed }) => [styles.okunduDugme, pressed && styles.okunduBasili]}>
          <Icon name="check" size={18} color={Brand.nane} strokeWidth={2.6} />
          <Text style={styles.okunduYazi} maxFontSizeMultiplier={1.3}>
            Tümünü okundu say
          </Text>
        </Pressable>
      ) : null}
      {status.error ? <LoadError message={status.error} onRetry={load} testID="bildirim-hata" /> : null}
      <ErrorText>{actionError}</ErrorText>
      {!visible.length && !status.error ? (
        status.loaded ? (
          <BosDurumKarti
            testID="bildirim-bos"
            ikon="bell"
            ton="seftali"
            baslik="Henüz bildirim yok"
            aciklama="Takip istekleri, davetler, yanıtlar ve yorumlar burada görünür. Takip ettiğin kişi sayısı arttıkça davetler de gelir."
            eylemler={<CizgiDugme etiket="Arkadaş bul" ikon="user-plus" onPress={() => router.navigate('/arkadaslar')} testID="bildirim-arkadas-bul" />}
          />
        ) : (
          <Text style={styles.yukleniyor}>Yükleniyor…</Text>
        )
      ) : null}
      {visible.length && !status.error ? (
        <View testID="bildirim-listesi">
          {GRUPLAR.map((g) => {
            const liste = visible.filter((n) => grubu(n.created_at, now) === g.anahtar);
            if (!liste.length) return null;
            return (
              <View key={g.anahtar}>
                <Text style={[styles.grup, { color: g.renk }]} accessibilityRole="header">
                  {g.baslik}
                </Text>
                {liste.map(kart)}
              </View>
            );
          })}
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  grup: { fontFamily: BrandFonts.bold, fontSize: Yazi.bolum + 2, letterSpacing: -0.3, marginTop: Bosluk.b8, marginBottom: Bosluk.b10 },
  kart: { marginBottom: Bosluk.b12 },
  satir: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b14 },
  baslik: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.bolum, lineHeight: 23, color: Brand.text },
  alt: { fontFamily: BrandFonts.body, fontSize: Yazi.kart, lineHeight: 21, color: Brand.textMuted, marginTop: Bosluk.b4 },
  nokta: { alignSelf: 'flex-start', width: 9, height: 9, borderRadius: 5, backgroundColor: Brand.pembe, marginTop: Bosluk.b6 },
  rozet: { position: 'absolute', right: -4, bottom: -4, borderWidth: 2, borderColor: Brand.surface },
  // Büyük yazıda iki düğme sığmazsa alt alta geçer (yazı kesilmez).
  yarimlar: { flexDirection: 'row', flexWrap: 'wrap', gap: Bosluk.b10, marginTop: Bosluk.b14 },
  yarim: { flexGrow: 1, flexShrink: 1, flexBasis: 'auto' },
  esnek: { flex: 1, minWidth: 0 },
  bekleyen: { borderColor: Brand.lavanta },
  okunduDugme: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: Bosluk.b8,
    minHeight: TOUCH_MIN,
    paddingHorizontal: Bosluk.b16,
    marginTop: -Bosluk.b4,
    marginBottom: Bosluk.b16,
    borderRadius: Kose.tam,
    borderWidth: 1,
    borderColor: Brand.kenarGuclu,
    backgroundColor: Brand.surface,
  },
  okunduBasili: { backgroundColor: Brand.surfaceRaised },
  okunduYazi: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kart, color: Brand.text },
  yukleniyor: { fontFamily: BrandFonts.body, fontSize: Yazi.kart, color: Brand.textMuted },
});
