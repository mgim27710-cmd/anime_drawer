import type { BaseSQLiteDatabase } from 'drizzle-orm/sqlite-core';

import type * as schema from './schema';

/**
 * 앱(expo-sqlite)과 테스트(better-sqlite3)가 같은 저장소 코드를 쓰게 하려고
 * 드라이버 공통 타입으로 받는다. 둘 다 Drizzle의 'sync' 계열 드라이버다.
 */
export type AppDb = BaseSQLiteDatabase<'sync', any, typeof schema>;
