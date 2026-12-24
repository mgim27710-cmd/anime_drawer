import type { Clock } from '../../../src/domain/card-repository';

import type { SessionStore, UserId, UserStore } from './auth-store';
import type { PasswordHasher } from './password';
import { hashToken, newSessionToken } from './tokens';

export class AuthInputError extends Error {}
export class EmailTakenError extends Error {
  constructor() {
    super('이미 가입된 이메일입니다.');
  }
}
export class InvalidCredentialsError extends Error {
  constructor() {
    // 이메일이 없는지 비밀번호가 틀렸는지 알려 주지 않는다(가입 여부 노출 방지).
    super('이메일 또는 비밀번호가 맞지 않습니다.');
  }
}

export const SESSION_DAYS = 90;
export const MIN_PASSWORD = 8;
const MAX_PASSWORD = 200;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const normalizeEmail = (email: string) => email.trim().toLowerCase();

export type Session = { token: string; userId: UserId; expiresAt: Date };

/** 가입·로그인·로그아웃·토큰 확인. 저장 방식과 해시 방식은 주입받는다(DIP). */
export class AuthService {
  private dummyHash: Promise<string> | undefined;

  constructor(
    private readonly users: UserStore,
    private readonly sessions: SessionStore,
    private readonly hasher: PasswordHasher,
    private readonly now: Clock = () => new Date(),
  ) {}

  async signUp(rawEmail: unknown, password: unknown): Promise<Session> {
    const email = this.checkEmail(rawEmail);
    if (typeof password !== 'string' || password.length < MIN_PASSWORD) {
      throw new AuthInputError(`비밀번호는 ${MIN_PASSWORD}자 이상이어야 합니다.`);
    }
    if (password.length > MAX_PASSWORD) throw new AuthInputError('비밀번호가 너무 깁니다.');
    const user = await this.users.createUser(email, await this.hasher.hash(password));
    if (!user) throw new EmailTakenError();
    return this.startSession(user.id);
  }

  async logIn(rawEmail: unknown, password: unknown): Promise<Session> {
    if (typeof rawEmail !== 'string' || typeof password !== 'string' || password.length > MAX_PASSWORD) {
      throw new InvalidCredentialsError();
    }
    const user = await this.users.findUserByEmail(normalizeEmail(rawEmail));
    // 없는 이메일이어도 같은 시간이 걸리게 가짜 해시를 한 번 확인한다(응답 시간으로 가입 여부를 알아내지 못하게).
    const stored = user?.passwordHash ?? (await (this.dummyHash ??= this.hasher.hash('dummy-password')));
    const ok = await this.hasher.verify(password, stored);
    if (!user || !ok) throw new InvalidCredentialsError();
    return this.startSession(user.id);
  }

  async logOut(token: string): Promise<void> {
    await this.sessions.deleteSession(hashToken(token));
  }

  /** Authorization 헤더의 토큰으로 사용자를 찾는다. 틀리거나 만료면 undefined. */
  async authenticate(token: string | undefined): Promise<UserId | undefined> {
    if (!token) return undefined;
    return this.sessions.findSessionUser(hashToken(token), this.now());
  }

  private checkEmail(raw: unknown): string {
    if (typeof raw !== 'string') throw new AuthInputError('이메일을 입력해 주세요.');
    const email = normalizeEmail(raw);
    if (email.length > 254 || !EMAIL_RE.test(email)) throw new AuthInputError('이메일 형식이 아닙니다.');
    return email;
  }

  private async startSession(userId: UserId): Promise<Session> {
    const token = newSessionToken();
    const expiresAt = new Date(this.now().getTime() + SESSION_DAYS * 24 * 60 * 60 * 1000);
    await this.sessions.createSession(hashToken(token), userId, expiresAt);
    return { token, userId, expiresAt };
  }
}
