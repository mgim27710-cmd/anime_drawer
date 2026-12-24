import type { Pool } from 'pg';

import { CardNotFoundError, DuplicateCardError, type AnimeCard, type CardId, type CardPatch, type NewCardInput } from '../../../src/domain/card';
import { systemClock, type CardRepository, type Clock } from '../../../src/domain/card-repository';
import { prepareCardPatch, prepareNewCard } from '../../../src/domain/card-rules';
import type { UserId } from '../auth/auth-store';

/** 도메인 칸 이름 → DB 칸 이름. SQL 에 들어가는 칸 이름은 이 표에 있는 것만 쓴다(주입 방지). */
const COLUMNS = {
  titleOriginal: 'title_original',
  titleEnglish: 'title_english',
  titleKorean: 'title_korean',
  posterUrl: 'poster_url',
  localPosterPath: 'local_poster_path',
  year: 'year',
  season: 'season',
  episodes: 'episodes',
  synopsis: 'synopsis',
  status: 'status',
  rating: 'rating',
  oneLineReview: 'one_line_review',
  watchedAt: 'watched_at',
} as const satisfies Record<keyof CardPatch, string>;

const SELECT = `
  id, source, source_id AS "sourceId",
  title_original AS "titleOriginal", title_english AS "titleEnglish", title_korean AS "titleKorean",
  poster_url AS "posterUrl", local_poster_path AS "localPosterPath",
  year, season, episodes, synopsis, status, rating,
  one_line_review AS "oneLineReview",
  -- date 를 그대로 받으면 Node 가 시간대로 바꿔 하루가 밀릴 수 있어 문자열로 받는다.
  to_char(watched_at, 'YYYY-MM-DD') AS "watchedAt",
  created_at AS "createdAt", updated_at AS "updatedAt"`;

/**
 * 서버 PostgreSQL 에 카드를 저장하는 구현. 한 사용자 몫만 본다:
 * 만들 때 받은 userId 의 카드만 읽고 쓰므로, 다른 사람 카드 ID 를 넣어도 "없는 카드"가 된다.
 */
export class PgCardRepository implements CardRepository {
  constructor(
    private readonly pool: Pool,
    private readonly userId: UserId,
    private readonly now: Clock = systemClock,
  ) {}

  async create(raw: NewCardInput): Promise<AnimeCard> {
    const input = prepareNewCard(raw);
    const fields = Object.entries(input).filter(([k, v]) => k in COLUMNS && v !== undefined) as [keyof CardPatch, unknown][];
    const at = this.now();
    const names = ['user_id', 'source', 'source_id', 'created_at', 'updated_at', ...fields.map(([k]) => COLUMNS[k])];
    const values = [this.userId, input.source, input.sourceId, at, at, ...fields.map(([, v]) => v)];
    const placeholders = values.map((_, i) => `$${i + 1}`);

    // 같은 외부 작품이 동시에 두 번 들어와도 DB 제약이 하나만 남긴다. 못 넣었으면 이미 있는 카드를 알려 준다.
    const { rows } = await this.pool.query<AnimeCard>(
      `INSERT INTO cards (${names.join(', ')}) VALUES (${placeholders.join(', ')})
       ON CONFLICT (user_id, source, source_id) DO NOTHING
       RETURNING ${SELECT}`,
      values,
    );
    if (rows[0]) return rows[0];
    const existing = await this.pool.query<{ id: number }>(
      'SELECT id FROM cards WHERE user_id = $1 AND source = $2 AND source_id = $3',
      [this.userId, input.source, input.sourceId],
    );
    throw new DuplicateCardError(existing.rows[0]!.id);
  }

  async get(id: CardId): Promise<AnimeCard | undefined> {
    const { rows } = await this.pool.query<AnimeCard>(`SELECT ${SELECT} FROM cards WHERE user_id = $1 AND id = $2`, [this.userId, id]);
    return rows[0];
  }

  async list(): Promise<AnimeCard[]> {
    const { rows } = await this.pool.query<AnimeCard>(
      `SELECT ${SELECT} FROM cards WHERE user_id = $1 ORDER BY created_at DESC, id DESC`,
      [this.userId],
    );
    return rows;
  }

  async update(id: CardId, raw: CardPatch): Promise<AnimeCard> {
    const patch = prepareCardPatch(raw);
    const fields = Object.entries(patch).filter(([k, v]) => k in COLUMNS && v !== undefined) as [keyof CardPatch, unknown][];
    const values: unknown[] = [this.userId, id, this.now(), ...fields.map(([, v]) => v)];
    const sets = ['updated_at = $3', ...fields.map(([k], i) => `${COLUMNS[k]} = $${i + 4}`)];
    const { rows } = await this.pool.query<AnimeCard>(
      `UPDATE cards SET ${sets.join(', ')} WHERE user_id = $1 AND id = $2 RETURNING ${SELECT}`,
      values,
    );
    if (!rows[0]) throw new CardNotFoundError(id);
    return rows[0];
  }

  async delete(id: CardId): Promise<void> {
    await this.pool.query('DELETE FROM cards WHERE user_id = $1 AND id = $2', [this.userId, id]);
  }
}
