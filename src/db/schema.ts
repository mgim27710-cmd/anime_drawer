import { sql } from 'drizzle-orm';
import { check, index, integer, primaryKey, real, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

export const CARD_SOURCES = ['manual', 'kitsu', 'jikan'] as const;
export type CardSource = (typeof CARD_SOURCES)[number];

export const WATCH_STATUSES = ['watching', 'completed', 'wishlist'] as const;
export type WatchStatus = (typeof WATCH_STATUSES)[number];

export const animeCards = sqliteTable(
  'anime_cards',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    source: text('source', { enum: CARD_SOURCES }).notNull(),
    // 직접 입력 카드는 외부 ID가 없어서 null이다.
    sourceId: text('source_id'),
    titleOriginal: text('title_original').notNull(),
    titleEnglish: text('title_english'),
    titleKorean: text('title_korean'),
    // 외부 포스터는 URL만 참조하고(약관상 대량 저장 회피), 직접 고른 사진만 기기에 복사해 둔다.
    posterUrl: text('poster_url'),
    localPosterPath: text('local_poster_path'),
    year: integer('year'),
    season: text('season'),
    episodes: integer('episodes'),
    synopsis: text('synopsis'),
    status: text('status', { enum: WATCH_STATUSES }).notNull().default('completed'),
    rating: real('rating'),
    oneLineReview: text('one_line_review'),
    // 날짜만 필요해서 'YYYY-MM-DD' 문자열로 둔다. 시간대 때문에 하루가 밀리는 문제를 피한다.
    watchedAt: text('watched_at'),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
    updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (t) => [
    // SQLite는 NULL끼리 같다고 보지 않으므로, 직접 입력 카드(sourceId null)는 이 제약에 걸리지 않는다.
    uniqueIndex('anime_cards_source_unique').on(t.source, t.sourceId),
    index('anime_cards_created_idx').on(t.createdAt),
    // 앱 코드 검증이 뚫려도 DB에 이상한 별점이 들어가지 않게 한 번 더 막는다.
    check('anime_cards_rating_check', sql`${t.rating} IS NULL OR (${t.rating} >= 0 AND ${t.rating} <= 5 AND ${t.rating} * 2 = CAST(${t.rating} * 2 AS INTEGER))`),
  ],
);

export const collections = sqliteTable('collections', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  sortOrder: integer('sort_order').notNull(),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
});

// 카드 하나가 여러 컬렉션에 들어갈 수 있어서(N:M) 연결 표를 따로 둔다. 화면은 M3에서 만든다.
export const collectionItems = sqliteTable(
  'collection_items',
  {
    collectionId: integer('collection_id')
      .notNull()
      .references(() => collections.id, { onDelete: 'cascade' }),
    cardId: integer('card_id')
      .notNull()
      .references(() => animeCards.id, { onDelete: 'cascade' }),
    sortOrder: integer('sort_order').notNull(),
  },
  (t) => [primaryKey({ columns: [t.collectionId, t.cardId] }), index('collection_items_card_idx').on(t.cardId)],
);

export type AnimeCard = typeof animeCards.$inferSelect;
export type Collection = typeof collections.$inferSelect;
