-- 사용자, 로그인 세션, 카드. 카드는 사용자별로 나뉘고, 사용자를 지우면 같이 지워진다.

CREATE TABLE users (
  id            integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  -- 앱 코드가 소문자·공백 제거한 값을 넣는다. 대소문자만 다른 중복 가입을 DB에서도 막는다.
  email         text NOT NULL CHECK (email = lower(btrim(email)) AND email <> ''),
  password_hash text NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX users_email_unique ON users (email);

CREATE TABLE sessions (
  -- 토큰 원문은 저장하지 않는다. DB가 유출돼도 그대로 로그인할 수 없게 SHA-256 값만 둔다.
  token_hash bytea PRIMARY KEY,
  user_id    integer NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL
);
CREATE INDEX sessions_user_idx ON sessions (user_id);

CREATE TABLE cards (
  id                integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id           integer NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  source            text NOT NULL CHECK (source IN ('manual', 'kitsu', 'jikan')),
  -- 직접 입력 카드는 NULL. 외부 작품은 반드시 있어야 한다.
  source_id         text CHECK ((source = 'manual') = (source_id IS NULL)),
  title_original    text NOT NULL CHECK (btrim(title_original) <> ''),
  title_english     text,
  title_korean      text,
  poster_url        text,
  local_poster_path text,
  year              integer,
  season            text,
  episodes          integer,
  synopsis          text,
  status            text NOT NULL DEFAULT 'completed' CHECK (status IN ('watching', 'completed', 'wishlist')),
  -- 0~5, 0.5 단위. 앱 검증이 뚫려도 DB가 한 번 더 막는다.
  rating            real CHECK (rating IS NULL OR (rating BETWEEN 0 AND 5 AND rating * 2 = floor(rating * 2))),
  one_line_review   text,
  watched_at        date,
  created_at        timestamptz NOT NULL,
  updated_at        timestamptz NOT NULL
);
-- 같은 사용자가 같은 외부 작품을 두 번 담지 못하게. NULL(직접 입력)끼리는 겹쳐도 된다.
CREATE UNIQUE INDEX cards_user_source_unique ON cards (user_id, source, source_id);
CREATE INDEX cards_user_created_idx ON cards (user_id, created_at DESC, id DESC);
