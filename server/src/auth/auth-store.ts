/** 인증 서비스가 쓰는 저장소 계약. PostgreSQL 구현은 pg-auth-store.ts. */
export type UserId = number;
export type StoredUser = { id: UserId; email: string; passwordHash: string };

export interface UserStore {
  /** 이미 있는 이메일이면 null. */
  createUser(email: string, passwordHash: string): Promise<StoredUser | null>;
  findUserByEmail(email: string): Promise<StoredUser | undefined>;
}

export interface SessionStore {
  createSession(tokenHash: Buffer, userId: UserId, expiresAt: Date): Promise<void>;
  /** 만료되지 않은 세션의 사용자. 없거나 만료면 undefined. */
  findSessionUser(tokenHash: Buffer, now: Date): Promise<UserId | undefined>;
  deleteSession(tokenHash: Buffer): Promise<void>;
}
