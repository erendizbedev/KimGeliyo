import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { ErrorText } from '@/components/auth-ui';
import { AppHeader, Body, Screen } from '@/components/drawer/brand-ui';
import { ArkadasDavetBos, ArkadasDavetDugmesi } from '@/components/kimgeliyo/arkadas-davet';
import { Icon } from '@/components/kimgeliyo/icon';
import { LoadError } from '@/components/kimgeliyo/load-error';
import { ListeKarti, SayfaBasligi, Sayfalayici, SiteYazisi } from '@/components/kimgeliyo/sayfa-ui';
import { openPerson } from '@/components/kimgeliyo/person';
import { SegmentTabs } from '@/components/kimgeliyo/segment-tabs';
import { confirmAction } from '@/components/takip/onay';
import { Dugme } from '@/components/ui/dugme';
import { FollowButton } from '@/components/takip/takip-ui';
import { KucukButon, UyeAvatar, UyeSatiri, useFollowPress } from '@/components/takip/uye-ui';
import { Brand, BrandFonts, TOUCH_MIN } from '@/constants/brand';
import { Yazi } from '@/constants/yazi';
import { errorToMessage } from '@/lib/errors';
import { useNow } from '@/hooks/use-now';
import { useFollow } from '@/lib/follow-context';
import { useKimGeliyo } from '@/lib/kimgeliyo-context';
import { goBackOrHome } from '@/lib/navigation';
import { peopleService } from '@/lib/kimgeliyo-backend';
import { isSearchableQuery, normalizeSearchQuery, SEARCH_MIN_LENGTH, type PersonSummary } from '@/lib/people-service';
import { Bosluk, Kose } from '@/constants/olcu';

/** Aramada yazmayı bitirmesi beklenen süre (ms). */
const SEARCH_DEBOUNCE_MS = 400;

type FriendsTab = 'takip' | 'takipci' | 'istek';

/** Bir sayfadaki kişi satırı: ekran kaydırılmaz, fazlası sayfalanır. */
const SAYFA_SATIR = 4;

type SearchState =
  | { kind: 'idle' }
  | { kind: 'short' }
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'done'; query: string; ids: string[] };

/**
 * Arkadaşlar (tasarım 25, Etkinlikler ile aynı dil): kullanıcı adıyla arama, "Takip istekleri" kartı,
 * Takip / Takipçi sekmeleri; kişiler tek yuvarlak kartta çizgiyle ayrılmış satırlar.
 * Kişi yalnızca kullanıcı adıyla bulunur. Takip bir istektir; karşı taraf kabul edince başlar.
 * Uygulamada kişisel mesaj yoktur.
 * `back`: sekme dışından (ör. yeni etkinlik formu) açıldığında geri oku gösterir.
 */
export function FriendsScreen({ back = false }: { back?: boolean }) {
  const { selfId, events } = useKimGeliyo();
  const {
    person,
    serverPerson,
    rememberPeople,
    requests,
    followingPeople,
    followers,
    listStatus,
    listError,
    refresh,
    acceptRequest,
    rejectRequest,
    removeFollower,
  } = useFollow();
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState<SearchState>({ kind: 'idle' });
  const [actionError, setActionError] = useState('');
  // Gelen istekler her zaman üstteki kartta; altta Takip / Takipçi sekmelerinden biri görünür.
  const [tab, setTab] = useState<FriendsTab>('takip');
  const [sayfa, setSayfa] = useState(0);
  const aramaRef = useRef<ComponentRef<typeof TextInput>>(null);
  const seq = useRef(0);
  const pressFollow = useFollowPress(setActionError);

  // Ekran her açıldığında listeler ve gelen istekler tazelenir.
  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );

  // Yazmayı bırakınca (400 ms) yalnızca kullanıcı adıyla arar; 2 harften kısaysa sormaz.
  useEffect(() => {
    const id = ++seq.current;
    const q = normalizeSearchQuery(query);
    const timer = setTimeout(
      async () => {
        if (!q) return setSearch({ kind: 'idle' });
        if (!isSearchableQuery(q)) return setSearch({ kind: 'short' });
        setSearch({ kind: 'loading' });
        try {
          const users = await peopleService.search(q);
          if (id !== seq.current) return;
          rememberPeople(users);
          setSearch({ kind: 'done', query: q, ids: users.map((u) => u.id) });
        } catch (e) {
          if (id === seq.current) setSearch({ kind: 'error', message: errorToMessage(e, 'Arama yapılamadı. Tekrar dene.') });
        }
      },
      q ? SEARCH_DEBOUNCE_MS : 0,
    );
    return () => clearTimeout(timer);
  }, [query, rememberPeople]);

  const followBtn = (p: PersonSummary, testID: string) =>
    p.id === selfId ? (
      <Text style={styles.self}>Sen</Text>
    ) : (
      <FollowButton compact cizgili={back} status={person(p.id)?.status ?? p.follow_status} onPress={() => pressFollow(p.id, p.full_name)} testID={testID} />
    );

  async function answer(r: PersonSummary, accept: boolean) {
    setActionError('');
    try {
      if (accept) await acceptRequest(r.id);
      else await rejectRequest(r.id);
    } catch (e) {
      setActionError(errorToMessage(e, 'İstek yanıtlanamadı. Tekrar dene.'));
    }
  }

  async function remove(f: PersonSummary) {
    if (!(await confirmAction('Takipçiyi çıkar?', `${f.full_name} artık seni takip etmeyecek.`, 'Çıkar'))) return;
    setActionError('');
    try {
      await removeFollower(f.id);
    } catch (e) {
      setActionError(errorToMessage(e, 'Takipçi çıkarılamadı. Tekrar dene.'));
    }
  }

  const listLoading = listStatus === 'loading' || listStatus === 'idle';
  // Hiç takip ve takipçi yoksa (liste yüklendiyse) sekmeler yerine davet ekranı (tasarım 33).
  const kimseYok = listStatus === 'ready' && !followingPeople.length && !followers.length && !requests.length;
  const listEmpty = (text: string) => (listLoading ? <Body>Yükleniyor…</Body> : listStatus === 'error' ? null : <Body>{text}</Body>);

  // Kişi başına birlikte olunan (başlamış) buluşma sayısı; alt başlıktaki "bu ay" özeti de buradan.
  const now = useNow(60_000);
  const basladi = events.filter((e) => Date.parse(e.startsAt) <= now);
  const katildi = (e: (typeof events)[number], id: string) => e.owner.id === id || e.invitees.some((i) => i.id === id && i.rsvp === 'going');
  const bulusma = (id: string) => basladi.filter((e) => katildi(e, id)).length;
  const ayBasi = new Date(new Date(now).getFullYear(), new Date(now).getMonth(), 1).getTime();
  const buAy = basladi.filter((e) => Date.parse(e.startsAt) >= ayBasi && (!selfId || katildi(e, selfId)));
  const buAyKisi = new Set(buAy.flatMap((e) => [e.owner.id, ...e.invitees.filter((i) => i.rsvp === 'going').map((i) => i.id)]).filter((id) => id !== selfId)).size;
  const ozet = buAy.length ? `Bu ay ${buAyKisi} kişiyle ${buAy.length} kez buluştun.` : 'Kişiler yalnızca kullanıcı adıyla bulunur.';

  const liste = tab === 'takip' ? [...followingPeople].sort((x, y) => bulusma(y.id) - bulusma(x.id)) : tab === 'takipci' ? followers : requests;
  const sayfaSayisi = Math.max(1, Math.ceil(liste.length / SAYFA_SATIR));
  const sf = Math.min(sayfa, sayfaSayisi - 1);
  const gorunen = liste.slice(sf * SAYFA_SATIR, sf * SAYFA_SATIR + SAYFA_SATIR);
  const enCok = tab === 'takip' ? liste[0]?.id : undefined;
  const araniyor = !!query;

  const ekle = (
    <Pressable
      testID="arkadas-ekle"
      onPress={() => aramaRef.current?.focus()}
      hitSlop={4}
      accessibilityRole="button"
      accessibilityLabel="Kişi ekle"
      style={({ pressed }) => [styles.iconBtn, pressed && { backgroundColor: Brand.surfaceRaised }]}>
      <Icon name="user-plus" size={24} color={Brand.text} />
    </Pressable>
  );

  return (
    // Yeni-1 tasarımı 8: yerel ölçek, kaydırma yok (liste sayfalanır); sağ üstte kişi ekle (aramaya odaklanır).
    <Screen
      sigdir
      header={<AppHeader back={back} right={back ? undefined : ekle} />}
      footer={
        <View style={{ gap: Bosluk.b4 }}>
          {back ? (
            // Yeni-1 tasarım 12: formdan açılan Kişi bul; geri dönünce formun durumu korunur.
            <Dugme etiket="Etkinliğe dön" testID="kisi-bul-don" ikon={<Icon name="arrow-right" size={20} strokeWidth={2.4} color={Brand.black} />} onPress={() => goBackOrHome(router)} />
          ) : kimseYok || araniyor ? null : (
            <ArkadasDavetDugmesi />
          )}
          <SiteYazisi />
        </View>
      }>
      {back ? <SayfaBasligi alt="Kullanıcı adıyla bul, takip et.">Kişi bul</SayfaBasligi> : <SayfaBasligi alt={ozet}>Arkadaşlar</SayfaBasligi>}

      <View style={[styles.searchBox, back && query ? { borderColor: Brand.yellow } : null]}>
        <Icon name="search" size={20} color={Brand.textMuted} strokeWidth={2.2} />
        <TextInput
          ref={aramaRef}
          testID="kisi-ara"
          value={query}
          onChangeText={setQuery}
          placeholder="Kullanıcı adıyla ara"
          placeholderTextColor={Brand.textMuted}
          accessibilityLabel="Kullanıcı adıyla ara"
          accessibilityHint="Kişiler yalnızca kullanıcı adıyla bulunur. Takip et dediğinde ona istek gider."
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="off"
          spellCheck={false}
          returnKeyType="search"
          maxLength={24}
          style={styles.input}
        />
        {query ? (
          <Pressable onPress={() => setQuery('')} hitSlop={6} accessibilityRole="button" accessibilityLabel="Aramayı temizle" style={styles.clear}>
            <Text style={styles.clearText}>✕</Text>
          </Pressable>
        ) : null}
      </View>
      {back || buAy.length || araniyor ? <Text style={styles.hint}>Kişiler yalnızca kullanıcı adıyla bulunur.</Text> : null}

      {search.kind === 'short' ? <Body>En az {SEARCH_MIN_LENGTH} harf yaz.</Body> : null}
      {search.kind === 'loading' ? <Body>Aranıyor…</Body> : null}
      {search.kind === 'error' ? <ErrorText>{search.message}</ErrorText> : null}
      {search.kind === 'done' && !search.ids.length ? <Body>@{search.query} kullanıcı adıyla kimse bulunamadı.</Body> : null}
      {search.kind === 'done' && search.ids.length ? (
        <View style={styles.results}>
          <ListeKarti testID="arama-sonuclari">
            {search.ids.slice(0, back ? 4 : 5).map((id) => {
              const p = serverPerson(id);
              return p ? <UyeSatiri key={id} person={p} testID={`arama-${id}`} right={followBtn(p, `arama-takip-${id}`)} /> : null;
            })}
          </ListeKarti>
        </View>
      ) : null}

      <ErrorText>{actionError}</ErrorText>
      {back && !araniyor ? (
        <View style={styles.bos}>
          <Icon name="search" size={56} color={Brand.textFaint} />
          <Text style={styles.bosYazi}>Kullanıcı adını yaz, kişiyi bul.</Text>
        </View>
      ) : araniyor ? null : listStatus === 'error' ? (
        <LoadError message={listError} onRetry={refresh} testID="arkadaslar-hata" />
      ) : kimseYok ? (
        <ArkadasDavetBos />
      ) : (
        <>
          <SegmentTabs
            testID="arkadas-sekmeler"
            variant="yeni"
            value={tab}
            onChange={(k) => {
              setTab(k);
              setSayfa(0);
            }}
            options={[
              { key: 'takip', label: 'Takip', count: followingPeople.length, testID: 'arkadas-sekme-takip' },
              { key: 'takipci', label: 'Takipçi', count: followers.length, testID: 'arkadas-sekme-takipci' },
              { key: 'istek', label: 'İstek', count: requests.length, nokta: requests.length > 0, testID: 'arkadas-sekme-istek' },
            ]}
          />
          <View style={styles.results}>
            {!gorunen.length ? (
              listEmpty(
                tab === 'takip'
                  ? 'Henüz kimseyi takip etmiyorsun. Yukarıdan kullanıcı adıyla ara.'
                  : tab === 'takipci'
                    ? 'Henüz takipçin yok.'
                    : 'Bekleyen takip isteği yok.',
              )
            ) : tab === 'istek' ? (
              <ListeKarti testID="takip-istekleri">
                {gorunen.map((r) => (
                  <UyeSatiri
                    key={r.id}
                    person={r}
                    testID={`istek-${r.id}`}
                    right={
                      <>
                        <KucukButon hap primary label="Kabul et" onPress={() => answer(r, true)} testID={`istek-kabul-${r.id}`} a11y={`${r.full_name}: kabul et`} />
                        <KucukButon hap label="Reddet" onPress={() => answer(r, false)} testID={`istek-reddet-${r.id}`} a11y={`${r.full_name}: reddet`} />
                      </>
                    }
                  />
                ))}
              </ListeKarti>
            ) : (
              <ListeKarti testID={tab === 'takip' ? 'takip-listesi' : 'takipci-listesi'}>
                {gorunen.map((p) => (
                  <KisiSatiri
                    key={p.id}
                    person={serverPerson(p.id) ?? p}
                    sayi={bulusma(p.id)}
                    vurgu={p.id === enCok}
                    right={
                      tab === 'takipci' ? (
                        <KucukButon hap label="Çıkar" onPress={() => remove(p)} testID={`takipci-cikar-${p.id}`} a11y={`${p.full_name} takipçilerinden çıkar`} />
                      ) : undefined
                    }
                    testID={tab === 'takip' ? `takip-${p.id}` : undefined}
                  />
                ))}
              </ListeKarti>
            )}
            <Sayfalayici sayfa={sf} toplam={sayfaSayisi} onChange={setSayfa} testID="arkadas-sayfa" />
          </View>
        </>
      )}
    </Screen>
  );
}

/** Kişi satırı (yeni-1 tasarımı 8): halkalı baş harf, ad, @kullanıcı adı; sağda birlikte buluşma sayısı ve ok. */
function KisiSatiri({ person, sayi, vurgu, right, testID }: { person: PersonSummary; sayi: number; vurgu?: boolean; right?: ReactNode; testID?: string }) {
  return (
    <View style={styles.kisi} testID={testID}>
      <Pressable
        onPress={() => openPerson(person.id)}
        accessibilityRole="button"
        accessibilityLabel={`${person.full_name}, ${sayi} buluşma. Profili aç`}
        style={({ pressed }) => [styles.kisiAna, pressed && { opacity: 0.7 }]}>
        <View style={[styles.halka, vurgu && styles.halkaSari]}>
          <UyeAvatar person={person} size={40} />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={styles.ad} numberOfLines={1}>
            {person.full_name.split(' ')[0]}
          </Text>
          <Text style={styles.kullanici} numberOfLines={1}>
            @{person.username}
          </Text>
        </View>
        <View style={styles.sayiKutu}>
          <Text style={styles.sayi}>{sayi}</Text>
          <Text style={styles.kullanici}>buluşma</Text>
        </View>
        {right ? null : <Icon name="chevron-right" size={18} color={Brand.textMuted} />}
      </Pressable>
      {right}
    </View>
  );
}

const styles = StyleSheet.create({
  // Doktor seçti, 15 Ara 2026: tasarim/arkadaslar/25-arkadaslar-liste.png
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Bosluk.b10,
    minHeight: 52,
    marginTop: Bosluk.b16,
    paddingLeft: Bosluk.b16,
    paddingRight: Bosluk.b6,
    borderRadius: Kose.k16,
    borderWidth: 1.5,
    borderColor: Brand.line,
    backgroundColor: Brand.black,
  },
  input: { flex: 1, minWidth: 0, minHeight: TOUCH_MIN - 2, fontFamily: BrandFonts.body, fontSize: Yazi.kart, color: Brand.text, ...(Platform.OS === 'web' ? { outlineStyle: 'none' } : null) } as object,
  iconBtn: { width: TOUCH_MIN, height: TOUCH_MIN, borderRadius: Kose.k12, alignItems: 'center', justifyContent: 'center' },
  kisi: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b8, paddingRight: Bosluk.b12 },
  kisiAna: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: Bosluk.b12, paddingLeft: Bosluk.b14, paddingVertical: Bosluk.b10, minHeight: 64 },
  halka: { padding: Bosluk.b2, borderRadius: Kose.k24, borderWidth: 1.5, borderColor: Brand.line },
  halkaSari: { borderColor: Brand.yellow },
  ad: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kart, color: Brand.text },
  kullanici: { fontFamily: BrandFonts.body, fontSize: Yazi.kucuk, color: Brand.textMuted },
  sayiKutu: { alignItems: 'flex-end' },
  sayi: { fontFamily: BrandFonts.display, fontSize: Yazi.bolum, lineHeight: 24, color: Brand.text },
  clear: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  clearText: { fontSize: Yazi.kart, color: Brand.textMuted },
  hint: { fontFamily: BrandFonts.body, fontSize: Yazi.kucuk, lineHeight: 15, color: Brand.textMuted, marginTop: Bosluk.b8, marginLeft: Bosluk.b2 },
  results: { marginTop: Bosluk.b12 },
  bos: { alignItems: 'center', gap: Bosluk.b12, marginTop: Bosluk.b48 },
  bosYazi: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kart, color: Brand.text, textAlign: 'center' },
  self: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.metin, color: Brand.textMuted, paddingHorizontal: Bosluk.b8 },
});
