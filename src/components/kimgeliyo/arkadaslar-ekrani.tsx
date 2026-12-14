import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { ErrorText } from '@/components/auth-ui';
import { AppHeader, Body, H1, Screen } from '@/components/drawer/brand-ui';
import { ZilDugmesi } from '@/components/kimgeliyo/zil-dugmesi';
import { LoadError } from '@/components/kimgeliyo/load-error';
import { SegmentTabs, withCount } from '@/components/kimgeliyo/segment-tabs';
import { confirmAction } from '@/components/takip/onay';
import { FollowButton } from '@/components/takip/takip-ui';
import { KucukButon, UyeSatiri, useFollowPress } from '@/components/takip/uye-ui';
import { Brand, BrandFonts, TOUCH_MIN } from '@/constants/brand';
import { Yazi } from '@/constants/yazi';
import { errorToMessage } from '@/lib/errors';
import { useFollow } from '@/lib/follow-context';
import { useKimGeliyo } from '@/lib/kimgeliyo-context';
import { peopleService } from '@/lib/kimgeliyo-backend';
import { isSearchableQuery, normalizeSearchQuery, SEARCH_MIN_LENGTH, type PersonSummary } from '@/lib/people-service';

/** Aramada yazmayı bitirmesi beklenen süre (ms). */
const SEARCH_DEBOUNCE_MS = 400;

type FriendsTab = 'istekler' | 'takip' | 'takipci';

type SearchState =
  | { kind: 'idle' }
  | { kind: 'short' }
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'done'; query: string; ids: string[] };

/**
 * Arkadaşlar: kullanıcı adıyla arama, gelen takip istekleri, takip ettiklerin ve takipçilerin.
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
  // Yerleşim 3: İstekler / Takip / Takipçi sekmeli, biri görünür. Seçilmemişse bekleyen istek varsa İstekler açılır.
  const [picked, setPicked] = useState<FriendsTab | null>(null);
  const tab: FriendsTab = picked ?? (requests.length || !followingPeople.length ? 'istekler' : 'takip');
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
  const listEmpty = (text: string) => (listLoading ? <Body>Yükleniyor…</Body> : listStatus === 'error' ? null : <Body>{text}</Body>);

  return (
    <Screen header={<AppHeader title="KimGeliyo" accent="?" back={back} right={<ZilDugmesi />} />}>
      <H1 accent="ve takip">Arkadaşların</H1>

      <View style={styles.searchBox}>
        <Text style={styles.at}>@</Text>
        <TextInput
          testID="kisi-ara"
          value={query}
          onChangeText={setQuery}
          placeholder="Kullanıcı adıyla ara (@kullaniciadi)"
          placeholderTextColor={Brand.textMuted}
          accessibilityLabel="Kullanıcı adıyla ara"
          accessibilityHint="Kişiler yalnızca kullanıcı adıyla bulunur."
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
      <Text style={styles.hint}>Kişileri yalnızca kullanıcı adıyla bulabilirsin. Takip et dediğinde ona istek gider; kabul ederse takip başlar.</Text>

      {search.kind === 'short' ? <Body>En az {SEARCH_MIN_LENGTH} harf yaz.</Body> : null}
      {search.kind === 'loading' ? <Body>Aranıyor…</Body> : null}
      {search.kind === 'error' ? <ErrorText>{search.message}</ErrorText> : null}
      {search.kind === 'done' && !search.ids.length ? <Body>@{search.query} kullanıcı adıyla kimse bulunamadı.</Body> : null}
      {search.kind === 'done'
        ? search.ids.map((id) => {
            const p = serverPerson(id);
            return p ? <UyeSatiri key={id} person={p} testID={`arama-${id}`} right={followBtn(p, `arama-takip-${id}`)} /> : null;
          })
        : null}

      <ErrorText>{actionError}</ErrorText>
      {listStatus === 'error' ? (
        <LoadError message={listError} onRetry={refresh} testID="arkadaslar-hata" />
      ) : (
        <>
      <SegmentTabs
        testID="arkadas-sekmeler"
        value={tab}
        onChange={setPicked}
        options={[
          { key: 'istekler', label: withCount('İstekler', requests.length), testID: 'arkadas-sekme-istekler' },
          { key: 'takip', label: withCount('Takip', followingPeople.length), testID: 'arkadas-sekme-takip' },
          { key: 'takipci', label: withCount('Takipçi', followers.length), testID: 'arkadas-sekme-takipci' },
        ]}
      />
      {tab === 'istekler' && !requests.length ? listEmpty('Bekleyen istek yok.') : null}
      {tab !== 'istekler' ? null : requests.map((r) => (
        <UyeSatiri
          key={r.id}
          person={r}
          testID={`istek-${r.id}`}
          right={
            <>
              <KucukButon primary label="Kabul et" onPress={() => answer(r, true)} testID={`istek-kabul-${r.id}`} a11y={`${r.full_name}: kabul et`} />
              <KucukButon label="Reddet" onPress={() => answer(r, false)} testID={`istek-reddet-${r.id}`} a11y={`${r.full_name}: reddet`} />
            </>
          }
        />
      ))}

      {tab === 'takip' && !followingPeople.length ? listEmpty('Henüz kimseyi takip etmiyorsun. Yukarıdan kullanıcı adıyla ara.') : null}
      {tab !== 'takip' ? null : followingPeople.map((p) => (
        <UyeSatiri key={p.id} person={serverPerson(p.id) ?? p} right={followBtn(serverPerson(p.id) ?? p, `takip-${p.id}`)} />
      ))}

      {tab === 'takipci' && !followers.length ? listEmpty('Henüz takipçin yok.') : null}
      {tab !== 'takipci' ? null : followers.map((f) => (
        <UyeSatiri
          key={f.id}
          person={serverPerson(f.id) ?? f}
          right={<KucukButon label="Çıkar" onPress={() => remove(f)} testID={`takipci-cikar-${f.id}`} a11y={`${f.full_name} takipçilerinden çıkar`} />}
        />
      ))}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: TOUCH_MIN + 4,
    marginTop: 12,
    paddingLeft: 14,
    paddingRight: 6,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: Brand.yellow,
    backgroundColor: Brand.surface,
  },
  at: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kart, color: Brand.yellow },
  input: { flex: 1, minHeight: TOUCH_MIN, fontFamily: BrandFonts.body, fontSize: Yazi.kart, color: Brand.text },
  clear: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  clearText: { fontSize: Yazi.kart, color: Brand.textMuted },
  hint: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, lineHeight: 19, color: Brand.textMuted, marginTop: 8, marginBottom: 6 },
  self: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.metin, color: Brand.textMuted, paddingHorizontal: 8 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 72,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: Brand.line,
  },
  name: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.kart, color: Brand.text },
  sub: {
    fontFamily: BrandFonts.body,
    fontSize: Yazi.metin,
    color: Brand.textMuted,
    marginTop: 2,
  },
  score: {
    minWidth: 56,
    alignItems: 'center',
    backgroundColor: Brand.yellowSoft,
    borderRadius: 12,
    paddingVertical: 6,
    paddingHorizontal: 8,
  },
  scoreN: { fontFamily: BrandFonts.headingBold, fontSize: Yazi.bolum, color: Brand.yellow },
  scoreL: { fontFamily: BrandFonts.body, fontSize: Yazi.kucuk, color: Brand.textMuted },
});
