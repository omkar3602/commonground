-- Brings an existing database up to date. Safe to run every time.
SET client_min_messages = warning;
ALTER TABLE users ADD COLUMN IF NOT EXISTS links jsonb NOT NULL DEFAULT '{}';   -- shown only after both people wave
CREATE TABLE IF NOT EXISTS photos (
    id      uuid PRIMARY KEY DEFAULT gen_random_uuid(),   -- new on every upload, so an old address stops working
    user_id uuid NOT NULL UNIQUE REFERENCES users ON DELETE CASCADE,
    jpeg    bytea NOT NULL CHECK (length(jpeg) < 400000)
);
