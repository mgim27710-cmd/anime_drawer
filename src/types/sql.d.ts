// drizzle/migrations.js가 .sql 파일을 import한다 (babel inline-import가 문자열로 바꿔 줌).
declare module '*.sql' {
  const content: string;
  export default content;
}
