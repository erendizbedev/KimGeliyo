import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppHeader, H1, PrimaryButton, Screen } from '@/components/drawer/brand-ui';
import { CardPicker } from '@/components/kimgeliyo/card-picker';
import { DateTimePicker } from '@/components/kimgeliyo/date-time-picker';
import { FriendPicker } from '@/components/kimgeliyo/friend-picker';
import { Icon, iconForReason } from '@/components/kimgeliyo/icon';
import { FORM_YAZI_SINIRI, PickerRow, TextRow } from '@/components/kimgeliyo/form-row';
import { LocationSheet } from '@/components/kimgeliyo/location-sheet';
import { PremiumLockSheet, PremiumTag, type LockTopic } from '@/components/kimgeliyo/premium-lock';
import { EventPointsCard } from '@/components/kimgeliyo/event-extras';
import { EtkinlikParolaSecimi } from '@/components/kimgeliyo/parola';
import { ReasonPicker } from '@/components/kimgeliyo/reason-picker';
import { UyeAvatar } from '@/components/takip/uye-ui';
import { Brand, BrandFonts } from '@/constants/brand';
import { Yazi } from '@/constants/yazi';
import { useAuth } from '@/lib/auth';
import { formatEventDate, formatTrDay } from '@/lib/date-utils';
import { isPerkEnabled, isReasonLocked } from '@/lib/entitlements';
import { reasonPoints } from '@/lib/event-points';
import { findReason } from '@/lib/event-reasons';
import { cardsForReason, findCard } from '@/lib/invite-cards';
import { useKimGeliyo } from '@/lib/kimgeliyo-context';
import { EVENT_ERROR_MESSAGES, MAX_TITLE, validateEvent, type EventFieldError, type EventLocation } from '@/lib/kimgeliyo-service';
import { errorToMessage } from '@/lib/errors';
import { useFollow } from '@/lib/follow-context';
import { sesCal } from '@/lib/ses';
import { Bosluk, Kose } from '@/constants/olcu';

/** bulusma_olustu (0,21 s) bitince davet_gitti başlasın. */
const DAVET_SES_GECIKME_MS = 300;

type SheetName = 'reason' | 'people' | 'when' | 'where' | 'card' | null;

/** "Kim Geliyo?" — yeni buluşma oluşturma. */
export default function NewEventScreen() {
  const { createEvent, premium, quota, refreshPremium } = useKimGeliyo();
  // Davet edilebilenler: takip ettiğin kişiler (isteğini kabul edenler), sunucudan.
  const { followingPeople, refresh: refreshFollow, listStatus, listError } = useFollow();
  const { profile } = useAuth();
  useFocusEffect(
    useCallback(() => {
      void refreshPremium();
      void refreshFollow();
    }, [refreshPremium, refreshFollow]),
  );
  const [sheet, setSheet] = useState<SheetName>(null);
  const [lock, setLock] = useState<LockTopic | null>(null);
  const [reason, setReasonState] = useState<string | null>(null);
  const [cardId, setCardId] = useState<string | null>(null);
  const [inviteeIds, setInviteeIds] = useState<string[]>([]);
  const [startsAt, setStartsAt] = useState<string | null>(null);
  const [location, setLocation] = useState<EventLocation | null>(null);
  const [title, setTitle] = useState('');
  const [details, setDetails] = useState('');
  const [notes, setNotes] = useState('');
  const [parolaAcik, setParolaAcik] = useState(false);
  const [parola, setParola] = useState('');
  const [error, setError] = useState<EventFieldError | null>(null);
  const [saveError, setSaveError] = useState('');
  const [saving, setSaving] = useState(false);

  const r = findReason(reason);
  const close = () => setSheet(null);
  const picked = inviteeIds.map((id) => followingPeople.find((p) => p.id === id)).filter((p) => !!p);
  // Premium davet kartları: yalnızca Premium'da ve kartı olan sebeplerde.
  const cardsOpen = premium.isPremium && isPerkEnabled('inviteCards');
  const cards = cardsOpen ? cardsForReason(reason) : [];
  // Ücretsiz kullanıcı kartı olan bir sebebi seçince kilitli kart satırı görür (sebep kilitlenmez).
  const lockedCards = !cardsOpen && isPerkEnabled('inviteCards') ? cardsForReason(reason) : [];
  const card = findCard(cardId);
  const host = profile?.full_name || profile?.username || '';
  const cardSample = {
    guestName: picked[0]?.full_name.split(' ')[0] ?? 'Davetli',
    hostName: host,
    title: title.trim() || r?.label || '',
    when: startsAt ? formatEventDate(startsAt) : '',
    place: location ? [location.name, location.address].filter(Boolean).join(', ') : '',
  };
  const limitReached = !quota.canCreate;
  // Zorunlu üç adım: sebep, kişiler, tarih. Alt çubukta ilerleme olarak gösterilir.
  const steps = [!!reason, inviteeIds.length > 0, !!startsAt];
  const doneCount = steps.filter(Boolean).length;

  /** Sebep değişince o sebebe ait olmayan kart seçimi düşer. */
  function setReason(key: string) {
    setReasonState(key);
    if (cardId && findCard(cardId)?.reasonKey !== key) setCardId(null);
    // Premium'da sebebin özel kartı hazır gelir; istenirse değiştirilir ya da kaldırılır.
    if (premium.isPremium && isPerkEnabled('inviteCards') && findCard(cardId)?.reasonKey !== key) setCardId(cardsForReason(key)[0]?.id ?? null);
  }

  async function onSave() {
    if (saving) return;
    if (limitReached) {
      setLock({ kind: 'limit' });
      return;
    }
    const input = { reason: reason ?? '', title, startsAt: startsAt ?? '', inviteeIds, location, details, notes, inviteCardId: cardId, parola: parolaAcik ? parola : null };
    const err = validateEvent(input);
    setError(err);
    setSaveError('');
    if (err) {
      sesCal('hata');
      return;
    }
    setSaving(true);
    try {
      const ev = await createEvent(input);
      // Üst üste binmesin: önce buluşma oluştu, kısa aralıkla davet gitti (davetli varsa).
      sesCal('bulusma_olustu');
      if (inviteeIds.length) setTimeout(() => sesCal('davet_gitti'), DAVET_SES_GECIKME_MS);
      router.replace({ pathname: '/etkinlik/[id]', params: { id: ev.id, yeni: '1' } });
    } catch (e) {
      setSaveError(errorToMessage(e, 'Kaydedilemedi.'));
      setSaving(false);
      const code = (e as { code?: string }).code;
      if (code === 'monthly_limit_reached') setLock({ kind: 'limit' });
      else if (code === 'premium_required') setLock({ kind: isReasonLocked(reason, false) ? 'reason' : 'card', reason: reason ?? '' });
      else sesCal('hata');
    }
  }

  return (
    <Screen
      header={<AppHeader />}
      footer={
        <View style={{ gap: Bosluk.b10 }}>
          <View style={styles.progress} accessibilityLabel={`Zorunlu adımlar: 3 adımdan ${doneCount} tanesi tamam`}>
            <View style={styles.bars}>
              {steps.map((ok, i) => (
                <View key={i} style={[styles.bar, ok && styles.barOn]} />
              ))}
            </View>
            <Text style={styles.progressText} maxFontSizeMultiplier={FORM_YAZI_SINIRI} numberOfLines={1}>
              {doneCount === 3 ? 'Hazır, gönderebilirsin' : `${doneCount}/3 · sebep, kişiler, tarih`}
            </Text>
          </View>
          <PrimaryButton
            compact
            label={limitReached ? "Bu ayın hakkı doldu · Premium'a bak" : saving ? 'Kaydediliyor…' : reason ? `Kimler geliyor, gönder · +${reasonPoints(reason)} puan` : 'Kimler geliyor, gönder'}
            onPress={onSave}
            disabled={saving}
            trailing={
              limitReached || saving ? null : (
                <View style={styles.go}>
                  <Icon name="arrow-right" size={16} strokeWidth={2.6} color={Brand.yellow} />
                </View>
              )
            }
          />
        </View>
      }>
      <H1 compact accent="kim geliyor?">
        Buluşma kur,
      </H1>
      <Text style={styles.sub} maxFontSizeMultiplier={FORM_YAZI_SINIRI}>
        Sebebi seç, kişileri ekle, gerisi kolay.
      </Text>

      {!quota.isPremium && quota.limit !== null ? (
        <View testID="aylik-hak" style={[styles.quota, limitReached && styles.quotaFull]} accessibilityLiveRegion="polite">
          <Icon name={limitReached ? 'lock' : 'calendar-days'} size={20} color={limitReached ? Brand.black : Brand.yellow} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.quotaTitle, limitReached && { color: Brand.black }]}>
              {limitReached ? 'Bu ayki buluşma hakkın doldu' : `Bu ay ${quota.remaining} buluşma hakkın kaldı`}
            </Text>
            <Text style={[styles.quotaText, limitReached && { color: Brand.black }]}>
              Ücretsiz planda ayda {quota.limit} buluşma. Yeni hakkın {quota.resetsAt ? `${formatTrDay(quota.resetsAt)} tarihinde` : 'ayın 1\'inde'} gelir. Katılmak hep ücretsiz.
            </Text>
          </View>
        </View>
      ) : null}

      <View style={{ gap: Bosluk.b10 }}>
        <PickerRow
          icon={iconForReason(reason)}
          label="Buluşma sebebi"
          value={r?.label}
          placeholder="Listeden seç"
          onPress={() => setSheet('reason')}
          error={error === 'reason'}
        />
        {cards.length ? (
          <PickerRow
            icon="ticket"
            label="Davet kartı"
            value={card?.name}
            placeholder={`${cards.length} özel kart arasından seç`}
            onPress={() => setSheet('card')}>
            <View style={{ marginTop: Bosluk.b6, alignSelf: 'flex-start' }}>
              <PremiumTag />
            </View>
          </PickerRow>
        ) : null}
        {lockedCards.length ? (
          <PickerRow icon="ticket" label="Davet kartı" placeholder="Premium'la özel kart" onPress={() => setLock({ kind: 'card', reason: reason ?? '' })}>
            <View style={{ marginTop: Bosluk.b6, alignSelf: 'flex-start' }}>
              <PremiumTag locked />
            </View>
          </PickerRow>
        ) : null}
        <EventPointsCard reason={reason} />
        <PickerRow
          icon="users"
          label="Kimler gelsin?"
          value={picked.length ? `${picked.length} kişi seçildi` : undefined}
          placeholder="Takip ettiklerinden seç"
          onPress={() => setSheet('people')}
          error={error === 'invitees'}>
          {picked.length ? (
            <View style={styles.faces}>
              {picked.slice(0, 8).map((f, i) => (
                <View key={f.id} style={[styles.face, { marginLeft: i ? -8 : 0 }]}>
                  <UyeAvatar person={f} size={26} />
                </View>
              ))}
              {picked.length > 8 ? <Text style={styles.more}>+{picked.length - 8}</Text> : null}
            </View>
          ) : null}
        </PickerRow>
        {listStatus === 'error' ? (
          <Text style={styles.hint}>
            {listError} Takip ettiklerin yüklenemedi.{' '}
            <Text style={styles.link} onPress={() => void refreshFollow()} accessibilityRole="button">
              Tekrar dene
            </Text>
          </Text>
        ) : listStatus === 'ready' && !followingPeople.length ? (
          <View style={styles.hintBox} testID="davet-bos">
            <Text style={styles.hint}>
              Henüz kimseyi takip etmiyorsun. Arkadaşlarını kullanıcı adıyla bul, takip isteği gönder; kabul edenleri davet edebilirsin.
            </Text>
            <Pressable onPress={() => router.push('/kisi-bul')} accessibilityRole="button" style={({ pressed }) => [styles.findBtn, pressed && { opacity: 0.75 }]}>
              <Icon name="search" size={16} color={Brand.black} />
              <Text style={styles.findText}>Kişi bul</Text>
            </Pressable>
          </View>
        ) : null}
        <PickerRow
          icon="calendar-days"
          label="Tarih ve saat"
          value={startsAt ? formatEventDate(startsAt) : undefined}
          placeholder="Takvimden seç"
          onPress={() => setSheet('when')}
          error={error === 'startsAt' || error === 'past'}
        />
        <PickerRow
          icon="map-pin"
          label="Konum"
          value={location ? [location.name, location.address].filter(Boolean).join(' · ') : undefined}
          placeholder="Yer adı ya da adres ekle"
          onPress={() => setSheet('where')}
        />
        <TextRow
          testID="etkinlik-baslik"
          icon="type"
          label="Başlık"
          value={title}
          onChangeText={setTitle}
          placeholder={r ? `Örn. ${r.label}` : 'Örn. Cumartesi halı saha'}
          maxLength={MAX_TITLE}
        />
        <TextRow icon="align-left" label="Detay" value={details} onChangeText={setDetails} placeholder="Ne yapacağız, ne getirelim?" multiline maxLength={500} />
        <TextRow icon="notebook-pen" label="Notlar" value={notes} onChangeText={setNotes} placeholder="Kendine ya da davetlilere not" multiline maxLength={500} />
      </View>

      <EtkinlikParolaSecimi
        acik={parolaAcik}
        onToggle={() => {
          setParolaAcik((a) => !a);
          if (error === 'parola') setError(null);
        }}
        parola={parola}
        onParola={(v) => {
          setParola(v);
          if (error === 'parola') setError(null);
        }}
        hata={error === 'parola' ? EVENT_ERROR_MESSAGES.parola : undefined}
      />

      {(error && error !== 'parola') || saveError ? (
        <Text style={styles.error} accessibilityLiveRegion="polite">
          {saveError || EVENT_ERROR_MESSAGES[error!]}
        </Text>
      ) : null}

      <ReasonPicker
        visible={sheet === 'reason'}
        value={reason}
        isPremium={premium.isPremium}
        onSelect={setReason}
        onLocked={(key) => setLock({ kind: 'reason', reason: key })}
        onClose={close}
      />
      <CardPicker visible={sheet === 'card'} reason={reason} value={cardId} sample={cardSample} onSelect={setCardId} onClose={close} />
      <PremiumLockSheet topic={lock} onClose={() => setLock(null)} />
      <FriendPicker visible={sheet === 'people'} friends={followingPeople} value={inviteeIds} onDone={setInviteeIds} onClose={close} />
      <DateTimePicker visible={sheet === 'when'} value={startsAt} onDone={setStartsAt} onClose={close} />
      <LocationSheet visible={sheet === 'where'} value={location} onDone={setLocation} onClose={close} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  sub: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, lineHeight: 20, color: Brand.textMuted, marginTop: Bosluk.b6, marginBottom: Bosluk.b16 },
  progress: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b10 },
  bars: { flexDirection: 'row', gap: Bosluk.b4 },
  bar: { width: 18, height: 4, borderRadius: Kose.k2, backgroundColor: Brand.line },
  barOn: { backgroundColor: Brand.yellow },
  progressText: { flex: 1, fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.kucuk, color: Brand.textMuted },
  go: { width: 28, height: 28, borderRadius: Kose.k14, backgroundColor: Brand.black, alignItems: 'center', justifyContent: 'center' },
  faces: { flexDirection: 'row', alignItems: 'center', marginTop: Bosluk.b8 },
  face: { borderRadius: Kose.k16, borderWidth: 2, borderColor: Brand.surface },
  more: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.metin, color: Brand.yellow, marginLeft: Bosluk.b6 },
  error: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.metin, color: Brand.danger, marginTop: Bosluk.b14 },
  hintBox: { gap: Bosluk.b8, padding: Bosluk.b12, borderRadius: Kose.k14, borderWidth: 1, borderColor: Brand.line, backgroundColor: Brand.surface },
  hint: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, lineHeight: 19, color: Brand.textMuted },
  link: { fontFamily: BrandFonts.bodySemiBold, color: Brand.yellow },
  findBtn: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b6, alignSelf: 'flex-start', minHeight: 44, paddingHorizontal: Bosluk.b14, borderRadius: Kose.k12, backgroundColor: Brand.yellow },
  findText: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.metin, color: Brand.black },
  quota: {
    flexDirection: 'row',
    gap: Bosluk.b12,
    alignItems: 'flex-start',
    borderWidth: 1,
    borderColor: Brand.line,
    backgroundColor: Brand.surface,
    borderRadius: Kose.k16,
    padding: Bosluk.b14,
    marginBottom: Bosluk.b14,
  },
  quotaFull: { backgroundColor: Brand.yellow, borderColor: Brand.yellow },
  quotaTitle: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.metin, color: Brand.text },
  quotaText: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, lineHeight: 19, color: Brand.textMuted, marginTop: Bosluk.b2 },
});
