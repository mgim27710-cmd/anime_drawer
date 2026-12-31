/**
 * @jest-environment node
 */
import { request, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';

import { AnimeSearchUnavailableError } from '../anime/anime-provider';
import { AuthService } from '../auth/auth-service';
import { ScryptPasswordHasher } from '../auth/password';
import { PgAuthStore } from '../auth/pg-auth-store';
import { PgCardRepository } from '../cards/pg-card-repository';
import { PgCollectionRepository } from '../collections/pg-collection-repository';
import { describeDb, uniqueEmail, useTestPool } from '../test-support/test-db';

import { createApi } from './api';
import { createNodeServer } from './node-server';

describeDb('HTTP API (Node 서버 + PostgreSQL)', () => {
  const db = useTestPool();
  let server: Server;
  let base: string;

  const anime = {
    search: async (q: string) => {
      if (q === '장애') throw new AnimeSearchUnavailableError();
      return [];
    },
  };

  beforeAll(async () => {
    const store = new PgAuthStore(db.pool);
    const auth = new AuthService(store, store, new ScryptPasswordHasher({ N: 1024, r: 8, p: 1 }));
    server = createNodeServer(createApi({ auth, cardsFor: (id) => new PgCardRepository(db.pool, id), collectionsFor: (id) => new PgCollectionRepository(db.pool, id), anime, log: () => undefined }));
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });
  afterAll(() => new Promise((r) => server.close(r)));

  // jest-expo 가 전역 fetch 를 가짜로 바꿔 두므로, Node 기본 http 로 직접 요청한다.
  function call(method: string, path: string, body?: unknown, token?: string, raw?: string) {
    const payload = raw ?? (body === undefined ? undefined : JSON.stringify(body));
    return new Promise<{ status: number; body: any }>((resolve, reject) => {
      const req = request(base + path, {
        method,
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      });
      req.on('response', (res) => {
        let text = '';
        res.setEncoding('utf8');
        res.on('data', (c) => (text += c));
        res.on('end', () => resolve({ status: res.statusCode!, body: text ? JSON.parse(text) : undefined }));
      });
      req.on('error', reject);
      req.end(payload);
    });
  }

  async function signUp() {
    const email = uniqueEmail();
    const res = await call('POST', '/auth/signup', { email, password: 'password-1' });
    expect(res.status).toBe(201);
    return { email, token: res.body.token as string };
  }

  it('작품 검색은 로그인과 검색어가 필요하고, 외부 장애는 503', async () => {
    const { token } = await signUp();
    const search = (q: string, t?: string) => call('GET', `/anime?q=${encodeURIComponent(q)}`, undefined, t);
    expect((await search('프리렌')).status).toBe(401);
    expect(await search('프리렌', token)).toEqual({ status: 200, body: { anime: [] } });
    expect((await search('  ', token)).status).toBe(400);
    expect((await search('가'.repeat(101), token)).status).toBe(400);
    expect(await search('장애', token)).toMatchObject({ status: 503, body: { error: 'search_unavailable' } });
  });

  it('가입 → 카드 추가 → 목록 → 수정 → 삭제', async () => {
    const { token } = await signUp();
    const created = await call('POST', '/cards', { titleOriginal: 'Sousou no Frieren', titleKorean: '장송의 프리렌' }, token);
    expect(created.status).toBe(201);
    const id = created.body.card.id;
    expect(created.body.card).toMatchObject({ source: 'manual', titleKorean: '장송의 프리렌', rating: null });
    expect(typeof created.body.card.createdAt).toBe('string');

    expect((await call('GET', '/cards', undefined, token)).body.cards).toHaveLength(1);
    const patched = await call('PATCH', `/cards/${id}`, { rating: 4.5, watchedAt: '2026-12-01' }, token);
    expect(patched.body.card).toMatchObject({ rating: 4.5, watchedAt: '2026-12-01' });

    expect((await call('DELETE', `/cards/${id}`, undefined, token)).status).toBe(204);
    expect((await call('GET', `/cards/${id}`, undefined, token)).status).toBe(404);
  });

  it('컬렉션 만들기 → 담기 → 이름 변경 → 삭제', async () => {
    const { token } = await signUp();
    const card = (await call('POST', '/cards', { titleOriginal: 'x' }, token)).body.card.id;
    const made = await call('POST', '/collections', { name: '인생 애니' }, token);
    expect(made).toMatchObject({ status: 201, body: { collection: { name: '인생 애니', cardIds: [] } } });
    const url = `/collections/${made.body.collection.id}`;

    expect((await call('PUT', `${url}/cards`, { cardIds: [card] }, token)).body.collection.cardIds).toEqual([card]);
    expect((await call('PATCH', url, { name: '최고작' }, token)).body.collection).toMatchObject({ name: '최고작', cardIds: [card] });
    expect((await call('GET', '/collections', undefined, token)).body.collections).toHaveLength(1);

    expect((await call('PUT', `${url}/cards`, { cardIds: ['1'] }, token)).status).toBe(400);
    expect((await call('PUT', `${url}/cards`, undefined, token)).status).toBe(400);
    expect((await call('POST', '/collections', { name: 3 }, token)).status).toBe(400);
    expect((await call('GET', `${url}/cards`, undefined, token)).status).toBe(405);
    expect((await call('GET', '/collections')).status).toBe(401);
    expect((await call('PATCH', url, { name: 'x' }, (await signUp()).token)).body.error).toBe('collection_not_found');

    expect((await call('DELETE', url, undefined, token)).status).toBe(204);
    expect((await call('PATCH', url, { name: 'x' }, token)).status).toBe(404);
  });

  it('토큰이 없거나 틀리면 401', async () => {
    expect((await call('GET', '/cards')).status).toBe(401);
    expect((await call('GET', '/cards', undefined, 'wrong')).status).toBe(401);
  });

  it('다른 사람 카드는 404', async () => {
    const a = await signUp();
    const b = await signUp();
    const id = (await call('POST', '/cards', { titleOriginal: 'x' }, a.token)).body.card.id;
    expect((await call('GET', `/cards/${id}`, undefined, b.token)).status).toBe(404);
    expect((await call('PATCH', `/cards/${id}`, { rating: 1 }, b.token)).status).toBe(404);
  });

  it('로그인·로그아웃', async () => {
    const { email } = await signUp();
    expect((await call('POST', '/auth/login', { email, password: 'nope-nope' })).status).toBe(401);
    const login = await call('POST', '/auth/login', { email, password: 'password-1' });
    expect(login.status).toBe(200);
    expect((await call('POST', '/auth/logout', undefined, login.body.token)).status).toBe(204);
    expect((await call('GET', '/cards', undefined, login.body.token)).status).toBe(401);
  });

  it('잘못된 입력은 400, 중복 외부 작품은 409, 이미 있는 이메일은 409', async () => {
    const { email, token } = await signUp();
    expect((await call('POST', '/cards', { titleOriginal: 'x', rating: 3.3 }, token)).status).toBe(400);
    expect((await call('POST', '/cards', { titleOriginal: 'x', year: 'abc' }, token)).status).toBe(400);
    expect((await call('POST', '/cards', { titleOriginal: 'x', status: 'bogus' }, token)).status).toBe(400);
    expect((await call('POST', '/cards', [1, 2], token)).status).toBe(400);
    expect((await call('POST', '/cards', undefined, token, '{bad json')).status).toBe(400);

    const first = await call('POST', '/cards', { source: 'kitsu', sourceId: '7', titleOriginal: 'x' }, token);
    const dup = await call('POST', '/cards', { source: 'kitsu', sourceId: '7', titleOriginal: 'x' }, token);
    expect(dup).toEqual({ status: 409, body: expect.objectContaining({ error: 'duplicate', existingId: first.body.card.id }) });

    expect((await call('POST', '/auth/signup', { email, password: 'password-2' })).status).toBe(409);
  });

  it('너무 큰 요청은 413, 없는 주소는 404', async () => {
    const { token } = await signUp();
    expect((await call('POST', '/cards', undefined, token, JSON.stringify({ titleOriginal: 'x'.repeat(70000) }))).status).toBe(413);
    expect((await call('GET', '/nope')).status).toBe(404);
  });
});
