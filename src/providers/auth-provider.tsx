import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import type { AuthClient, TokenStore } from '@/domain/auth';

type AuthState = {
  /** undefined: 저장된 토큰을 읽는 중, null: 로그아웃 상태. */
  token: string | null | undefined;
  signUp(email: string, password: string): Promise<void>;
  logIn(email: string, password: string): Promise<void>;
  logOut(): Promise<void>;
  /** 서버가 토큰을 거절했을 때 로그인 화면으로 돌려보낸다. */
  expire(): void;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ client, store, children }: { client: AuthClient; store: TokenStore; children: ReactNode }) {
  const [token, setToken] = useState<string | null | undefined>(undefined);

  useEffect(() => {
    store.get().then(setToken, () => setToken(null));
  }, [store]);

  const start = useCallback(
    async (next: string) => {
      await store.set(next);
      setToken(next);
    },
    [store],
  );

  const expire = useCallback(() => {
    setToken(null);
    store.clear().catch(() => undefined);
  }, [store]);

  const value = useMemo<AuthState>(
    () => ({
      token,
      signUp: async (email, password) => start((await client.signUp(email, password)).token),
      logIn: async (email, password) => start((await client.logIn(email, password)).token),
      logOut: async () => {
        // 서버에 연결이 안 돼도 이 기기에서는 로그아웃한다.
        if (token) await client.logOut(token).catch(() => undefined);
        expire();
      },
      expire,
    }),
    [client, token, start, expire],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error('AuthProvider 바깥에서 useAuth 를 썼습니다.');
  return auth;
}
