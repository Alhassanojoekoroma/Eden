-- Keyword search over Paper.searchText uses case-insensitive substring matching.
-- A trigram GIN index makes those ILIKE '%token%' lookups index-backed instead of
-- a sequential scan, which is what keeps search responsive on a small database
-- instance (ERD spec section 5).
CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE INDEX IF NOT EXISTS "Paper_searchText_trgm_idx"
  ON "Paper" USING GIN ("searchText" gin_trgm_ops);

-- The retrieval layer scans ContentChunk title/content the same way.
CREATE INDEX IF NOT EXISTS "ContentChunk_title_trgm_idx"
  ON "ContentChunk" USING GIN ("title" gin_trgm_ops);

CREATE INDEX IF NOT EXISTS "ContentChunk_content_trgm_idx"
  ON "ContentChunk" USING GIN ("content" gin_trgm_ops);
