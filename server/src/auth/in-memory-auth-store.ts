import type { SessionStore, StoredUser, UserId, UserStore } from './auth-store';

/** 메모리에만 두는 인증 저장소. 서버를 끄면 가입 정보가 사라진다. DB 없이 확인·테스트할 때 쓴다. */
export class InMemoryAuthStore implements UserStore, SessionStore {
  private users = new Map<string, StoredUser>();
  private sessions = new Map<string, { userId: UserId; expiresAt: Date }>();

  async createUser(email: string, passwordHash: string): Promise<StoredUser | null> {
    if (this.users.has(email)) return null;
    const user = { id: this.users.size + 1, email, passwordHash };
    this.users.set(email, user);
    return user;
  }

  async findUserByEmail(email: string) {
    return this.users.get(email);
  }

  async createSession(tokenHash: Buffer, userId: UserId, expiresAt: Date) {
    this.sessions.set(tokenHash.toString('hex'), { userId, expiresAt });
  }

  async findSessionUser(tokenHash: Buffer, now: Date) {
    const s = this.sessions.get(tokenHash.toString('hex'));
    return s && s.expiresAt > now ? s.userId : undefined;
  }

  async deleteSession(tokenHash: Buffer) {
    this.sessions.delete(tokenHash.toString('hex'));
  }
}
