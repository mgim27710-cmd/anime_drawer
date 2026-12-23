import { drizzle } from 'drizzle-orm/expo-sqlite';
import { openDatabaseAsync, openDatabaseSync } from 'expo-sqlite';
import { Platform } from 'react-native';

import * as schema from './schema';

const DB_NAME = 'anime_drawer.db';

function create() {
  const expoDb = openDatabaseSync(DB_NAME);
  // SQLite는 외래키 검사가 기본으로 꺼져 있다. 카드를 지우면 컬렉션 연결도 같이 지워지게 켠다.
  expoDb.execSync('PRAGMA foreign_keys = ON;');
  return drizzle(expoDb, { schema });
}

let instance: ReturnType<typeof create> | null = null;

/**
 * 앱 시작 때 한 번 부른다. 웹의 expo-sqlite는 백그라운드 워커가 뜨기 전에 동기 호출을 하면 에러가 나서,
 * 비동기로 한 번 열어 워커 준비를 기다린 뒤 동기 연결을 만든다. 폰에서는 바로 연다.
 */
export async function initDb() {
  if (instance) return instance;
  if (Platform.OS === 'web') await openDatabaseAsync(DB_NAME);
  instance = create();
  return instance;
}

export function getDb() {
  if (!instance) throw new Error('initDb()가 끝나기 전에 DB를 썼습니다.');
  return instance;
}
