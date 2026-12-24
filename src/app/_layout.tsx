import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import type { CardRepository } from '@/domain/card-repository';
import { RepositoryProvider } from '@/providers/repository-provider';
import { openCardRepository } from '@/repositories/open-card-repository';
import { colors } from '@/theme';

export default function RootLayout() {
  const [cards, setCards] = useState<CardRepository | null>(null);
  const [error, setError] = useState<Error | null>(null);

  // 저장된 카드를 다 읽기 전에는 화면을 띄우지 않는다.
  useEffect(() => {
    openCardRepository().then(setCards, (e: Error) => setError(e));
  }, []);

  if (error) return <StorageError error={error} />;
  if (!cards) return <Loading />;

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

function StorageError({ error }: { error: Error }) {
  return (
    <View style={styles.center}>
      <Text style={styles.errorTitle}>저장된 카드를 불러오지 못했어요</Text>
      <Text style={styles.errorBody}>{error.message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: colors.background },
  errorTitle: { fontSize: 17, fontWeight: '700', color: colors.text, marginBottom: 8 },
  errorBody: { fontSize: 13, color: colors.textSecondary, textAlign: 'center' },
});
