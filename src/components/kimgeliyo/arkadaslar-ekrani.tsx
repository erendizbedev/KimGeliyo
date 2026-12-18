import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { ErrorText } from '@/components/auth-ui';
import { AppHeader, Body, Screen } from '@/components/drawer/brand-ui';
import { ArkadasDavetBos } from '@/components/kimgeliyo/arkadas-davet';
import { Icon } from '@/components/kimgeliyo/icon';
import { LoadError } from '@/components/kimgeliyo/load-error';
import { BolumBasligi, ListeKarti, SayfaBasligi } from '@/components/kimgeliyo/sayfa-ui';
import { SegmentTabs } from '@/components/kimgeliyo/segment-tabs';
import { ZilDugmesi } from '@/components/kimgeliyo/zil-dugmesi';
import { confirmAction } from '@/components/takip/onay';
import { FollowButton } from '@/components/takip/takip-ui';
import { KucukButon, UyeSatiri, useFollowPress } from '@/components/takip/uye-ui';
import { Brand, BrandFonts, TOUCH_MIN } from '@/constants/brand';
import { Yazi, YaziSatir } from '@/constants/yazi';
import { useArtimliListe } from '@/hooks/use-artimli-liste';
import { errorToMessage } from '@/lib/errors';
import { useFollow } from '@/lib/follow-context';
import { useKimGeliyo } from '@/lib/kimgeliyo-context';
import { peopleService } from '@/lib/kimgeliyo-backend';
import { isSearchableQuery, normalizeSearchQuery, SEARCH_MIN_LENGTH, type PersonSummary } from '@/lib/people-service';
import { Bosluk, Kose } from '@/constants/olcu';

/** Takip / Takipçi listesi uzun olabilir: sayfa sonuna yaklaştıkça parça parça çizilir (görünüm aynı). */
function ArtimliListeKarti<T>({ items, row, testID }: { items: readonly T[]; row: (item: T) => ReactNode; testID: string }) {
  const gorunen = useArtimliListe(items);
  return <ListeKarti testID={testID}>{gorunen.map(row)}</ListeKarti>;
}

/** Aramada yazmayı bitirmesi beklenen süre (ms). */
const SEARCH_DEBOUNCE_MS = 400;

type FriendsTab = 'takip' | 'takipci';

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
  const { selfId } = useKimGeliyo();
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
      <FollowButton compact status={person(p.id)?.status ?? p.follow_status} onPress={() => pressFollow(p.id, p.full_name)} testID={testID} />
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
  const kimseYok = listStatus === 'ready' && !followingPeople.length && !followers.length;
  const listEmpty = (text: string) => (listLoading ? <Body>Yükleniyor…</Body> : listStatus === 'error' ? null : <Body>{text}</Body>);

  return (
    // Üst çubuk Etkinlikler'deki gibi (logosuz): solda menü, sağda zil; başlık sayfanın içinde büyük yazı.
    <Screen header={<AppHeader back={back} right={<ZilDugmesi />} />} onRefresh={refresh}>
      <SayfaBasligi>Arkadaşlar</SayfaBasligi>

      <View style={styles.searchBox}>
        <Text style={styles.at}>@</Text>
        <TextInput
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
        ) : (
          <View style={styles.clear} importantForAccessibility="no-hide-descendants">
            <Icon name="search" size={20} color={Brand.textMuted} strokeWidth={2.2} />
          </View>
        )}
      </View>
      <Text style={styles.hint}>Kişiler yalnızca kullanıcı adıyla bulunur.</Text>

      {search.kind === 'short' ? <Body>En az {SEARCH_MIN_LENGTH} harf yaz.</Body> : null}
      {search.kind === 'loading' ? <Body>Aranıyor…</Body> : null}
      {search.kind === 'error' ? <ErrorText>{search.message}</ErrorText> : null}
      {search.kind === 'done' && !search.ids.length ? <Body>@{search.query} kullanıcı adıyla kimse bulunamadı.</Body> : null}
      {search.kind === 'done' && search.ids.length ? (
        <View style={styles.results}>
          <ListeKarti testID="arama-sonuclari">
            {search.ids.map((id) => {
              const p = serverPerson(id);
              return p ? <UyeSatiri key={id} person={p} testID={`arama-${id}`} right={followBtn(p, `arama-takip-${id}`)} /> : null;
            })}
          </ListeKarti>
        </View>
      ) : null}

      <ErrorText>{actionError}</ErrorText>
      {listStatus === 'error' ? (
        <LoadError message={listError} onRetry={refresh} testID="arkadaslar-hata" />
      ) : (
        <>
          {requests.length ? (
            <>
              <BolumBasligi right={`${requests.length} bekliyor`}>Takip istekleri</BolumBasligi>
              <ListeKarti testID="takip-istekleri">
                {requests.map((r) => (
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
            </>
          ) : null}

          {kimseYok ? (
            <ArkadasDavetBos />
          ) : (
            <>
              <View style={styles.tabs}>
                <SegmentTabs
                  testID="arkadas-sekmeler"
                  variant="kutu"
                  value={tab}
                  onChange={setTab}
                  options={[
                    { key: 'takip', label: 'Takip', count: followingPeople.length, testID: 'arkadas-sekme-takip' },
                    { key: 'takipci', label: 'Takipçi', count: followers.length, testID: 'arkadas-sekme-takipci' },
                  ]}
                />
              </View>

              {tab === 'takip' ? (
                followingPeople.length ? (
                  <ArtimliListeKarti
                    testID="takip-listesi"
                    items={followingPeople}
                    row={(p) => <UyeSatiri key={p.id} person={serverPerson(p.id) ?? p} right={followBtn(serverPerson(p.id) ?? p, `takip-${p.id}`)} />}
                  />
                ) : (
                  listEmpty('Henüz kimseyi takip etmiyorsun. Yukarıdan kullanıcı adıyla ara.')
                )
              ) : followers.length ? (
                <ArtimliListeKarti
                  testID="takipci-listesi"
                  items={followers}
                  row={(f) => (
                    <UyeSatiri
                      key={f.id}
                      person={serverPerson(f.id) ?? f}
                      right={<KucukButon hap label="Çıkar" onPress={() => remove(f)} testID={`takipci-cikar-${f.id}`} a11y={`${f.full_name} takipçilerinden çıkar`} />}
                    />
                  )}
                />
              ) : (
                listEmpty('Henüz takipçin yok.')
              )}
            </>
          )}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  // Doktor seçti, 15 Ara 2026: tasarim/arkadaslar/25-arkadaslar-liste.png
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Bosluk.b6,
    minHeight: 52,
    marginTop: Bosluk.b14,
    paddingLeft: Bosluk.b16,
    paddingRight: Bosluk.b6,
    borderRadius: Kose.k16,
    borderWidth: 1.5,
    borderColor: Brand.line,
    backgroundColor: Brand.surface,
  },
  at: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.vurgu, color: Brand.yellow },
  input: { flex: 1, minHeight: TOUCH_MIN - 2, fontFamily: BrandFonts.body, fontSize: Yazi.vurgu, color: Brand.text },
  clear: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  clearText: { fontSize: Yazi.vurgu, color: Brand.textMuted },
  hint: { fontFamily: BrandFonts.body, fontSize: Yazi.kucuk, lineHeight: YaziSatir.kucuk, color: Brand.textMuted, marginTop: Bosluk.b8, marginLeft: Bosluk.b2 },
  results: { marginTop: Bosluk.b12 },
  tabs: { marginTop: Bosluk.b8, marginBottom: Bosluk.b8 },
  self: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.govde, color: Brand.textMuted, paddingHorizontal: Bosluk.b8 },
});
