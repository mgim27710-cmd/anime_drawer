import { InMemoryCardRepository } from '../../src/repositories/in-memory-card-repository';

import { createAnimeProvider } from './anime';
import { AuthService } from './auth/auth-service';
import { InMemoryAuthStore } from './auth/in-memory-auth-store';
import { ScryptPasswordHasher } from './auth/password';
import type { UserId } from './auth/auth-store';
import { createApi } from './http/api';
import { createNodeServer } from './http/node-server';

/** PostgreSQL 없이 화면을 확인하는 개발용 실행. 서버를 끄면 계정과 카드가 모두 사라진다. */
const store = new InMemoryAuthStore();
const auth = new AuthService(store, store, new ScryptPasswordHasher());
const repos = new Map<UserId, InMemoryCardRepository>();
const cardsFor = (userId: UserId) => {
  let repo = repos.get(userId);
  if (!repo) repos.set(userId, (repo = new InMemoryCardRepository()));
  return repo;
};

const port = Number(process.env.PORT ?? 3000);
createNodeServer(createApi({ auth, cardsFor, anime: createAnimeProvider() })).listen(port, () =>
  console.log(`애니 서랍 개발 서버(메모리): http://localhost:${port}  - 끄면 데이터가 사라집니다.`),
);
