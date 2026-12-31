import { prepareCardIds, prepareName, type CollectionRepository } from '../collections/collection';

import { field, json, methodNotAllowed, type ApiResponse } from './response';

/** /collections 주소를 처리한다. 이 주소가 아니면 undefined. 로그인 확인은 부르는 쪽(api.ts)이 끝낸 뒤다. */
export async function collectionRoutes(
  { method, path, body }: { method: string; path: string; body?: unknown },
  open: () => CollectionRepository,
): Promise<ApiResponse | undefined> {
  const m = /^\/collections(?:\/(\d{1,9})(\/cards)?)?$/.exec(path);
  if (!m) return undefined;
  const repo = open();

  if (m[1] === undefined) {
    if (method === 'GET') return json(200, { collections: await repo.list() });
    if (method === 'POST') return json(201, { collection: await repo.create(prepareName(field(body, 'name'))) });
    return methodNotAllowed();
  }
  const id = Number(m[1]);
  if (m[2]) {
    if (method === 'PUT') return json(200, { collection: await repo.setCards(id, prepareCardIds(field(body, 'cardIds'))) });
    return methodNotAllowed();
  }
  if (method === 'PATCH') return json(200, { collection: await repo.rename(id, prepareName(field(body, 'name'))) });
  if (method === 'DELETE') {
    await repo.delete(id);
    return json(204);
  }
  return methodNotAllowed();
}
