import type { Pool } from 'pg';

import type { SessionStore, StoredUser, UserId, UserStore } from './auth-store';

export class PgAuthStore implements UserStore, SessionStore {
  constructor(private readonly pool: Pool) {}

  async createUser(email: string, passwordHash: string): Promise<StoredUser | null> {
    const { rows } = await this.pool.query<StoredUser>(
      `INSERT INTO users (email, password_hash) VALUES ($1, $2)
       ON CONFLICT (email) DO NOTHING
       RETURNING id, email, password_hash AS "passwordHash"`,
      [email, passwordHash],
    );
    return rows[0] ?? null;
  }

  async findUserByEmail(email: string): Promise<StoredUser | undefined> {
    const { rows } = await this.pool.query<StoredUser>(
      'SELECT id, email, password_hash AS "passwordHash" FROM users WHERE email = $1',
      [email],
    );
    return rows[0];
  }

  async createSession(tokenHash: Buffer, userId: UserId, expiresAt: Date): Promise<void> {
    await this.pool.query('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, $3)', [tokenHash, userId, expiresAt]);
  }

  async findSessionUser(tokenHash: Buffer, now: Date): Promise<UserId | undefined> {
    const { rows } = await this.pool.query<{ user_id: number }>(
      'SELECT user_id FROM sessions WHERE token_hash = $1 AND expires_at > $2',
      [tokenHash, now],
    );
    return rows[0]?.user_id;
  }

  async deleteSession(tokenHash: Buffer): Promise<void> {
    await this.pool.query('DELETE FROM sessions WHERE token_hash = $1', [tokenHash]);
  }
}
