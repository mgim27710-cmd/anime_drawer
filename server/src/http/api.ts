import { CardNotFoundError, CardValidationError, DuplicateCardError } from '../../../src/domain/card';
import type { CardRepository } from '../../../src/domain/card-repository';
import { AnimeSearchUnavailableError, type AnimeProvider } from '../anime/anime-provider';
import { AuthInputError, EmailTakenError, InvalidCredentialsError, type AuthService } from '../auth/auth-service';
import type { UserId } from '../auth/auth-store';
import { parseCardPatch, parseNewCardInput } from '../cards/card-input';
import { CollectionInputError, CollectionNotFoundError, type CollectionRepository } from '../collections/collection';

import { collectionRoutes } from './collection-routes';
import { error, field, json, methodNotAllowed, type ApiResponse } from './response';

/**
 * HTTP 와 무관한 요청 처리기. Node http 서버든 AWS Lambda 든 이 함수 앞에 얇은 어댑터만 붙이면 된다.
 *
 *   POST   /auth/signup   {email, password}  → 201 {token, expiresAt}
 *   POST   /auth/login    {email, password}  → 200 {token, expiresAt}
 *   POST   /auth/logout                      → 204
 *   GET    /cards                            → 200 {cards}
 *   POST   /cards         NewCardInput       → 201 {card}
 *   GET    /cards/:id                        → 200 {card}
 *   PATCH  /cards/:id     CardPatch          → 200 {card}
 *   DELETE /cards/:id                        → 204
 *   GET    /collections                      → 200 {collections}
 *   POST   /collections   {name}             → 201 {collection}
 *   PATCH  /collections/:id {name}           → 200 {collection}
 *   DELETE /collections/:id                  → 204
 *   PUT    /collections/:id/cards {cardIds}  → 200 {collection}
 *   GET    /anime?q=검색어                  → 200 {anime}
 *   GET    /health                           → 200
 *
 * 카드, 컬렉션, 작품 검색 API 는 Authorization: Bearer <token> 이 필요하다.
 */
export type ApiRequest = { method: string; path: string; query?: URLSearchParams; authorization?: string; body?: unknown };
export type ApiHandler = (req: ApiRequest) => Promise<ApiResponse>;

export type ApiDeps = {
  auth: Pick<AuthService, 'signUp' | 'logIn' | 'logOut' | 'authenticate'>;
  /** 로그인한 사용자 몫의 카드 저장소를 만든다. */
  cardsFor: (userId: UserId) => CardRepository;
  collectionsFor: (userId: UserId) => CollectionRepository;
  /** 외부 작품 정보 검색. */
  anime: AnimeProvider;
  log?: (e: unknown) => void;
};

const MAX_QUERY = 100;

function bearer(header: string | undefined): string | undefined {
  const m = /^Bearer\s+(\S+)$/i.exec(header ?? '');
  return m?.[1];
}

export function createApi({ auth, cardsFor, collectionsFor, anime, log = console.error }: ApiDeps): ApiHandler {
  async function route(req: ApiRequest): Promise<ApiResponse> {
    const { method, path } = req;

    if (method === 'GET' && path === '/health') return json(200, { ok: true });

    if (method === 'POST' && path === '/auth/signup') {
      const s = await auth.signUp(field(req.body, 'email'), field(req.body, 'password'));
      return json(201, { token: s.token, expiresAt: s.expiresAt });
    }
    if (method === 'POST' && path === '/auth/login') {
      const s = await auth.logIn(field(req.body, 'email'), field(req.body, 'password'));
      return json(200, { token: s.token, expiresAt: s.expiresAt });
    }

    const token = bearer(req.authorization);
    const userId = await auth.authenticate(token);

    if (method === 'POST' && path === '/auth/logout') {
      if (token) await auth.logOut(token);
      return json(204);
    }

    if (path === '/anime') {
      if (userId === undefined) return error(401, 'unauthorized', '로그인이 필요합니다.');
      if (method !== 'GET') return methodNotAllowed();
      const q = req.query?.get('q')?.trim() ?? '';
      if (q === '' || q.length > MAX_QUERY) return error(400, 'validation', `검색어는 1~${MAX_QUERY}자로 적어 주세요.`);
      return json(200, { anime: await anime.search(q) });
    }

    if (path.startsWith('/collections')) {
      if (userId === undefined) return error(401, 'unauthorized', '로그인이 필요합니다.');
      const res = await collectionRoutes(req, () => collectionsFor(userId));
      if (res) return res;
    }

    const cardPath = /^\/cards(?:\/(\d{1,9}))?$/.exec(path);
    if (!cardPath) return error(404, 'not_found', '없는 주소입니다.');
    if (userId === undefined) return error(401, 'unauthorized', '로그인이 필요합니다.');

    const cards = cardsFor(userId);
    const id = cardPath[1] === undefined ? undefined : Number(cardPath[1]);

    if (id === undefined) {
      if (method === 'GET') return json(200, { cards: await cards.list() });
      if (method === 'POST') return json(201, { card: await cards.create(parseNewCardInput(req.body)) });
    } else {
      if (method === 'GET') {
        const card = await cards.get(id);
        return card ? json(200, { card }) : error(404, 'card_not_found', '카드를 찾을 수 없습니다.');
      }
      if (method === 'PATCH') return json(200, { card: await cards.update(id, parseCardPatch(req.body)) });
      if (method === 'DELETE') {
        await cards.delete(id);
        return json(204);
      }
    }
    return methodNotAllowed();
  }

  return async (req) => {
    try {
      return await route(req);
    } catch (e) {
      // 순서 주의: CardNotFoundError 는 CardValidationError 의 하위 클래스다.
      if (e instanceof CardNotFoundError) return error(404, 'card_not_found', e.message);
      if (e instanceof CardValidationError) return error(400, 'validation', e.message);
      if (e instanceof DuplicateCardError) return error(409, 'duplicate', e.message, { existingId: e.existingId });
      if (e instanceof CollectionInputError) return error(400, 'validation', e.message);
      if (e instanceof CollectionNotFoundError) return error(404, 'collection_not_found', e.message);
      if (e instanceof AuthInputError) return error(400, 'validation', e.message);
      if (e instanceof EmailTakenError) return error(409, 'email_taken', e.message);
      if (e instanceof InvalidCredentialsError) return error(401, 'invalid_credentials', e.message);
      log(e);
      if (e instanceof AnimeSearchUnavailableError) return error(503, 'search_unavailable', e.message);
      return error(500, 'internal', '서버에서 문제가 생겼습니다.');
    }
  };
}
