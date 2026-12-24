import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import type { TokenStore } from '@/domain/auth';

const KEY = 'session_token';

/** 폰: 암호화된 보안 저장소(expo-secure-store). */
const secureTokenStore: TokenStore = {
  get: () => SecureStore.getItemAsync(KEY),
  set: (token) => SecureStore.setItemAsync(KEY, token),
  clear: () => SecureStore.deleteItemAsync(KEY),
};

/** 웹에는 보안 저장소가 없다. 화면 확인용으로만 localStorage 를 쓴다. */
const webTokenStore: TokenStore = {
  get: async () => globalThis.localStorage.getItem(KEY),
  set: async (token) => globalThis.localStorage.setItem(KEY, token),
  clear: async () => globalThis.localStorage.removeItem(KEY),
};

export const tokenStore: TokenStore = Platform.OS === 'web' ? webTokenStore : secureTokenStore;
