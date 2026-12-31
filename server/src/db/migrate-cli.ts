import { Pool } from 'pg';

import { loadConfig } from '../config';
import { migrate } from './migrate';

async function main() {
  const pool = new Pool({ connectionString: loadConfig().databaseUrl });
  try {
    const applied = await migrate(pool);
    console.log(applied.length ? `적용: ${applied.join(', ')}` : '적용할 마이그레이션 없음');
  } finally {
    await pool.end();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
