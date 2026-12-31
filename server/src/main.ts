import { Pool } from 'pg';

import { createAnimeProvider } from './anime';
import { AuthService } from './auth/auth-service';
import { ScryptPasswordHasher } from './auth/password';
import { PgAuthStore } from './auth/pg-auth-store';
import { PgCardRepository } from './cards/pg-card-repository';
import { PgCollectionRepository } from './collections/pg-collection-repository';
import { loadConfig } from './config';
import { migrate } from './db/migrate';
import { createApi } from './http/api';
import { createNodeServer } from './http/node-server';

/** 조립하는 곳(composition root). 어떤 구현을 쓸지는 여기서만 정한다. */
async function main() {
  const config = loadConfig();
  const pool = new Pool({ connectionString: config.databaseUrl });
  await migrate(pool);

  const store = new PgAuthStore(pool);
  const auth = new AuthService(store, store, new ScryptPasswordHasher());
  const api = createApi({
    auth,
    cardsFor: (userId) => new PgCardRepository(pool, userId),
    collectionsFor: (userId) => new PgCollectionRepository(pool, userId),
    anime: createAnimeProvider(),
  });

  const server = createNodeServer(api);
  server.listen(config.port, () => console.log(`애니 서랍 서버: http://localhost:${config.port}`));

  const shutdown = () => server.close(() => pool.end().then(() => process.exit(0)));
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
