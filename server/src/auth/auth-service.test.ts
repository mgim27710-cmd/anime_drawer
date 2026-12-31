/**
 * @jest-environment node
 */
import { describeDb, uniqueEmail, useTestPool } from '../test-support/test-db';

import { AuthInputError, AuthService, EmailTakenError, InvalidCredentialsError, SESSION_DAYS } from './auth-service';
import { ScryptPasswordHasher } from './password';
import { PgAuthStore } from './pg-auth-store';

// 테스트가 느려지지 않게 해시 강도를 낮춘다. 실제 서버는 기본값(N=2^15)을 쓴다.
const fastHasher = new ScryptPasswordHasher({ N: 1024, r: 8, p: 1 });

describe('ScryptPasswordHasher', () => {
  it('같은 비밀번호도 매번 다른 해시가 되고, 맞는 비밀번호만 통과한다', async () => {
    const a = await fastHasher.hash('correct horse');
    const b = await fastHasher.hash('correct horse');
    expect(a).not.toBe(b);
    expect(a.startsWith('scrypt$1024$8$1$')).toBe(true);
    expect(await fastHasher.verify('correct horse', a)).toBe(true);
    expect(await fastHasher.verify('correct hors', a)).toBe(false);
    expect(await fastHasher.verify('x', 'garbage')).toBe(false);
  });

  it('강도를 바꿔도 옛 해시를 확인할 수 있다', async () => {
    const old = await fastHasher.hash('pw-12345');
    expect(await new ScryptPasswordHasher({ N: 2048, r: 8, p: 1 }).verify('pw-12345', old)).toBe(true);
  });
});

describeDb('AuthService + PostgreSQL', () => {
  const db = useTestPool();
  let now: Date;
  let auth: AuthService;
  beforeEach(() => {
    now = new Date('2026-12-24T00:00:00Z');
    const store = new PgAuthStore(db.pool);
    auth = new AuthService(store, store, fastHasher, () => now);
  });

  it('가입하면 바로 쓸 수 있는 토큰을 주고, 비밀번호 원문은 저장하지 않는다', async () => {
    const email = uniqueEmail();
    const s = await auth.signUp(`  ${email.toUpperCase()} `, 'password-1');
    expect(await auth.authenticate(s.token)).toBe(s.userId);
    const { rows } = await db.pool.query('SELECT email, password_hash FROM users WHERE id = $1', [s.userId]);
    expect(rows[0].email).toBe(email);
    expect(rows[0].password_hash).not.toContain('password-1');
  });

  it('대소문자만 다른 같은 이메일로는 다시 가입할 수 없다', async () => {
    const email = uniqueEmail();
    await auth.signUp(email, 'password-1');
    await expect(auth.signUp(email.toUpperCase(), 'password-2')).rejects.toBeInstanceOf(EmailTakenError);
  });

  it.each([
    ['이메일 형식 아님', 'not-an-email', 'password-1'],
    ['짧은 비밀번호', 'ok@example.com', 'short'],
    ['비밀번호 없음', 'ok@example.com', undefined],
  ])('잘못된 가입 입력을 거부한다: %s', async (_name, email, password) => {
    await expect(auth.signUp(email, password)).rejects.toBeInstanceOf(AuthInputError);
  });

  it('로그인: 맞으면 새 토큰, 틀린 비밀번호와 없는 이메일은 같은 에러', async () => {
    const email = uniqueEmail();
    const first = await auth.signUp(email, 'password-1');
    const second = await auth.logIn(email, 'password-1');
    expect(second.token).not.toBe(first.token);
    expect(second.userId).toBe(first.userId);
    await expect(auth.logIn(email, 'wrong-password')).rejects.toBeInstanceOf(InvalidCredentialsError);
    await expect(auth.logIn(uniqueEmail(), 'password-1')).rejects.toBeInstanceOf(InvalidCredentialsError);
  });

  it('로그아웃한 토큰과 만료된 토큰, 엉터리 토큰은 통하지 않는다', async () => {
    const email = uniqueEmail();
    const a = await auth.signUp(email, 'password-1');
    const b = await auth.logIn(email, 'password-1');
    await auth.logOut(a.token);
    expect(await auth.authenticate(a.token)).toBeUndefined();
    expect(await auth.authenticate(b.token)).toBe(b.userId); // 다른 기기 세션은 그대로

    now = new Date(now.getTime() + (SESSION_DAYS + 1) * 24 * 60 * 60 * 1000);
    expect(await auth.authenticate(b.token)).toBeUndefined();
    expect(await auth.authenticate('made-up')).toBeUndefined();
    expect(await auth.authenticate(undefined)).toBeUndefined();
  });
});
