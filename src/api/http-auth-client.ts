import type { AuthClient } from '@/domain/auth';

import type { ApiClient } from './http-client';

export function createHttpAuthClient(api: ApiClient): AuthClient {
  return {
    signUp: async (email, password) => ({ token: (await api('POST', '/auth/signup', { body: { email, password } })).token }),
    logIn: async (email, password) => ({ token: (await api('POST', '/auth/login', { body: { email, password } })).token }),
    logOut: async (token) => {
      await api('POST', '/auth/logout', { token });
    },
  };
}
