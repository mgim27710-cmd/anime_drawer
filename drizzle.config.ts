import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  dialect: 'sqlite',
  // 'expo'로 두면 앱에서 바로 import할 수 있는 migrations.js도 함께 만들어 준다.
  driver: 'expo',
  schema: './src/db/schema.ts',
  out: './drizzle',
});
