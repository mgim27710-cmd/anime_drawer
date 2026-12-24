/** 환경 변수에서 설정을 읽는다. 비밀값(DB 비밀번호)은 코드에 넣지 않는다. */
export type Config = { databaseUrl: string; port: number };

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const databaseUrl = env.DATABASE_URL;
  if (!databaseUrl) throw new Error('DATABASE_URL 환경 변수가 필요합니다.');
  return { databaseUrl, port: Number(env.PORT ?? 3000) };
}
