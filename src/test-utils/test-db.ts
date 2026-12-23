import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import path from 'node:path';

import * as schema from '@/db/schema';
import type { AppDb } from '@/db/types';

/**
 * 테스트용 DB. 폰의 expo-sqlite는 Jest(Node)에서 돌지 않으므로 PC용 SQLite를 쓰되,
 * 앱과 똑같은 마이그레이션 파일(drizzle/*.sql)을 적용해 같은 표 구조를 만든다.
 * filename을 주면 파일 DB라 "앱을 껐다 켜기"를 흉내 낼 수 있다.
 */
export function openTestDb(filename = ':memory:') {
  const sqlite = new Database(filename);
  sqlite.pragma('foreign_keys = ON');
  const db = drizzle(sqlite, { schema });
  migrate(db, { migrationsFolder: path.join(__dirname, '../../drizzle') });
  return { db: db as unknown as AppDb, sqlite, close: () => sqlite.close() };
}
