/**
 * @jest-environment node
 */
import { createHttpAuthClient } from '@/api/http-auth-client';
import { ApiError, createApiClient, NetworkError, type FetchLike } from '@/api/http-client';
import { serverUrl } from '@/api/server-url';

import { AuthService } from '../../server/src/auth/auth-service';
import { InMemoryAuthStore } from '../../server/src/auth/in-memory-auth-store';
import { ScryptPasswordHasher } from '../../server/src/auth/password';
import { createApi, type ApiHandler } from '../../server/src/http/api';

import { describeCardRepositoryContract, lazyRepository } from './card-repository.contract';
import { HttpCardRepository } from './http-card-repository';
import { InMemoryCardRepository } from './in-memory-card-repository';

/** 네트워크 없이, 진짜 서버 요청 처리기를 앱의 HTTP 클라이언트에 바로 연결한다(JSON 왕복 포함). */
function connect(handle: ApiHandler): FetchLike {
  return async (url, init) => {
    const headers = init.headers as Record<string, string>;
    const res = await handle({
      method: init.method!,
      path: new URL(url).pathname,
      authorization: headers.Authorization,
      body: init.body ? JSON.parse(init.body as string) : undefined,
    });
    return { status: res.status, text: async () => (res.body === undefined ? '' : JSON.stringify(res.body)) };
  };
}

// now 는 카드 시각에만 쓴다. 계약 테스트가 시계를 몇 달씩 옮겨서, 로그인에도 쓰면 세션이 만료된다.
function testServer(now: () => Date = () => new Date()) {
  const store = new InMemoryAuthStore();
  const auth = new AuthService(store, store, new ScryptPasswordHasher({ N: 1024, r: 8, p: 1 }));
  const repos = new Map<number, InMemoryCardRepository>();
  const api = createApi({
    auth,
    collectionsFor: () => {
      throw new Error('이 테스트에서는 안 쓴다');
    },
    anime: { search: async () => [] },
      cardsFor: (id) => repos.get(id) ?? repos.set(id, new InMemoryCardRepository(now)).get(id)!,
  });
  const client = createApiClient('http://test', connect(api));
  return { client, auth: createHttpAuthClient(client) };
}

describeCardRepositoryContract('HttpCardRepository', (now) => {
  const server = testServer(now);
  return {
    repo: lazyRepository(async () => {
      const { token } = await server.auth.signUp('a@example.com', 'password-1');
      return new HttpCardRepository(server.client, token);
    }),
  };
});

describe('앱의 로그인 클라이언트', () => {
  it('가입, 로그인, 로그아웃. 로그아웃한 토큰은 거절되고 알림이 온다', async () => {
    const server = testServer();
    await server.auth.signUp('a@example.com', 'password-1');
    const { token } = await server.auth.logIn('a@example.com', 'password-1');
    const onUnauthorized = jest.fn();
    const repo = new HttpCardRepository(server.client, token, onUnauthorized);
    await expect(repo.list()).resolves.toEqual([]);

    await server.auth.logOut(token);
    await expect(repo.list()).rejects.toBeInstanceOf(ApiError);
    expect(onUnauthorized).toHaveBeenCalled();
  });

  it('틀린 비밀번호는 서버의 안내 문장을 그대로 전한다', async () => {
    const server = testServer();
    await expect(server.auth.logIn('a@example.com', 'wrong-pass')).rejects.toThrow('이메일 또는 비밀번호가 맞지 않습니다.');
  });

  it('서버에 연결이 안 되면 NetworkError', async () => {
    const client = createApiClient('http://test', async () => {
      throw new TypeError('Network request failed');
    });
    await expect(client('GET', '/cards')).rejects.toBeInstanceOf(NetworkError);
  });
});

describe('serverUrl', () => {
  it('설정한 주소가 있으면 그것, 없으면 개발 PC 의 3000번', () => {
    expect(serverUrl('https://api.example.com/', '1.2.3.4:8081')).toBe('https://api.example.com');
    expect(serverUrl('', '192.168.0.5:8081')).toBe('http://192.168.0.5:3000');
    expect(serverUrl('', undefined)).toBe('http://localhost:3000');
  });
});
