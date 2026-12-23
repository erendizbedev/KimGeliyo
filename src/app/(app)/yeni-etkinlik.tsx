import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { BackHandler, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';

import { Screen } from '@/components/drawer/brand-ui';
import { CardPicker } from '@/components/kimgeliyo/card-picker';
import { DateTimePicker } from '@/components/kimgeliyo/date-time-picker';
import { FriendPicker } from '@/components/kimgeliyo/friend-picker';
import { GorselEkleKarti, type SecilenGorsel } from '@/components/kimgeliyo/gorsel-ekle-karti';
import { Icon } from '@/components/kimgeliyo/icon';
import type { IconName } from '@/components/kimgeliyo/icon-data';
import { FORM_YAZI_SINIRI, GeriCubugu, TextRow } from '@/components/kimgeliyo/form-row';
import { LocationSheet } from '@/components/kimgeliyo/location-sheet';
import { PremiumLockSheet, type LockTopic } from '@/components/kimgeliyo/premium-lock';
import { EtkinlikParolaSecimi } from '@/components/kimgeliyo/parola';
import { ReasonPicker } from '@/components/kimgeliyo/reason-picker';
import { Sheet, SheetButton } from '@/components/kimgeliyo/sheet';
import {
  BolumBasligi,
  CizgiDugme,
  EtkinlikIkonu,
  GradyanDugme,
  Hap,
  IkonKutu,
  Kart,
  OkIsareti,
  Satir,
  SayfaBasligi,
} from '@/components/sevdigim';
import { confirmAction } from '@/components/takip/onay';
import { Brand, BrandFonts } from '@/constants/brand';
import { Yazi } from '@/constants/yazi';
import { ETKIN_OLCEK, YAZI_CARPANI } from '@/lib/arayuz-olcegi';
import { useAuth } from '@/lib/auth';
import { formatEventDate, formatTrDay } from '@/lib/date-utils';
import { isPerkEnabled, isReasonLocked } from '@/lib/entitlements';
import { findReason } from '@/lib/event-reasons';
import { cardsForReason, findCard } from '@/lib/invite-cards';
import { useKimGeliyo } from '@/lib/kimgeliyo-context';
import { EVENT_ERROR_MESSAGES, MAX_TITLE, validateEvent, type EventFieldError, type EventLocation } from '@/lib/kimgeliyo-service';
import { errorToMessage } from '@/lib/errors';
import { useFollow } from '@/lib/follow-context';
import { goBackOrHome, handleHardwareBack } from '@/lib/navigation';
import { dokunus } from '@/lib/dokunus';
import { Bosluk, Ikon, Kose, SAYFA_KENAR } from '@/constants/olcu';

/** bulusma_olustu (0,21 s) bitince davet_gitti başlasın. */

/** Tasarım 48 tür ızgarası (sekiz tür); geri kalanı "Tümü" ile açılır. */
const TURLER = ['kahvalti', 'dogum-gunu', 'hali-saha', 'sinema', 'konser', 'aksam-yemegi', 'kahve', 'parti'];
/** Izgarada kısa etiket (tasarımdaki gibi). */
const TUR_ETIKET: Record<string, string> = {
  kahvalti: 'Kahvaltı',
  'dogum-gunu': 'Doğum günü',
  'hali-saha': 'Halı saha',
  sinema: 'Sinema',
  konser: 'Konser',
  'aksam-yemegi': 'Yemek',
  kahve: 'Kahve',
  parti: 'Parti',
};
/** Saat penceresindeki hazır saatler; başka saat takvimden seçilir. */
const SAATLER = [9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23];
const KISA_GUN = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];
const KISA_AY = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
const UZUN_AY = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const GUN_ADLARI = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];

function gunBasi(ms: number): number {
  const d = new Date(ms);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/** Bugün, Yarın ve (yarından sonraki) ilk Cumartesi; Cumartesi yarına denk gelirse Pazar. */
export function hizliGunler(simdi: number): { etiket: string; gun: number }[] {
  const bugun = gunBasi(simdi);
  const gunEkle = (n: number) => {
    const d = new Date(bugun);
    d.setDate(d.getDate() + n);
    return d.getTime();
  };
  const liste = [
    { etiket: 'Bugün', gun: bugun },
    { etiket: 'Yarın', gun: gunEkle(1) },
  ];
  for (let n = 2; n <= 8; n++) {
    const g = gunEkle(n);
    const hg = new Date(g).getDay();
    if (hg === 6 || hg === 0) {
      liste.push({ etiket: GUN_ADLARI[hg], gun: g });
      break;
    }
  }
  return liste;
}

/** Gün başı + saat -> ISO (yerel saat). */
export function zamanBirlestir(gun: number, saat: number): string {
  const d = new Date(gun);
  d.setHours(saat, 0, 0, 0);
  return d.toISOString();
}

/** Zorunlu adımların adı (formdaki sıra). */
const ADIM_ADI = ['Etkinlik türü', 'Tarih ve saat', 'Davetliler'];

type SheetName = 'reason' | 'people' | 'when' | 'where' | 'card' | 'gun' | 'saat' | 'ekstra' | null;

/** Yeni etkinlik oluşturma (Tasarım 48). */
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
  // Arkadaşlar'daki "Davet et" bu formu ?davetli=<id> ile açar: kişi baştan seçili gelir.
  const { davetli } = useLocalSearchParams<{ davetli?: string }>();
  const [inviteeIds, setInviteeIds] = useState<string[]>(() => (typeof davetli === 'string' && davetli ? [davetli] : []));
  const [location, setLocation] = useState<EventLocation | null>(null);
  const [title, setTitle] = useState('');
  const [details, setDetails] = useState('');
  const [notes, setNotes] = useState('');
  const [gorsel, setGorsel] = useState<SecilenGorsel | null>(null);
  const [parolaAcik, setParolaAcik] = useState(false);
  const [parola, setParola] = useState('');
  const [error, setError] = useState<EventFieldError | null>(null);
  const [saveError, setSaveError] = useState('');
  const [saving, setSaving] = useState(false);
  const [gun, setGun] = useState<number | null>(null);
  const [saat, setSaat] = useState<number | null>(null);
  const [ozelZaman, setOzelZaman] = useState<string | null>(null);
  const [simdi] = useState(() => Date.now());

  const r = findReason(reason);
  const gunler = hizliGunler(simdi);
  // Hızlı çiplerden (gün + saat) ya da takvimden (ozelZaman) gelen zaman.
  const startsAt = ozelZaman ?? (gun !== null && saat !== null ? zamanBirlestir(gun, saat) : null);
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
  const listeHata = listStatus === 'error' && !followingPeople.length;
  // Zorunlu üç adım, formdaki sırayla: tür, zaman, davetliler. Çubuk ve yazı aynı sırayı kullanır.
  const steps = [!!reason, !!startsAt, inviteeIds.length > 0];
  const doneCount = steps.filter(Boolean).length;
  /** Sıradaki eksik adım; hepsi tamamsa -1. */
  const siradaki = steps.indexOf(false);

  /** Sebep değişince o sebebe ait olmayan kart seçimi düşer. */
  function setReason(key: string) {
    setReasonState(key);
    if (cardId && findCard(cardId)?.reasonKey !== key) setCardId(null);
    // Premium'da sebebin özel kartı hazır gelir; istenirse değiştirilir ya da kaldırılır.
    if (premium.isPremium && isPerkEnabled('inviteCards') && findCard(cardId)?.reasonKey !== key) setCardId(cardsForReason(key)[0]?.id ?? null);
  }

  const input = { reason: reason ?? '', title, startsAt: startsAt ?? '', inviteeIds, location, details, notes, inviteCardId: cardId, parola: parolaAcik ? parola : null };
  // İlk denemeden sonra uyarı canlıdır: eksik tamamlanınca kalkar, varsa sıradaki eksiği söyler.
  const hata = error === null || error === 'past' ? error : validateEvent(input, simdi);

  // Yarım kalan form sorulmadan silinmez (üst çubuktaki geri ve Android geri tuşu aynı soruyu sorar).
  const [ilkDavetliler] = useState(inviteeIds);
  const dolu =
    !!(reason || title.trim() || details.trim() || notes.trim() || gorsel || location || parolaAcik || ozelZaman) ||
    gun !== null ||
    saat !== null ||
    inviteeIds.join() !== ilkDavetliler.join();
  const soruluyor = useRef(false);
  const geri = useCallback(async () => {
    // Kaydedilirken çıkılmaz: etkinlik oluşunca kendi sayfası açılır.
    if (saving || soruluyor.current) return;
    if (dolu) {
      soruluyor.current = true;
      const evet = await confirmAction('Form silinsin mi?', 'Şimdi çıkarsan yazdıkların ve seçtiklerin silinir.', 'Formu sil');
      soruluyor.current = false;
      if (!evet) return;
    }
    goBackOrHome(router);
  }, [dolu, saving]);
  // Üst çubuk (AppHeader) ile aynı kalıp: ekran önde değilken dinlenmez.
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        if (!dolu && !saving) return handleHardwareBack(false, router);
        void geri();
        return true;
      });
      return () => sub.remove();
    }, [dolu, saving, geri]),
  );

  async function onSave() {
    if (saving) return;
    if (limitReached) {
      dokunus('uyari');
      setLock({ kind: 'limit', yenilenme, kalan: 0 });
      return;
    }
    const err = validateEvent(input);
    setError(err);
    setSaveError('');
    if (err) {
      dokunus('eksik');
      return;
    }
    setSaving(true);
    try {
      const ev = await createEvent(input, gorsel?.base64 ?? null);
      dokunus('oldu');
      router.replace({ pathname: '/etkinlik/[id]', params: { id: ev.id, yeni: '1', ...(gorsel && !ev.imageUrl ? { gorselHata: '1' } : {}) } });
    } catch (e) {
      setSaveError(errorToMessage(e, 'Kaydedilemedi.'));
      setSaving(false);
      const code = (e as { code?: string }).code;
      dokunus(code === 'monthly_limit_reached' || code === 'premium_required' ? 'uyari' : 'olmadi');
      if (code === 'monthly_limit_reached') setLock({ kind: 'limit', yenilenme, kalan: 0 });
      else if (code === 'premium_required') setLock({ kind: isReasonLocked(reason, false) ? 'reason' : 'card', reason: reason ?? '' });
    }
  }

  const kisaGun = (ms: number, aylar = UZUN_AY) => {
    const d = new Date(ms);
    return `${KISA_GUN[d.getDay()]}, ${d.getDate()} ${aylar[d.getMonth()]}`;
  };
  // Hızlı seçimde ve takvimde seçilen gün ile saat; biri değişince öteki korunur.
  const ozelAn = ozelZaman ? new Date(ozelZaman) : null;
  const seciliGun = ozelAn ? gunBasi(ozelAn.getTime()) : gun;
  const seciliSaat = ozelAn ? (ozelAn.getMinutes() === 0 ? ozelAn.getHours() : null) : saat;
  const gectiMi = (g: number | null, h: number) => g !== null && Date.parse(zamanBirlestir(g, h)) < simdi;
  function gunSec(g: number) {
    const h = seciliSaat !== null && !gectiMi(g, seciliSaat) ? seciliSaat : null;
    setOzelZaman(null);
    setGun(g);
    setSaat(h);
    if (error === 'past') setError(null);
    setSheet(h === null ? 'saat' : null);
  }
  function saatSec(h: number) {
    setOzelZaman(null);
    setGun(seciliGun);
    setSaat(h);
    if (error === 'past') setError(null);
    setSheet(seciliGun === null ? 'gun' : null);
  }
  const saatYazi = ozelZaman ? formatEventDate(ozelZaman).split(' · ')[1] : saat !== null ? `${String(saat).padStart(2, '0')}:00` : null;
  const tarihYazi = seciliGun !== null ? kisaGun(seciliGun, KISA_AY) : null;
  const ekstraDolu = [details.trim() || notes.trim() ? 'not' : '', card ? 'davet kartı' : '', parolaAcik ? 'parola' : ''].filter(Boolean);
  const zamanHata = hata === 'startsAt' || hata === 'past';
  const adimYazi = siradaki < 0 ? 'Hepsi tamam, daveti gönder' : `Adım ${siradaki + 1} / 3 · ${ADIM_ADI[siradaki]}`;
  // Dar ekran ya da çok büyük yazı: yan yana kutular alt alta iner, adlar ikinci satıra geçebilir.
  const { width: ekranEni, fontScale } = useWindowDimensions();
  const dar = ekranEni / (YAZI_CARPANI * Math.min(fontScale, FORM_YAZI_SINIRI)) < 310;
  const yenilenme = quota.resetsAt ? `${formatTrDay(quota.resetsAt)} tarihinde` : "ayın 1'inde";
  const hataYazisi = saveError || (hata === 'reason' ? 'Önce etkinlik türünü seç.' : hata ? EVENT_ERROR_MESSAGES[hata] : '');
  const turler = reason && !TURLER.includes(reason) ? [...TURLER.slice(0, -1), reason] : TURLER;

  const hakCipi = quota.isPremium ? (
    <View accessible accessibilityLabel="Premium, sınırsız etkinlik">
      <Hap etiket="Sınırsız" ton="lavanta" ikon="crown" />
    </View>
  ) : quota.limit !== null && !limitReached ? (
    <Pressable
      testID="aylik-hak"
      onPress={() => setLock({ kind: 'limit', yenilenme, kalan: quota.remaining ?? 0 })}
      hitSlop={{ top: 12, bottom: 12, left: 8, right: 8 }}
      accessibilityRole="button"
      accessibilityLabel={`Bu ay ${quota.remaining} etkinlik hakkın kaldı. Ücretsiz planda ayda ${quota.limit} etkinlik.`}>
      <Hap etiket={`${quota.remaining} hak kaldı`} ton="lavanta" ikon="calendar-days" />
    </Pressable>
  ) : null;

  return (
    <>
    <Screen
      header={<GeriCubugu onGeri={() => void geri()} testID="geri" />}
      footer={
        <View style={styles.alt}>
          {hataYazisi ? (
            <Text style={styles.error} accessibilityLiveRegion="polite" maxFontSizeMultiplier={1.3}>
              {hataYazisi}
            </Text>
          ) : null}
          <GradyanDugme
            testID="etkinlik-gonder"
            etiket={limitReached ? "Premium'a bak" : saving ? 'Kaydediliyor…' : 'Davet gönder'}
            onPress={limitReached ? () => router.push('/premium') : onSave}
            yukleniyor={saving}
            ikon={limitReached ? 'crown' : 'send'}
          />
        </View>
      }>
      {/* Tasarım 48: başlık, üç adımlı çubuk, tür ızgarası, bilgi satırları; "Davet gönder" altta sabit. */}
      <SayfaBasligi baslik="Etkinlik oluştur" tekSatir />
      <View style={styles.adimlar} accessible accessibilityLabel={`Zorunlu adımlar: 3 adımdan ${doneCount} tanesi tamam`}>
        {steps.map((tamam, i) => (
          <AdimCubugu key={ADIM_ADI[i]} dolu={tamam} />
        ))}
      </View>
      <View style={styles.adimSatir}>
        <Text style={styles.adimYazi} numberOfLines={2} maxFontSizeMultiplier={FORM_YAZI_SINIRI}>
          {adimYazi}
        </Text>
        {hakCipi}
      </View>

      {limitReached ? (
        <Kart
          dolgu={Bosluk.b12}
          testID="aylik-hak"
          style={styles.sinirKart}
          onPress={() => setLock({ kind: 'limit', yenilenme, kalan: 0 })}
          etiket={`Bu ayki etkinlik hakkın doldu. Yeni hakkın ${yenilenme} gelir. Ne yapabileceğini gör`}>
          <Satir sol={<IkonKutu ikon="lock" ton="pembe" boyut={40} />} sag={<OkIsareti />}>
            <Text style={styles.alanDeger} maxFontSizeMultiplier={FORM_YAZI_SINIRI}>
              Bu ayki etkinlik hakkın doldu
            </Text>
            <Text style={styles.alanEtiket} maxFontSizeMultiplier={FORM_YAZI_SINIRI}>
              Yeni hakkın {yenilenme} gelir.
            </Text>
          </Satir>
        </Kart>
      ) : null}

      {/* Tasarım 359: isteğe bağlı etkinlik görseli (yüklenemezse etkinlik görselsiz oluşur). */}
      <GorselEkleKarti value={gorsel} onChange={setGorsel} />

      <BolumBasligi baslik="Etkinlik türü" tumu={reason && !TURLER.includes(reason) ? 'Değiştir' : 'Tümü'} onTumu={() => setSheet('reason')} testID="sebep-tumu" />
      <View style={[styles.turler, hata === 'reason' && styles.hataCerceve]}>
        {turler.map((key) => {
          const rr = findReason(key);
          if (!rr) return null;
          const secili = reason === key;
          const kilitli = isReasonLocked(key, premium.isPremium);
          const etiket = TUR_ETIKET[key] ?? rr.label;
          return (
            // Kutu alçak, dokunma alanı hitSlop ile ≥ 48. Seçili tür sade lavanta kenar (gradyan yalnız ana eylemde).
            <Pressable
              key={key}
              testID={`hizli-sebep-${key}`}
              onPress={() => {
                dokunus(kilitli ? 'uyari' : 'hafif');
                if (kilitli) setLock({ kind: 'reason', reason: key });
                else setReason(key);
              }}
              hitSlop={{ top: 3, bottom: 3 }}
              accessibilityRole="button"
              accessibilityState={{ selected: secili }}
              accessibilityLabel={kilitli ? `${rr.label}, Premium'a özel` : secili ? `${rr.label}, seçili` : rr.label}
              style={styles.turHucre}>
              {({ pressed }) => (
                <Kart dolgu={Bosluk.b6} style={[styles.turKart, secili && styles.turSecili, pressed && styles.basili]}>
                  <View style={styles.turIc}>
                    <View style={kilitli ? styles.soluk : undefined}>
                      <EtkinlikIkonu reason={key} boyut={38} />
                    </View>
                    <Text
                      style={styles.turYazi}
                      numberOfLines={dar || !TUR_ETIKET[key] ? 2 : 1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.85}
                      maxFontSizeMultiplier={FORM_YAZI_SINIRI}>
                      {etiket}
                    </Text>
                    {secili ? (
                      <View style={styles.tik}>
                        <Icon name="check" size={Ikon.kucuk * ETKIN_OLCEK} strokeWidth={3.2} color={Brand.koyuYazi} />
                      </View>
                    ) : kilitli ? (
                      <Icon name="lock" size={Ikon.kucuk * ETKIN_OLCEK} color={Brand.textMuted} />
                    ) : null}
                  </View>
                </Kart>
              )}
            </Pressable>
          );
        })}
      </View>

      <View style={styles.satirlar}>
        <Kart dolgu={Bosluk.b6} style={[styles.alan, hata === 'title' && styles.hataCerceve]}>
          <Satir sol={<AaKutu />}>
            <Text style={styles.alanEtiket} maxFontSizeMultiplier={FORM_YAZI_SINIRI}>
              Etkinlik adı
            </Text>
            <TextInput
              testID="etkinlik-baslik"
              value={title}
              onChangeText={setTitle}
              placeholder={r ? `Örn. ${r.label}` : 'Örn. Cumartesi kahvaltısı'}
              placeholderTextColor={Brand.textFaint}
              maxLength={MAX_TITLE}
              accessibilityLabel="Etkinlik adı"
              selectionColor={Brand.nane}
              cursorColor={Brand.nane}
              maxFontSizeMultiplier={FORM_YAZI_SINIRI}
              style={styles.input}
            />
          </Satir>
        </Kart>

        <View style={[styles.ikili, dar && styles.altAlta]}>
          <Kart dolgu={Bosluk.b6} style={[styles.alan, dar ? null : styles.tarihKart, zamanHata && styles.hataCerceve]} onPress={() => setSheet('gun')} testID="tarih-sec" etiket={`Tarih: ${tarihYazi ?? 'seç'}`}>
            <Satir sol={<IkonKutu ikon="calendar-days" ton="seftali" boyut={40} />} sag={<OkIsareti />}>
              <Text style={styles.alanEtiket} maxFontSizeMultiplier={FORM_YAZI_SINIRI}>
                Tarih
              </Text>
              <Text style={[styles.alanDeger, !tarihYazi && styles.bos]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} maxFontSizeMultiplier={FORM_YAZI_SINIRI}>
                {tarihYazi ?? 'Seç'}
              </Text>
            </Satir>
          </Kart>
          <Kart dolgu={Bosluk.b6} style={[styles.alan, dar ? null : styles.yarim, zamanHata && styles.hataCerceve]} onPress={() => setSheet('saat')} testID="saat-sec" etiket={`Saat: ${saatYazi ?? 'seç'}`}>
            <Satir sol={<IkonKutu ikon="clock" ton="nane" boyut={40} />} sag={<OkIsareti />}>
              <Text style={styles.alanEtiket} maxFontSizeMultiplier={FORM_YAZI_SINIRI}>
                Saat
              </Text>
              <Text style={[styles.alanDeger, !saatYazi && styles.bos]} numberOfLines={1} maxFontSizeMultiplier={FORM_YAZI_SINIRI}>
                {saatYazi ?? 'Seç'}
              </Text>
            </Satir>
          </Kart>
        </View>

        <Kart
          dolgu={Bosluk.b6}
          style={styles.alan}
          onPress={() => setSheet('where')}
          testID="konum-sec"
          etiket={`Yer: ${location ? [location.name, location.address].filter(Boolean).join(' · ') : 'Ekle'}`}>
          <Satir sol={<IkonKutu ikon="map-pin" ton="pembe" boyut={40} />} sag={<OkIsareti />}>
            <Text style={styles.alanEtiket} maxFontSizeMultiplier={FORM_YAZI_SINIRI}>
              Yer
            </Text>
            <Text style={[styles.alanDeger, !location && styles.bos]} numberOfLines={2} maxFontSizeMultiplier={FORM_YAZI_SINIRI}>
              {location ? [location.name, location.address].filter(Boolean).join(', ') : 'Ekle'}
            </Text>
          </Satir>
        </Kart>

        <Kart
          dolgu={Bosluk.b6}
          onPress={() => (listeHata ? void refreshFollow() : setSheet('people'))}
          testID="davetli-sec"
          style={[styles.alan, hata === 'invitees' && styles.hataCerceve]}
          etiket={
            listeHata
              ? `${listError} Arkadaşların yüklenemedi. Tekrar dene`
              : picked.length
                ? `${picked.length} kişi seçildi. Değiştir`
                : 'Kimler gelsin? Kişi seç'
          }>
          <Satir
            sol={<IkonKutu ikon="users" ton="mavi" boyut={40} />}
            sag={
              listeHata ? (
                <Pressable testID="davetli-tekrar" onPress={() => void refreshFollow()} hitSlop={12} accessibilityRole="button" accessibilityLabel="Arkadaşlarını tekrar yükle" style={styles.kisiBul}>
                  <Hap etiket="Tekrar dene" ton="seftali" />
                </Pressable>
              ) : (
                <Pressable testID="kisi-bul-ac" onPress={() => router.push('/kisi-bul')} hitSlop={8} accessibilityRole="button" accessibilityLabel="Kişi bul" style={styles.kisiBul}>
                  <Hap etiket="Kişi bul" ton="lavanta" ikon="plus" />
                </Pressable>
              )
            }>
            <Text style={styles.alanEtiket} maxFontSizeMultiplier={FORM_YAZI_SINIRI}>
              Davetliler
            </Text>
            {listeHata ? (
              <Text style={styles.alanDeger} numberOfLines={2} maxFontSizeMultiplier={FORM_YAZI_SINIRI}>
                Yüklenemedi
              </Text>
            ) : listStatus === 'ready' && !followingPeople.length ? (
              <Text style={[styles.alanDeger, styles.bos]} numberOfLines={2} maxFontSizeMultiplier={FORM_YAZI_SINIRI} testID="davet-bos">
                Önce kişi bul, takip et
              </Text>
            ) : (
              <Text style={[styles.alanDeger, !picked.length && styles.bos]} numberOfLines={1} maxFontSizeMultiplier={FORM_YAZI_SINIRI}>
                {picked.length ? `${picked.length} kişi seçildi` : 'Kişi seç'}
              </Text>
            )}
          </Satir>
        </Kart>

        <Kart
          dolgu={Bosluk.b6}
          onPress={() => setSheet('ekstra')}
          testID="istege-bagli"
          style={[styles.alan, hata === 'parola' && styles.hataCerceve]}
          etiket={`Detay, not, davet kartı. İsteğe bağlı${ekstraDolu.length ? `: ${ekstraDolu.join(', ')} eklendi` : ''}`}>
          <Satir sol={<IkonKutu ikon="notebook-pen" ton="lavanta" boyut={40} />} sag={<OkIsareti />}>
            <Text style={styles.alanEtiket} maxFontSizeMultiplier={FORM_YAZI_SINIRI}>
              İsteğe bağlı
            </Text>
            <Text style={[styles.alanDeger, !ekstraDolu.length && styles.bos]} numberOfLines={2} maxFontSizeMultiplier={FORM_YAZI_SINIRI}>
              {ekstraDolu.length ? `${ekstraDolu.join(', ')} eklendi` : 'Detay, not, davet kartı, parola'}
            </Text>
          </Satir>
        </Kart>
      </View>

    </Screen>

      <Sheet visible={sheet === 'gun'} title="Hangi gün?" onClose={close}>
        <View style={styles.saatler}>
          {gunler.map((g, i) => (
            <Cip
              key={g.etiket}
              etiket={i === 2 ? kisaGun(g.gun) : g.etiket}
              a11y={g.etiket}
              secili={seciliGun === g.gun}
              onPress={() => gunSec(g.gun)}
            />
          ))}
        </View>
        <View style={styles.takvimdenSec}>
          <CizgiDugme yukseklik={52} etiket="Takvimden seç" ikon="calendar-days" ikonRengi={Brand.lavanta} testID="takvimden-sec" onPress={() => setSheet('when')} />
        </View>
      </Sheet>

      <Sheet visible={sheet === 'saat'} title="Saat kaçta?" onClose={close}>
        <View style={styles.saatler}>
          {SAATLER.map((h) => (
            <Cip
              key={h}
              etiket={`${String(h).padStart(2, '0')}:00`}
              secili={seciliSaat === h}
              kapali={gectiMi(seciliGun, h)}
              saat
              onPress={() => saatSec(h)}
            />
          ))}
        </View>
        <View style={styles.takvimdenSec}>
          <CizgiDugme yukseklik={52} etiket="Başka gün ya da saat" ikon="calendar-days" ikonRengi={Brand.lavanta} onPress={() => setSheet('when')} />
        </View>
      </Sheet>

      <Sheet visible={sheet === 'ekstra'} title="İsteğe bağlı" tall onClose={close} footer={<SheetButton label="Tamam" onPress={close} />}>
        <ScrollView contentContainerStyle={styles.ekstra} keyboardShouldPersistTaps="handled">
          <TextRow icon="align-left" label="Detay" value={details} onChangeText={setDetails} placeholder="Ne yapacağız, ne getirelim?" multiline maxLength={500} />
          <TextRow icon="notebook-pen" label="Notlar" value={notes} onChangeText={setNotes} placeholder="Kendine ya da davetlilere not" multiline maxLength={500} />
          {cards.length || lockedCards.length ? (
            <View style={styles.menu}>
              {cards.length ? (
                <MenuSatir ikon="ticket" etiket="Davet kartı" deger={card?.name ?? `${cards.length} özel kart`} onPress={() => setSheet('card')} />
              ) : (
                <MenuSatir ikon="ticket" etiket="Davet kartı" deger="Premium" kilitli onPress={() => setLock({ kind: 'card', reason: reason ?? '' })} />
              )}
            </View>
          ) : null}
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
            hata={hata === 'parola' ? EVENT_ERROR_MESSAGES.parola : undefined}
          />
        </ScrollView>
      </Sheet>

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
      <FriendPicker
        visible={sheet === 'people'}
        friends={followingPeople}
        value={inviteeIds}
        onDone={setInviteeIds}
        onClose={close}
        baslik={title.trim() || r?.label}
        reason={reason}
        yukleniyor={listStatus === 'idle' || listStatus === 'loading'}
        onKisiBul={() => {
          close();
          router.push('/kisi-bul');
        }}
      />
      <DateTimePicker
        visible={sheet === 'when'}
        value={startsAt ?? (seciliGun !== null ? zamanBirlestir(seciliGun, 20) : null)}
        onDone={(iso) => {
          setOzelZaman(iso);
          if (error === 'past') setError(null);
        }}
        onClose={close}
      />
      <LocationSheet visible={sheet === 'where'} value={location} onDone={setLocation} onClose={close} />
    </>
  );
}

/** Adım çubuğu parçası: tamamlanan adım düz lavanta, kalan koyu gri. */
function AdimCubugu({ dolu }: { dolu: boolean }) {
  return <View style={[styles.adim, dolu && styles.adimDolu]} />;
}

/** "Aa" ikon kutusu (Etkinlik adı satırı). */
function AaKutu() {
  return (
    <View style={styles.aa}>
      <Text style={styles.aaYazi} allowFontScaling={false}>
        Aa
      </Text>
    </View>
  );
}

/** Seçenek hapı (gün, saat); seçili olan düz lavanta. `saat`: beş sütunlu eşit ızgara. */
function Cip({ etiket, secili, onPress, a11y, kapali, saat }: { etiket: string; secili: boolean; onPress: () => void; a11y?: string; kapali?: boolean; saat?: boolean }) {
  return (
    <Pressable
      onPress={() => {
        dokunus('hafif');
        onPress();
      }}
      disabled={kapali}
      hitSlop={2}
      accessibilityRole="button"
      accessibilityLabel={a11y ?? etiket}
      accessibilityState={{ selected: secili, disabled: !!kapali }}
      style={({ pressed }) => [styles.cip, saat && styles.cipSaat, secili && !kapali && styles.cipSecili, kapali && styles.cipKapali, pressed && styles.basik]}>
      <Text style={[styles.cipYazi, secili && !kapali && { color: Brand.koyuYazi }]} maxFontSizeMultiplier={FORM_YAZI_SINIRI} numberOfLines={1}>
        {etiket}
      </Text>
    </Pressable>
  );
}

function MenuSatir({ ikon, etiket, deger, kilitli, onPress }: { ikon: IconName; etiket: string; deger: string; kilitli?: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${etiket}: ${deger}`} style={({ pressed }) => [styles.menuSatir, pressed && { backgroundColor: Brand.surfaceRaised }]}>
      <IkonKutu ikon={ikon} ton="seftali" boyut={36} />
      <Text style={styles.menuEtiket} maxFontSizeMultiplier={FORM_YAZI_SINIRI} numberOfLines={1}>
        {etiket}
      </Text>
      {kilitli ? <Icon name="lock" size={Ikon.kucuk * ETKIN_OLCEK} color={Brand.textMuted} /> : null}
      <Text style={styles.menuDeger} maxFontSizeMultiplier={FORM_YAZI_SINIRI} numberOfLines={1}>
        {deger}
      </Text>
      <OkIsareti />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  adimlar: { flexDirection: 'row', gap: Bosluk.b8 },
  adim: { flex: 1, height: 6, borderRadius: 3, backgroundColor: Brand.line },
  adimDolu: { backgroundColor: Brand.lavanta },
  adimSatir: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b10, minHeight: 34, marginTop: Bosluk.b8 },
  adimYazi: { flex: 1, fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.kart, color: Brand.textMuted },
  sinirKart: { marginTop: Bosluk.b8, borderColor: Brand.pembe },
  turler: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -Bosluk.b4, rowGap: Bosluk.b8, borderRadius: Kose.k24 },
  turHucre: { width: '50%', paddingHorizontal: Bosluk.b4 },
  turKart: { borderRadius: Kose.k20 },
  // Kenar 1 → 2: kutu bir dp dışarı büyür, içerik yerinden oynamaz.
  turSecili: { borderColor: Brand.lavanta, borderWidth: 2, margin: -1 },
  basili: { backgroundColor: Brand.surfaceRaised },
  soluk: { opacity: 0.55 },
  turIc: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b8 },
  turYazi: { flex: 1, fontFamily: BrandFonts.bold, fontSize: Yazi.kart, color: Brand.text },
  tik: { width: 24, height: 24, borderRadius: Kose.k12, backgroundColor: Brand.nane, alignItems: 'center', justifyContent: 'center' },
  hataCerceve: { borderColor: Brand.pembe, borderWidth: 1.5 },
  satirlar: { gap: Bosluk.b8, marginTop: Bosluk.b14 },
  alan: { paddingHorizontal: Bosluk.b12 },
  ikili: { flexDirection: 'row', gap: Bosluk.b8 },
  altAlta: { flexDirection: 'column' },
  // Tarih yazısı ("Çar, 23 Ara") saatten uzun: kutusu biraz geniş.
  tarihKart: { flex: 1.25, minWidth: 0 },
  yarim: { flex: 1, minWidth: 0 },
  aa: { width: 40, height: 40, borderRadius: Kose.k12, backgroundColor: Brand.lavantaZemin, alignItems: 'center', justifyContent: 'center' },
  aaYazi: { fontFamily: BrandFonts.bold, fontSize: Yazi.kart, color: Brand.lavanta },
  alanEtiket: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, color: Brand.textMuted },
  alanDeger: { fontFamily: BrandFonts.bold, fontSize: Yazi.kart, color: Brand.text },
  bos: { color: Brand.textFaint, fontFamily: BrandFonts.bodyMedium },
  input: { fontFamily: BrandFonts.bold, fontSize: Yazi.kart, color: Brand.text, padding: 0, minHeight: 24 },
  kisiBul: { minHeight: 48, justifyContent: 'center' },
  alt: { gap: Bosluk.b8 },
  error: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.metin, color: Brand.pembe, textAlign: 'center' },
  saatler: { flexDirection: 'row', flexWrap: 'wrap', gap: Bosluk.b8, paddingHorizontal: SAYFA_KENAR },
  takvimdenSec: { paddingHorizontal: SAYFA_KENAR, paddingTop: Bosluk.b12 },
  cip: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', minHeight: 48, paddingHorizontal: Bosluk.b12, borderRadius: Kose.tam, borderWidth: 1, borderColor: Brand.kenarGuclu, backgroundColor: Brand.surface },
  cipSaat: { flexBasis: '17%', paddingHorizontal: 0 },
  cipSecili: { borderColor: Brand.lavanta, backgroundColor: Brand.lavanta },
  cipKapali: { opacity: 0.35 },
  basik: { opacity: 0.8 },
  cipYazi: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.metin, color: Brand.text },
  ekstra: { paddingHorizontal: SAYFA_KENAR, gap: Bosluk.b10, paddingBottom: Bosluk.b12 },
  menu: { borderRadius: Kose.k16, borderWidth: 1, borderColor: Brand.line, backgroundColor: Brand.surface, overflow: 'hidden' },
  menuSatir: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b12, minHeight: 56, paddingHorizontal: Bosluk.b14 },
  menuEtiket: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.kart, color: Brand.text },
  menuDeger: { flex: 1, textAlign: 'right', fontFamily: BrandFonts.body, fontSize: Yazi.metin, color: Brand.textMuted },
});
