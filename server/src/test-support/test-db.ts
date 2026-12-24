import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';

import { migrate } from '../db/migrate';

/**
 * 서버 테스트는 진짜 PostgreSQL 에 붙는다. TEST_DATABASE_URL 이 없으면 건너뛴다
 * (PostgreSQL 이 없는 PC에서도 앱 테스트는 돌게). CI 에서는 반드시 설정한다.
 * 테스트끼리는 사용자를 새로 만들어 서로의 데이터를 보지 않으므로, 표를 비우지 않고 동시에 돌려도 된다.
 */
export const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
export const describeDb = TEST_DATABASE_URL ? describe : describe.skip;

export function useTestPool() {
  const ref: { pool: Pool } = {} as { pool: Pool };
  beforeAll(async () => {
    ref.pool = new Pool({ connectionString: TEST_DATABASE_URL, max: 4 });
    await migrate(ref.pool);
  });
  afterAll(() => ref.pool?.end());
  return ref;
}

export const uniqueEmail = () => `t-${randomUUID()}@example.com`;

export async function createTestUser(pool: Pool): Promise<number> {
  const { rows } = await pool.query<{ id: number }>("INSERT INTO users (email, password_hash) VALUES ($1, 'x') RETURNING id", [uniqueEmail()]);
  return rows[0]!.id;
}
