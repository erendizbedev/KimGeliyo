import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { AppHeader, Body, H2, Label, Screen } from '@/components/drawer/brand-ui';
import { EventComments, Reactions } from '@/components/kimgeliyo/event-comments';
import { StoryCard } from '@/components/kimgeliyo/event-extras';
import { Icon, ReasonBadge } from '@/components/kimgeliyo/icon';
import { InviteCard } from '@/components/kimgeliyo/invite-card';
import { LoadError } from '@/components/kimgeliyo/load-error';
import { ParolaGirKarti } from '@/components/kimgeliyo/parola';
import { openPerson } from '@/components/kimgeliyo/person';
import { SiteYazisi } from '@/components/kimgeliyo/sayfa-ui';
import { ShareBar } from '@/components/kimgeliyo/share-bar';
import { Sheet, SheetButton } from '@/components/kimgeliyo/sheet';
import { AvatarYigini, IlerlemeCubugu, YeniKart } from '@/components/kimgeliyo/yeni-ui';
import { UyeAvatar } from '@/components/takip/uye-ui';
import { Dugme } from '@/components/ui/dugme';
import { Brand, BrandFonts } from '@/constants/brand';
import { Yazi } from '@/constants/yazi';
import { useNow } from '@/hooks/use-now';
import { useAuth } from '@/lib/auth';
import { countdownParts, formatEventDate } from '@/lib/date-utils';
import { findReason } from '@/lib/event-reasons';
import { errorToMessage } from '@/lib/errors';
import { cardShareText, findCard } from '@/lib/invite-cards';
import { useKimGeliyo } from '@/lib/kimgeliyo-context';
import {
  eventToShow,
  inviteMessage,
  mapsUrl,
  MAX_EXCUSE,
  myInvite,
  needsParola,
  REACTION_KINDS,
  type Attendee,
  type Invitee,
  type KimGeliyoEvent,
} from '@/lib/kimgeliyo-service';
import { etkinlikBaglantisi } from '@/lib/paylasim-baglantisi';
import { sesCal, type SesAdi } from '@/lib/ses';
import { Bosluk, Kose } from '@/constants/olcu';

/** event: ekranın sunucudan okuduğu hâli (liste okunamasa da etkinlik açık kalır). */
type Load = { id: string; status: 'loading' | 'ready' | 'missing' | 'error'; error: string; event?: KimGeliyoEvent };

export default function EventDetailScreen() {
  const { id, yeni } = useLocalSearchParams<{ id: string; yeni?: string }>();
  const { profile, session } = useAuth();
  const { events, loadEvent, respond, setAttendance, deleteEvent, closeEvent, addComment, deleteComment, toggleReaction, submitParola } = useKimGeliyo();
  const now = useNow();
  const [excuseOpen, setExcuseOpen] = useState(false);
  const [excuse, setExcuse] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);
  const [err, setErr] = useState('');
  const [cardFor, setCardFor] = useState<string | null>(null);
  const [pickFor, setPickFor] = useState<string | null>(null);
  const [load, setLoad] = useState<Load>({ id: '', status: 'loading', error: '' });
  // Yeni-1 (tasarım 11): kaydırma yok; davetli ızgarası, detay/destek, davet kartı ve yorumlar alttan açılan pencerelerde.
  const [peopleOpen, setPeopleOpen] = useState(false);
  const [panel, setPanel] = useState<'detay' | 'kart' | 'yorum' | null>(null);
  const [degistir, setDegistir] = useState(false);

  // Ekran her açıldığında etkinlik sunucudan okunur (yanıtlar, yoklama, yorumlar güncel gelsin).
  const reload = useCallback(async () => {
    if (!id) return;
    setLoad((l) => ({ id, status: l.id === id && l.status === 'ready' ? 'ready' : 'loading', error: '', event: l.id === id ? l.event : undefined }));
    try {
      const event = await loadEvent(id);
      setLoad({ id, status: 'ready', error: '', event });
    } catch (e) {
      const missing = (e as { code?: string }).code === 'event_not_found';
      setLoad({ id, status: missing ? 'missing' : 'error', error: missing ? '' : errorToMessage(e, 'Etkinlik yüklenemedi.') });
    }
  }, [id, loadEvent]);

  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );

  const current = load.id === id ? load : { id, status: 'loading' as const, error: '' };
  const ev = current.status === 'ready' ? eventToShow(events, id, current.event) : undefined;

  if (!ev) {
    return (
      <Screen sigdir header={<AppHeader />} footer={<SiteYazisi />}>
        {current.status === 'error' ? (
          <LoadError message={current.error} onRetry={reload} testID="etkinlik-hata" />
        ) : (
          <Body>{current.status === 'loading' ? 'Yükleniyor…' : 'Bu etkinlik bulunamadı. Silinmiş olabilir.'}</Body>
        )}
      </Screen>
    );
  }

  const reason = findReason(ev.reason);
  const isOwner = ev.myRole === 'owner';
  const myName = profile?.full_name || profile?.username || '';
  const organizer = isOwner ? myName : ev.owner.full_name;
  const started = Date.parse(ev.startsAt) <= now;
  const closed = !!ev.closedAt;
  const me = session?.userId ?? '';
  const perms = ev.permissions;
  const mine = myInvite(ev, me);
  const people = ev.invitees;
  const going = people.filter((p) => p.rsvp === 'going');
  const pick = people.find((p) => p.id === pickFor);
  const absent = going.filter((p) => p.attended === false).length;
  const card = findCard(ev.inviteCardId);
  // Sahip her davetlinin kartına bakabilir; davetli kendi kartını görür.
  const cardGuest: Pick<Invitee, 'full_name'> | undefined = isOwner ? (people.find((p) => p.id === cardFor) ?? people[0]) : { full_name: myName };
  const closeLabel = !going.length ? 'Etkinliği kapat' : absent ? `Etkinliği kapat · ${absent} kişi gelmedi` : 'Herkes geldi · Etkinliği kapat';
  const supportCount = REACTION_KINDS.reduce((n, k) => n + ev.reactions[k].count, 0);
  const cardText = {
    guestName: cardGuest?.full_name.split(' ')[0] ?? 'Davetli',
    hostName: organizer,
    title: ev.title,
    when: formatEventDate(ev.startsAt),
    place: ev.location ? [ev.location.name, ev.location.address].filter(Boolean).join(', ') : '',
  };

  /** İşlem başarılı olunca `ses` çalar; hata olursa hata sesi ve mesaj. */
  const fail = (e: unknown) => {
    setErr(errorToMessage(e, 'Kaydedilemedi.'));
    sesCal('hata');
  };
  const run = (p: Promise<void>, ses?: SesAdi) => {
    setErr('');
    p.then(() => {
      if (ses) sesCal(ses);
    }).catch(fail);
  };

  const waiting = people.filter((p) => p.rsvp === 'pending');
  const meWaiting = !!mine && mine.rsvp === 'pending';
  const goingNames = going.map((p) => (p.id === me ? 'Sen' : p.full_name.split(' ')[0]));
  const answered = !isOwner && !!mine && mine.rsvp !== 'pending';
  const showRsvpButtons = !isOwner && !!mine && perms.canRsvp && (!answered || degistir);
  const [cdD, cdH, cdM] = countdownParts(Date.parse(ev.startsAt), now);
  const shareMessage = [card ? cardShareText(card, cardText) : '', inviteMessage(ev, organizer, formatEventDate(ev.startsAt), etkinlikBaglantisi(ev.id))]
    .filter(Boolean)
    .join('\n\n');
  const roleLabel = isOwner ? 'Senin etkinliğin' : mine ? 'Davetlisin' : (reason?.label ?? 'Buluşma');

  return (
    <Screen
      sigdir
      header={<AppHeader />}
      footer={
        <View style={{ gap: Bosluk.b8 }}>
          {err ? <Text style={styles.err}>{err}</Text> : null}
          {!isOwner && mine ? (
            <View testID="benim-yanitim" style={{ gap: Bosluk.b8 }}>
              {showRsvpButtons ? (
                <View style={styles.yarimlar}>
                  <Dugme
                    tur="ikinci"
                    etiket="Katılamıyorum"
                    testID="yanit-katilamiyorum"
                    onPress={() => {
                      setExcuse(mine.excuse ?? '');
                      setExcuseOpen(true);
                      setDegistir(false);
                    }}
                    style={{ flex: 1, paddingHorizontal: Bosluk.b10 }}
                  />
                  <Dugme
                    etiket="Katılıyorum"
                    testID="yanit-katiliyorum"
                    ikon={<Icon name="check" size={20} strokeWidth={2.6} color={Brand.black} />}
                    onPress={() => {
                      setDegistir(false);
                      if (mine.rsvp !== 'going') run(respond(ev.id, 'going'), 'isaret_geliyor');
                    }}
                    style={{ flex: 1 }}
                  />
                </View>
              ) : (
                <View style={styles.yanitSatir}>
                  <View style={[styles.yanitCip, mine.rsvp === 'going' ? styles.yanitCipOk : mine.rsvp === 'notGoing' ? styles.yanitCipNo : null]}>
                    <Text style={styles.yanitYazi} numberOfLines={2}>
                      {myAnswerTitle(mine, closed)}
                      {mine.rsvp === 'notGoing' && mine.excuse ? ` · ${mine.excuse}` : ''}
                    </Text>
                  </View>
                  {perms.canRsvp ? <Dugme tur="ikinci" etiket="Değiştir" yukseklik={48} onPress={() => setDegistir(true)} /> : null}
                </View>
              )}
            </View>
          ) : null}
          {isOwner && perms.canClose ? (
            <Dugme etiket={closeLabel} onPress={() => setConfirmClose(true)} ikon={<Icon name="circle-check" size={20} color={Brand.black} />} />
          ) : isOwner && !closed ? (
            <ShareBar message={shareMessage} />
          ) : null}
          <SiteYazisi />
        </View>
      }>
      <View style={styles.headRow}>
        <ReasonBadge reason={ev.reason} size={56} />
        <View style={{ flex: 1, gap: Bosluk.b2 }}>
          <Text style={styles.rol} numberOfLines={1}>
            {roleLabel.toLocaleUpperCase('tr')}
          </Text>
          <Text style={styles.tarih} numberOfLines={2} maxFontSizeMultiplier={1.2}>
            {formatEventDate(ev.startsAt)}
          </Text>
          {ev.location ? (
            <Pressable onPress={() => Linking.openURL(mapsUrl(ev.location!))} accessibilityRole="link" hitSlop={6}>
              <View style={styles.yerSatir}>
                <Icon name="map-pin" size={14} color={Brand.textMuted} />
                <Text style={styles.yer} numberOfLines={2} maxFontSizeMultiplier={1.2}>
                  {[ev.location.name, ev.location.address].filter(Boolean).join(' · ')}
                </Text>
              </View>
            </Pressable>
          ) : null}
          {!isOwner ? (
            <Pressable onPress={() => openPerson(ev.owner.id)} accessibilityRole="button" accessibilityLabel={`Düzenleyen: ${ev.owner.full_name}. Profili aç`} hitSlop={6}>
              <Text style={styles.duzenleyen} numberOfLines={1}>
                Düzenleyen {ev.owner.full_name.split(' ')[0]} ›
              </Text>
            </Pressable>
          ) : ev.hasParola ? (
            <Text style={styles.duzenleyen}>Parola açık</Text>
          ) : null}
        </View>
      </View>
      <Text style={styles.title} numberOfLines={2} maxFontSizeMultiplier={1.15} accessibilityRole="header">
        {ev.title}
      </Text>

      <YeniKart style={styles.zamanKart}>
        {!started ? (
          <View style={styles.sayac} accessibilityLabel={`Başlamasına ${Number(cdD)} gün ${Number(cdH)} saat ${Number(cdM)} dakika`}>
            {(
              [
                [cdD, 'gün'],
                [cdH, 'saat'],
                [cdM, 'dk'],
              ] as const
            ).map(([v, u]) => (
              <View key={u} style={styles.sayacParca}>
                <View style={styles.sayacKutu}>
                  <Text style={styles.sayacSayi} maxFontSizeMultiplier={1.2}>
                    {v}
                  </Text>
                </View>
                <Text style={styles.sayacBirim}>{u}</Text>
              </View>
            ))}
          </View>
        ) : (
          <Text style={styles.done}>
            {closed
              ? 'Etkinlik kapandı. Puanlar işlendi.'
              : isOwner
                ? 'Etkinlik başladı. Kim geldi? Gelmeyenleri işaretle, sonra kapat.'
                : 'Etkinlik başladı. Yoklamayı düzenleyen alacak.'}
          </Text>
        )}
      </YeniKart>

      <YeniKart style={{ marginTop: Bosluk.b14 }}>
        <View style={styles.kimBaslik}>
          <Text style={styles.kimBaslikYazi}>Kim geliyor?</Text>
          <Pressable onPress={() => setPeopleOpen(true)} accessibilityRole="button" testID="davetliler-tumu" hitSlop={10} style={styles.tumu}>
            <Text style={styles.tumuYazi}>Tümü ({people.length}) ›</Text>
          </Pressable>
        </View>
        <Pressable onPress={() => setPeopleOpen(true)} accessibilityRole="button" accessibilityLabel={`${going.length} kişi geliyor. Herkesi gör`} style={styles.kimSatir}>
          <AvatarYigini kisiler={going} boy={40} en={3} halka={Brand.success} />
          <View style={{ flex: 1 }}>
            <View style={styles.noktaSatir}>
              <View style={[styles.nokta, { backgroundColor: Brand.success }]} />
              <Text style={styles.gelenSayi} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} maxFontSizeMultiplier={1.2}>
                {going.length} kişi geliyor
              </Text>
            </View>
            {goingNames.length ? (
              <Text style={styles.gelenAd} numberOfLines={2} maxFontSizeMultiplier={1.2}>
                {goingNames.length > 1 ? `${goingNames.slice(0, -1).join(', ')} ve ${goingNames[goingNames.length - 1]}` : goingNames[0]}
              </Text>
            ) : null}
          </View>
        </Pressable>
        <View style={{ marginTop: Bosluk.b12 }}>
          <IlerlemeCubugu oran={people.length ? going.length / people.length : 0} renk={Brand.success} zemin={Brand.surfaceRaised} />
        </View>
        <View style={[styles.noktaSatir, { marginTop: Bosluk.b10 }]}>
          {isOwner ? (
            <>
              <Icon name="check" size={14} strokeWidth={3} color={yeni ? Brand.yellow : Brand.textMuted} />
              <Text style={[styles.bekleyen, yeni ? { color: Brand.yellow } : null]} accessibilityLiveRegion="polite">
                {people.length} kişiye davet gitti
              </Text>
            </>
          ) : (
            <>
              <View style={[styles.nokta, { backgroundColor: Brand.warning }]} />
              <Text style={styles.bekleyen} numberOfLines={1}>
                Yanıt bekleyen: {meWaiting ? (waiting.length > 1 ? `Sen ve ${waiting.length - 1} kişi` : 'Sen') : `${waiting.length} kişi`}
              </Text>
            </>
          )}
          <View style={{ flex: 1 }} />
          <Text style={styles.oranYazi}>
            {going.length}/{people.length}
          </Text>
        </View>
      </YeniKart>

      {!isOwner && mine && (needsParola(ev, now) || (ev.hasParola && ev.myParolaOk && !closed)) ? (
        <ParolaGirKarti
          tamam={ev.myParolaOk}
          onGonder={async (p) => {
            await submitParola(ev.id, p);
            sesCal('isaret_geliyor');
          }}
        />
      ) : null}

      {ev.details ? (
        <Pressable onPress={() => setPanel('detay')} accessibilityRole="button" style={styles.detaySatir}>
          <Icon name="message-circle" size={20} color={Brand.textMuted} />
          <Text style={styles.detayYazi} numberOfLines={1}>
            {ev.details}
          </Text>
        </Pressable>
      ) : null}
      <View style={styles.yarimlar2}>
        {closed ? (
          <Dugme tur="ikinci" yukseklik={48} maxFontSizeMultiplier={1.1} etiket={`Yorumlar ${ev.comments.length}`} ikon={<Icon name="message-circle" size={18} color={Brand.text} />} onPress={() => setPanel('yorum')} style={styles.altDugme} />
        ) : null}
        <Dugme tur="ikinci" yukseklik={48} maxFontSizeMultiplier={1.1} etiket="Detay" ikon={<Icon name="sparkles" size={18} color={Brand.text} />} onPress={() => setPanel('detay')} testID="etkinlik-detay-ac" style={styles.altDugme} />
        {card && cardGuest ? (
          <Dugme tur="ikinci" yukseklik={48} maxFontSizeMultiplier={1.1} etiket="Davet kartı" ikon={<Icon name="ticket" size={18} color={Brand.text} />} onPress={() => setPanel('kart')} style={styles.altDugme} />
        ) : null}
      </View>

      <Sheet visible={peopleOpen} title="Kim geliyor?" tall onClose={() => setPeopleOpen(false)}>
        <ScrollView contentContainerStyle={{ paddingHorizontal: Bosluk.b20, paddingBottom: Bosluk.b16 }}>
          <RsvpBar counts={ev.counts} />
          <View style={styles.grid}>
            {people.map((p) => (
              <Pressable
                key={p.id}
                onPress={() => {
                  setPeopleOpen(false);
                  if (isOwner) setPickFor(p.id);
                  else openPerson(p.id);
                }}
                accessibilityRole="button"
                accessibilityLabel={`${p.full_name.split(' ')[0]}, ${rsvpLabel(p)}`}
                style={styles.cell}>
                <View style={styles.avWrap}>
                  <UyeAvatar person={p} size={64} />
                  <StatusDot rsvp={p.rsvp} />
                </View>
                <Text style={styles.cellName} numberOfLines={1}>
                  {p.id === me ? 'Sen' : p.full_name.split(' ')[0]}
                </Text>
              </Pressable>
            ))}
          </View>
          <Text style={styles.gridNote}>
            {isOwner ? (perms.canMarkAttendance ? 'Kişiye dokun: yanıtını gör, geldi/gelmedi işaretle' : 'Kişiye dokun, yanıtını gör') : 'Kişiye dokun, profilini aç'}
          </Text>
        </ScrollView>
      </Sheet>

      <Sheet visible={panel === 'detay'} title="Detay" tall onClose={() => setPanel(null)}>
        <ScrollView contentContainerStyle={{ paddingHorizontal: Bosluk.b20, paddingBottom: Bosluk.b16, gap: Bosluk.b8 }}>
          {ev.details ? (
            <>
              <Label>Detay</Label>
              <Body>{ev.details}</Body>
            </>
          ) : null}
          {ev.notes ? (
            <>
              <Label>Notlar</Label>
              <Body>{ev.notes}</Body>
            </>
          ) : null}
          {!closed ? <StoryCard reason={ev.reason} seed={me + ev.id} /> : null}
          <H2>Destekle</H2>
          <Body style={{ fontSize: Yazi.metin, lineHeight: 20 }}>{supportText(supportCount, REACTION_KINDS.length)}</Body>
          <Reactions summary={ev.reactions} big showUsers={isOwner} disabled={!perms.canSupport} onPress={(k) => run(toggleReaction(ev.id, k))} />
          {isOwner && closed ? <ShareBar message={shareMessage} /> : null}
          {perms.canDelete ? (
            <Dugme
              etiket="Etkinliği sil"
              tur="tehlike"
              onPress={() => {
                setPanel(null);
                setConfirmDelete(true);
              }}
              ikon={<Icon name="trash-2" size={18} color={Brand.black} />}
              style={{ marginTop: Bosluk.b20 }}
            />
          ) : null}
        </ScrollView>
      </Sheet>

      <Sheet visible={panel === 'kart' && !!card && !!cardGuest} title="Davet kartı" tall onClose={() => setPanel(null)}>
        <ScrollView contentContainerStyle={{ paddingHorizontal: Bosluk.b20, paddingBottom: Bosluk.b16 }}>
          {isOwner ? (
            <>
              <Body style={{ fontSize: Yazi.metin, lineHeight: 20, marginBottom: Bosluk.b10 }}>Her davetliye kendi adıyla gider. Kimin kartını görmek istersin?</Body>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: Bosluk.b8, paddingBottom: Bosluk.b12 }}>
                {people.map((p) => (
                  <Chip key={p.id} label={p.full_name.split(' ')[0]} on={p === cardGuest} onPress={() => setCardFor(p.id)} />
                ))}
              </ScrollView>
            </>
          ) : null}
          {card && cardGuest ? <InviteCard template={card} text={cardText} /> : null}
        </ScrollView>
      </Sheet>

      <Sheet visible={panel === 'yorum' && closed} title="Yorumlar" tall onClose={() => setPanel(null)}>
        <ScrollView contentContainerStyle={{ paddingHorizontal: Bosluk.b20, paddingBottom: Bosluk.b16 }} keyboardShouldPersistTaps="handled">
          <EventComments
            ev={ev}
            me={me}
            myName={myName}
            onReact={(k, cid) => toggleReaction(ev.id, k, cid)}
            onComment={(t) => addComment(ev.id, t)}
            onDelete={(cid) => deleteComment(ev.id, cid)}
            onError={fail}
          />
          {err ? <Text style={styles.err}>{err}</Text> : null}
        </ScrollView>
      </Sheet>

      <Sheet visible={!!pick && isOwner} title={pick?.full_name ?? ''} onClose={() => setPickFor(null)}>
        {pick ? (
          <View style={{ paddingHorizontal: Bosluk.b20, gap: Bosluk.b8 }}>
            <Body style={{ fontSize: Yazi.metin }}>Yanıtı: {answerLabel(pick)}</Body>
            {pick.rsvp === 'notGoing' && pick.excuse ? <Body style={{ fontSize: Yazi.metin }}>Mazeret: {pick.excuse}</Body> : null}
            {started && pick.rsvp === 'going' ? <Body style={{ fontSize: Yazi.metin }}>{attendanceText(pick, closed, ev.reason)}</Body> : null}
            {perms.canMarkAttendance && pick.rsvp === 'going' ? (
              <View style={styles.chips}>
                <Chip
                  label="Geldi"
                  on={pick.attended === true}
                  onPress={() => {
                    run(setAttendance(ev.id, pick.id, pick.attended === true ? null : true));
                    setPickFor(null);
                  }}
                />
                <Chip
                  label="Gelmedi"
                  danger
                  on={pick.attended === false}
                  onPress={() => {
                    run(setAttendance(ev.id, pick.id, pick.attended === false ? null : false));
                    setPickFor(null);
                  }}
                />
              </View>
            ) : null}
            <View style={styles.chips}>
              <Chip
                label="Profili aç"
                onPress={() => {
                  setPickFor(null);
                  openPerson(pick.id);
                }}
              />
            </View>
          </View>
        ) : null}
      </Sheet>

      <Sheet
        visible={excuseOpen}
        title="Mazeretin ne?"
        onClose={() => setExcuseOpen(false)}
        footer={
          <SheetButton
            label="Katılamıyorum de"
            onPress={() => {
              run(respond(ev.id, 'notGoing', excuse), 'isaret_gelmiyor');
              setExcuseOpen(false);
            }}
          />
        }>
        <View style={{ paddingHorizontal: Bosluk.b20, gap: Bosluk.b8 }}>
          <Body style={{ fontSize: Yazi.metin }}>Mazeret isteğe bağlı; yalnızca düzenleyen görür.</Body>
          <TextInput
            value={excuse}
            onChangeText={setExcuse}
            placeholder="Örn. O gün şehir dışındayım"
            placeholderTextColor={Brand.textMuted}
            style={styles.input}
            maxLength={MAX_EXCUSE}
            accessibilityLabel="Mazeret"
          />
        </View>
      </Sheet>

      <Sheet
        visible={confirmClose}
        title="Etkinlik kapansın mı?"
        onClose={() => setConfirmClose(false)}
        footer={
          <SheetButton
            label="Evet, kapat"
            onPress={() => {
              setConfirmClose(false);
              setErr('');
              closeEvent(ev.id)
                .then(() => {
                  // Puan işlendi: gelmeyen varsa düşüş, hepsi geldiyse artış sesi (etkinlik_kapandi yalnızca bildirimdir).
                  if (going.length) sesCal(absent ? 'puan_dustu' : 'puan_artti');
                })
                .catch(fail);
            }}
          />
        }>
        <Body style={{ paddingHorizontal: Bosluk.b20 }}>
          {absent ? `${absent} kişi gelmedi, ${going.length - absent} kişi geldi.` : going.length ? `${going.length} kişinin hepsi geldi.` : 'Gelen yok.'} Yoklama kesinleşir ve geri alınamaz. Sonra katılanlar yorum yapıp beğenebilir.
        </Body>
      </Sheet>

      <Sheet
        visible={confirmDelete}
        title="Silinsin mi?"
        onClose={() => setConfirmDelete(false)}
        footer={
          <SheetButton
            danger
            label="Evet, sil"
            onPress={() => {
              setConfirmDelete(false);
              deleteEvent(ev.id)
                .then(() => {
                  router.replace('/');
                })
                .catch(fail);
            }}
          />
        }>
        <Body style={{ paddingHorizontal: Bosluk.b20 }}>
          &quot;{ev.title}&quot;, yanıtları ve yorumlarıyla birlikte silinecek.{closed ? '' : ' Davetlilere iptal bildirimi gider.'}
        </Body>
      </Sheet>
    </Screen>
  );
}

function myAnswerTitle(i: Invitee, closed: boolean) {
  if (closed && i.rsvp === 'going') return i.attended === false ? 'Yoklamada gelmedin olarak işaretlendin' : 'Katıldın';
  if (i.rsvp === 'going') return 'Yanıtın: Katılıyorum';
  if (i.rsvp === 'notGoing') return 'Yanıtın: Katılamıyorum';
  return closed ? 'Yanıt vermedin' : 'Davet edildin';
}

function answerLabel(a: Attendee) {
  return a.rsvp === 'going' ? 'Katılıyorum' : a.rsvp === 'notGoing' ? 'Katılamıyorum' : 'Henüz yanıt vermedi';
}

function supportText(n: number, kinds: number) {
  return n ? `${n} destek tepkisi. Katılanlar ❤️ 👍 👀 ile destekleyebilir.` : `Katılanlar etkinliği ${kinds} tepkiyle destekleyebilir: ❤️ 👍 👀`;
}

function attendanceText(a: Attendee, closed: boolean, reason: string) {
  // Puan yalnız Profil'de görünür (Fambo, 18 Ara 2026); burada yalnız durum yazar.
  if (a.attended === true) return 'Geldi';
  if (a.attended === false) return 'Gelmedi';
  return closed ? 'Geldi' : 'İşaretlenmezse geldi sayılır';
}



function rsvpLabel(a: Attendee) {
  return a.rsvp === 'going' ? 'geliyor' : a.rsvp === 'notGoing' ? 'gelmiyor' : 'bekleniyor';
}

const GRAY = Brand.gray;
const CORAL = Brand.danger;

function RsvpBar({ counts }: { counts: { going: number; notGoing: number; pending: number } }) {
  const total = counts.going + counts.notGoing + counts.pending;
  return (
    <View style={{ marginTop: Bosluk.b22 }}>
      <View style={styles.bar} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {total ? (
          <>
            <View style={{ flex: counts.going, backgroundColor: Brand.yellow }} />
            <View style={{ flex: counts.notGoing, backgroundColor: CORAL }} />
            <View style={{ flex: counts.pending, backgroundColor: GRAY }} />
          </>
        ) : null}
      </View>
      <Text style={styles.barText}>
        {counts.going} geliyor · {counts.notGoing} gelmiyor · {counts.pending} bekleniyor
      </Text>
    </View>
  );
}

function StatusDot({ rsvp }: { rsvp: Attendee['rsvp'] }) {
  const bg = rsvp === 'going' ? Brand.yellow : rsvp === 'notGoing' ? CORAL : GRAY;
  return (
    <View style={[styles.dot, { backgroundColor: bg }]}>
      {rsvp === 'going' ? (
        <Icon name="check" size={12} strokeWidth={3.2} color={Brand.black} />
      ) : rsvp === 'notGoing' ? (
        <Icon name="x" size={12} strokeWidth={3.2} color={Brand.black} />
      ) : (
        <Text style={styles.dotQ}>?</Text>
      )}
    </View>
  );
}


function Chip({ label, on, danger, onPress, testID }: { label: string; on?: boolean; danger?: boolean; onPress: () => void; testID?: string }) {
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      style={[styles.chip, on && (danger ? styles.chipDanger : styles.chipOn)]}>
      <Text style={[styles.chipText, on && { color: Brand.black }]}>{label}</Text>
    </Pressable>
  );
}


const styles = StyleSheet.create({
  headRow: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b16, marginTop: Bosluk.b8 },
  rol: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kucuk, letterSpacing: 1.4, color: Brand.yellow },
  tarih: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.bolum, color: Brand.text },
  yerSatir: { flexDirection: 'row', alignItems: 'flex-start', gap: Bosluk.b4 },
  yer: { flexShrink: 1, fontFamily: BrandFonts.body, fontSize: Yazi.metin, color: Brand.textMuted, textDecorationLine: 'underline' },
  duzenleyen: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, color: Brand.textMuted },
  title: { fontFamily: BrandFonts.display, fontSize: Yazi.dev, lineHeight: 48, letterSpacing: 0.3, color: Brand.text, marginTop: Bosluk.b14 },
  zamanKart: { marginTop: Bosluk.b14, paddingVertical: Bosluk.b12 },
  sayac: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b12 },
  sayacParca: { flexDirection: 'row', alignItems: 'flex-end', gap: Bosluk.b6 },
  sayacKutu: { minWidth: 56, paddingHorizontal: Bosluk.b8, paddingVertical: Bosluk.b4, borderRadius: Kose.k16, borderWidth: 1, borderColor: Brand.line, backgroundColor: Brand.black, alignItems: 'center' },
  sayacSayi: { fontFamily: BrandFonts.display, fontSize: Yazi.sayac, lineHeight: 40, color: Brand.text },
  sayacBirim: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, color: Brand.textMuted, marginBottom: Bosluk.b6 },
  done: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.metin, lineHeight: 20, color: Brand.yellow },
  kimBaslik: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: Bosluk.b10 },
  kimBaslikYazi: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.bolum, color: Brand.text },
  tumu: { minHeight: 32, justifyContent: 'center' },
  tumuYazi: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.metin, color: Brand.yellow },
  kimSatir: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b12, minHeight: 48 },
  noktaSatir: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b8 },
  nokta: { width: 8, height: 8, borderRadius: Kose.k4 },
  gelenSayi: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kart, color: Brand.text },
  gelenAd: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, color: Brand.textMuted, marginTop: Bosluk.b2 },
  bekleyen: { flexShrink: 1, fontFamily: BrandFonts.body, fontSize: Yazi.metin, color: Brand.textMuted },
  oranYazi: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.metin, color: Brand.text },
  detaySatir: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b10, minHeight: 44, marginTop: Bosluk.b10 },
  detayYazi: { flex: 1, fontFamily: BrandFonts.body, fontSize: Yazi.kart, color: Brand.textMuted },
  yarimlar: { flexDirection: 'row', gap: Bosluk.b10 },
  // Taşma düzeltmesi (Fambo 19 Ara): alt düğmeler alt alta, tam genişlik, yazı kesilmez.
  yarimlar2: { flexDirection: 'row', flexWrap: 'wrap', gap: Bosluk.b10, marginTop: Bosluk.b10 },
  altDugme: { flexBasis: '100%' },
  yanitSatir: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b10 },
  yanitCip: { flex: 1, minHeight: 48, justifyContent: 'center', paddingHorizontal: Bosluk.b14, borderRadius: Kose.k16, backgroundColor: Brand.surfaceRaised },
  yanitCipOk: { backgroundColor: Brand.successSurface },
  yanitCipNo: { backgroundColor: Brand.dangerSoft },
  yanitYazi: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.metin, color: Brand.text },
  err: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.metin, color: Brand.danger, marginTop: Bosluk.b8 },
  bar: { flexDirection: 'row', height: 10, borderRadius: 5, overflow: 'hidden', backgroundColor: Brand.surfaceRaised },
  barText: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.metin, color: Brand.textMuted, marginTop: Bosluk.b8 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginTop: Bosluk.b16, rowGap: Bosluk.b14 },
  cell: { width: '33.333%', alignItems: 'center', minHeight: 44, gap: Bosluk.b6 },
  avWrap: { width: 64, height: 64 },
  dot: { position: 'absolute', right: -4, bottom: -2, width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: Brand.black },
  dotQ: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kucuk, color: Brand.text, lineHeight: 14 },
  cellName: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.metin, color: Brand.text, maxWidth: '90%' },
  gridNote: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, color: Brand.textMuted, marginTop: Bosluk.b12, opacity: 0.8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Bosluk.b8 },
  // 53 × ARAYUZ_OLCEGI (0.9) = 48dp: Android en küçük dokunma alanı.
  chip: { minHeight: 53, paddingHorizontal: Bosluk.b14, borderRadius: Kose.k12, backgroundColor: Brand.surfaceRaised, justifyContent: 'center' },
  chipOn: { backgroundColor: Brand.yellow },
  chipDanger: { backgroundColor: Brand.danger },
  chipText: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.metin, color: Brand.text },
  input: {
    height: 52,
    borderRadius: Kose.k12,
    borderWidth: 1.5,
    borderColor: Brand.line,
    paddingHorizontal: Bosluk.b14,
    color: Brand.text,
    fontFamily: BrandFonts.body,
    fontSize: Yazi.kart,
  },
});
