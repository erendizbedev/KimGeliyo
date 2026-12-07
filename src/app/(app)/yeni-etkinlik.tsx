import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { AppHeader, Body, H1, PrimaryButton, Screen } from '@/components/drawer/brand-ui';
import { DateTimePicker } from '@/components/kimgeliyo/date-time-picker';
import { FriendAvatar } from '@/components/kimgeliyo/friend-avatar';
import { FriendPicker } from '@/components/kimgeliyo/friend-picker';
import { iconForReason } from '@/components/kimgeliyo/icon';
import { PickerRow, TextRow } from '@/components/kimgeliyo/form-row';
import { LocationSheet } from '@/components/kimgeliyo/location-sheet';
import { ReasonPicker } from '@/components/kimgeliyo/reason-picker';
import { Brand, BrandFonts } from '@/constants/brand';
import { formatEventDate } from '@/lib/date-utils';
import { findReason } from '@/lib/event-reasons';
import { useKimGeliyo } from '@/lib/kimgeliyo-context';
import { EVENT_ERROR_MESSAGES, MAX_TITLE, validateEvent, type EventFieldError, type EventLocation } from '@/lib/kimgeliyo-service';
import { errorToMessage } from '@/lib/errors';

type SheetName = 'reason' | 'people' | 'when' | 'where' | null;

/** "Kim Geliyo?" — yeni buluşma oluşturma. */
export default function NewEventScreen() {
  const { friends, createEvent, friendById } = useKimGeliyo();
  const [sheet, setSheet] = useState<SheetName>(null);
  const [reason, setReason] = useState<string | null>(null);
  const [inviteeIds, setInviteeIds] = useState<string[]>([]);
  const [startsAt, setStartsAt] = useState<string | null>(null);
  const [location, setLocation] = useState<EventLocation | null>(null);
  const [title, setTitle] = useState('');
  const [details, setDetails] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<EventFieldError | null>(null);
  const [saveError, setSaveError] = useState('');
  const [saving, setSaving] = useState(false);

  const r = findReason(reason);
  const close = () => setSheet(null);
  const picked = inviteeIds.map(friendById).filter((f) => !!f);

  async function onSave() {
    if (saving) return;
    const input = { reason: reason ?? '', title, startsAt: startsAt ?? '', inviteeIds, location, details, notes };
    const err = validateEvent(input);
    setError(err);
    setSaveError('');
    if (err) return;
    setSaving(true);
    try {
      const ev = await createEvent(input);
      router.replace({ pathname: '/etkinlik/[id]', params: { id: ev.id, yeni: '1' } });
    } catch (e) {
      setSaveError(errorToMessage(e, 'Kaydedilemedi.'));
      setSaving(false);
    }
  }

  return (
    <Screen
      header={<AppHeader title="KimGeliyo" accent="?" />}
      footer={<PrimaryButton label={saving ? 'Kaydediliyor…' : 'Kimler geliyor, gönder'} onPress={onSave} disabled={saving} />}>
      <H1 accent="kim geliyor?">Buluşma kur,</H1>
      <Body style={{ marginTop: 6, marginBottom: 18 }}>Sebebi seç, kişileri ekle, gerisi kolay.</Body>

      <View style={{ gap: 12 }}>
        <PickerRow
          icon={iconForReason(reason)}
          label="Buluşma sebebi"
          value={r?.label}
          placeholder="Listeden seç"
          onPress={() => setSheet('reason')}
          error={error === 'reason'}
        />
        <PickerRow
          icon="users"
          label="Kimler gelsin?"
          value={picked.length ? `${picked.length} kişi seçildi` : undefined}
          placeholder="Arkadaşlarından seç"
          onPress={() => setSheet('people')}
          error={error === 'invitees'}>
          {picked.length ? (
            <View style={styles.faces}>
              {picked.slice(0, 8).map((f, i) => (
                <View key={f.id} style={[styles.face, { marginLeft: i ? -10 : 0 }]}>
                  <FriendAvatar look={f.avatar} size={30} />
                </View>
              ))}
              {picked.length > 8 ? <Text style={styles.more}>+{picked.length - 8}</Text> : null}
            </View>
          ) : null}
        </PickerRow>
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

      {error || saveError ? (
        <Text style={styles.error} accessibilityLiveRegion="polite">
          {saveError || EVENT_ERROR_MESSAGES[error!]}
        </Text>
      ) : null}

      <ReasonPicker visible={sheet === 'reason'} value={reason} onSelect={setReason} onClose={close} />
      <FriendPicker visible={sheet === 'people'} friends={friends} value={inviteeIds} onDone={setInviteeIds} onClose={close} />
      <DateTimePicker visible={sheet === 'when'} value={startsAt} onDone={setStartsAt} onClose={close} />
      <LocationSheet visible={sheet === 'where'} value={location} onDone={setLocation} onClose={close} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  faces: { flexDirection: 'row', alignItems: 'center', marginTop: 8 },
  face: { borderRadius: 16, borderWidth: 2, borderColor: Brand.surface },
  more: { fontFamily: BrandFonts.bodySemiBold, fontSize: 13, color: Brand.yellow, marginLeft: 6 },
  error: { fontFamily: BrandFonts.bodyMedium, fontSize: 15, color: Brand.danger, marginTop: 14 },
});
