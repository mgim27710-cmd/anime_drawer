import { router, Stack, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/form';
import { Poster } from '@/components/poster';
import type { AnimeCard } from '@/domain/card';
import { displayTitle, posterUri } from '@/lib/card-fields';
import { confirm } from '@/lib/confirm';
import { errorMessage } from '@/lib/error-message';
import { useAuth } from '@/providers/auth-provider';
import { useCardReader } from '@/providers/repository-provider';
import { colors, spacing } from '@/theme';

const COLUMNS = 3;

export default function CardListScreen() {
  const [cards, setCards] = useState<AnimeCard[] | null>(null);
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const cardReader = useCardReader();

  const { logOut } = useAuth();
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    cardReader.list().then(
      (list) => {
        setCards(list);
        setError(null);
      },
      (e) => setError(errorMessage(e, '카드를 불러오지 못했어요.')),
    );
  }, [cardReader]);

  // 처음 뜰 때와, 추가·편집 화면에서 돌아올 때마다 다시 읽는다. 카드 수백 장 수준에선 전체 조회로 충분하다.
  // 로그아웃 뒤 다시 로그인하면 포커스 신호가 오지 않아서(웹에서 확인) useEffect 도 함께 둔다.
  useEffect(load, [load]);
  useFocusEffect(load);

  const confirmLogOut = async () => {
    if (await confirm('로그아웃', '이 기기에서 로그아웃할까요?', '로그아웃')) await logOut();
  };

  const itemWidth = (Math.min(width, 720) - spacing.lg * 2 - spacing.md * (COLUMNS - 1)) / COLUMNS;

  return (
    <View style={styles.container}>
      <Stack.Screen
        options={{
          headerRight: () => (
            <Pressable onPress={confirmLogOut} accessibilityLabel="로그아웃" hitSlop={12}>
              <Text style={styles.logout}>로그아웃</Text>
            </Pressable>
          ),
        }}
      />
      {error && (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
          <Button title="다시 시도" variant="secondary" onPress={load} />
        </View>
      )}
      <FlatList
        data={cards ?? []}
        keyExtractor={(c) => String(c.id)}
        numColumns={COLUMNS}
        contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + 96 }]}
        columnWrapperStyle={{ gap: spacing.md }}
        ListEmptyComponent={
          cards && !error ? (
            <View style={styles.empty}>
              <Text style={styles.emptyTitle}>서랍이 비어 있어요</Text>
              <Text style={styles.emptyBody}>아래 + 버튼으로 첫 카드를 만들어 보세요.</Text>
            </View>
          ) : undefined
        }
        renderItem={({ item }) => {
          const title = displayTitle(item);
          return (
            <Pressable
              style={{ width: itemWidth }}
              onPress={() => router.push({ pathname: '/card/[id]', params: { id: String(item.id) } })}>
              <Poster uri={posterUri(item)} title={title} />
              <Text style={styles.title} numberOfLines={1}>
                {title}
              </Text>
              {item.rating != null && <Text style={styles.rating}>★ {item.rating.toFixed(1)}</Text>}
            </Pressable>
          );
        }}
      />
      <Pressable
        style={[styles.fab, { bottom: insets.bottom + spacing.xl }]}
        accessibilityLabel="카드 추가"
        onPress={() => router.push('/card/new')}>
        <Text style={styles.fabText}>＋</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  list: { padding: spacing.lg, gap: spacing.lg, width: '100%', maxWidth: 720, alignSelf: 'center' },
  title: { marginTop: spacing.xs, fontSize: 13, fontWeight: '600', color: colors.text },
  rating: { fontSize: 12, color: colors.textSecondary },
  logout: { fontSize: 14, fontWeight: '600', color: colors.accent, paddingHorizontal: spacing.sm },
  errorBox: { padding: spacing.lg, gap: spacing.sm },
  errorText: { fontSize: 13, color: colors.danger, textAlign: 'center' },
  empty: { alignItems: 'center', paddingTop: 120, gap: spacing.sm },
  emptyTitle: { fontSize: 17, fontWeight: '700', color: colors.text },
  emptyBody: { fontSize: 14, color: colors.textSecondary },
  fab: {
    position: 'absolute',
    right: spacing.xl,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
    boxShadow: '0 2px 8px rgba(0,0,0,0.2)',
  },
  fabText: { color: colors.accentText, fontSize: 28, lineHeight: 30, fontWeight: '500' },
});
