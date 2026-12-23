import { useMigrations } from 'drizzle-orm/expo-sqlite/migrator';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import migrations from '../../drizzle/migrations';
import { getDb, initDb } from '@/db/client';
import { RepositoryProvider } from '@/providers/repository-provider';
import { SqliteCardRepository } from '@/repositories/sqlite-card-repository';
import { colors } from '@/theme';

export default function RootLayout() {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    initDb().then(
      () => setReady(true),
      (e: Error) => setError(e),
    );
  }, []);

  if (error) return <DbError error={error} />;
  if (!ready) return <Loading />;
  return <MigratedApp />;
}

function MigratedApp() {
  // 앱을 켤 때마다 아직 적용 안 된 마이그레이션만 적용한다. 끝나기 전에는 화면에서 DB를 건드리지 않게 막는다.
  const { success, error } = useMigrations(getDb(), migrations);
  // 저장소 구현을 고르는 곳은 여기 한 군데다. 서버 저장소로 바꿀 때도 이 줄만 바뀐다.
  const cards = useMemo(() => new SqliteCardRepository(getDb()), []);
  if (error) return <DbError error={error} />;
  if (!success) return <Loading />;

  return (
    <RepositoryProvider cards={cards}>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerTintColor: colors.text,
          headerStyle: { backgroundColor: colors.background },
          headerShadowVisible: false,
          contentStyle: { backgroundColor: colors.background },
        }}>
        <Stack.Screen name="index" options={{ title: '애니 서랍' }} />
        <Stack.Screen name="card/new" options={{ title: '카드 직접 추가', presentation: 'modal' }} />
        <Stack.Screen name="card/[id]" options={{ title: '카드' }} />
      </Stack>
    </RepositoryProvider>
  );
}

function Loading() {
  return (
    <View style={styles.center}>
      <ActivityIndicator color={colors.accent} />
    </View>
  );
}

function DbError({ error }: { error: Error }) {
  return (
    <View style={styles.center}>
      <Text style={styles.errorTitle}>데이터베이스를 준비하지 못했어요</Text>
      <Text style={styles.errorBody}>{error.message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: colors.background },
  errorTitle: { fontSize: 17, fontWeight: '700', color: colors.text, marginBottom: 8 },
  errorBody: { fontSize: 13, color: colors.textSecondary, textAlign: 'center' },
});
