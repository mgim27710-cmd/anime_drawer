import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useMemo } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { createHttpAuthClient } from '@/api/http-auth-client';
import { createApiClient } from '@/api/http-client';
import { serverUrl } from '@/api/server-url';
import { AuthProvider, useAuth } from '@/providers/auth-provider';
import { RepositoryProvider } from '@/providers/repository-provider';
import { HttpCardRepository } from '@/repositories/http-card-repository';
import { tokenStore } from '@/storage/token-store';
import { colors } from '@/theme';

// 어떤 구현(서버 주소, 저장소)을 쓸지 정하는 곳은 여기 한 군데다. 화면은 인터페이스만 안다.
const api = createApiClient(serverUrl());
const authClient = createHttpAuthClient(api);

export default function RootLayout() {
  return (
    <AuthProvider client={authClient} store={tokenStore}>
      <StatusBar style="dark" />
      <Navigator />
    </AuthProvider>
  );
}

function Navigator() {
  const { token, expire } = useAuth();
  const cards = useMemo(() => new HttpCardRepository(api, token ?? '', expire), [token, expire]);

  if (token === undefined) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  return (
    <RepositoryProvider cards={cards}>
      <Stack
        screenOptions={{
          headerTintColor: colors.text,
          headerStyle: { backgroundColor: colors.background },
          headerShadowVisible: false,
          contentStyle: { backgroundColor: colors.background },
        }}>
        <Stack.Protected guard={token !== null}>
          <Stack.Screen name="index" options={{ title: '애니 서랍' }} />
          <Stack.Screen name="card/new" options={{ title: '카드 직접 추가', presentation: 'modal' }} />
          <Stack.Screen name="card/[id]" options={{ title: '카드' }} />
        </Stack.Protected>
        <Stack.Protected guard={token === null}>
          <Stack.Screen name="login" options={{ title: '로그인' }} />
        </Stack.Protected>
      </Stack>
    </RepositoryProvider>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background },
});
