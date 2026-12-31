-- 컬렉션과 담긴 카드. 카드 하나를 여러 컬렉션에 담을 수 있다(다대다).

CREATE TABLE collections (
  id         integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id    integer NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  name       text NOT NULL CHECK (btrim(name) <> ''),
  created_at timestamptz NOT NULL
);
CREATE INDEX collections_user_idx ON collections (user_id, created_at DESC, id DESC);

CREATE TABLE collection_cards (
  collection_id integer NOT NULL REFERENCES collections (id) ON DELETE CASCADE,
  card_id       integer NOT NULL REFERENCES cards (id) ON DELETE CASCADE,
  position      integer NOT NULL,
  PRIMARY KEY (collection_id, card_id)
);
-- 카드를 지울 때 담긴 컬렉션을 빨리 찾는다.
CREATE INDEX collection_cards_card_idx ON collection_cards (card_id);
