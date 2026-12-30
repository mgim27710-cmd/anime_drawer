import { InMemoryCardRepository } from '../../src/repositories/in-memory-card-repository';

import { createAnimeProvider } from './anime';
import { AuthService } from './auth/auth-service';
import { InMemoryAuthStore } from './auth/in-memory-auth-store';
import { ScryptPasswordHasher } from './auth/password';
import type { UserId } from './auth/auth-store';
import { InMemoryCollectionRepository } from './collections/in-memory-collection-repository';
import { createApi } from './http/api';
import { createNodeServer } from './http/node-server';

/** PostgreSQL 없이 화면을 확인하는 개발용 실행. 서버를 끄면 계정과 카드가 모두 사라진다. */
const store = new InMemoryAuthStore();
const auth = new AuthService(store, store, new ScryptPasswordHasher());
type Drawer = { cards: InMemoryCardRepository; collections: InMemoryCollectionRepository };
const drawers = new Map<UserId, Drawer>();
const drawerFor = (userId: UserId): Drawer => {
  let drawer = drawers.get(userId);
  if (!drawer) {
    const cards = new InMemoryCardRepository();
    drawers.set(userId, (drawer = { cards, collections: new InMemoryCollectionRepository(cards) }));
  }
  return drawer;
};

const port = Number(process.env.PORT ?? 3000);
const api = createApi({
  auth,
  cardsFor: (id) => drawerFor(id).cards,
  collectionsFor: (id) => drawerFor(id).collections,
  anime: createAnimeProvider(),
});
createNodeServer(api).listen(port, () =>
  console.log(`애니 서랍 개발 서버(메모리): http://localhost:${port}  - 끄면 데이터가 사라집니다.`),
);
