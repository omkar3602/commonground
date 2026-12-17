-- Checks the matching and safety rules, then rolls everything back.
BEGIN;
DELETE FROM users;       -- only inside this transaction, so the checks start empty
DELETE FROM interests;
INSERT INTO users (id, name, token_hash, adult_confirmed_at)
SELECT ('00000000-0000-0000-0000-00000000000' || n)::uuid, 'u' || n, n::text::bytea, now() FROM generate_series(1, 6) n;
INSERT INTO interests (name) VALUES ('bouldering'), ('rock climbing'), ('music'), ('chess');
INSERT INTO interest_similarity SELECT id, id, 1 FROM interests;
INSERT INTO interest_similarity SELECT a.id, b.id, 0.7 FROM interests a, interests b
  WHERE (a.name, b.name) IN (('bouldering', 'rock climbing'), ('rock climbing', 'bouldering'));
INSERT INTO user_interests SELECT ('00000000-0000-0000-0000-00000000000' || v.u)::uuid, i.id
  FROM (VALUES (1,'bouldering'),(1,'music'),(2,'rock climbing'),(3,'music'),(4,'music'),(5,'music'),(6,'music')) v(u, n)
  JOIN interests i ON i.name = v.n;
SELECT refresh_weights();
-- 1-4 share an area, 5 is 100 km away, 6 has expired
INSERT INTO presence SELECT ('00000000-0000-0000-0000-00000000000' || n)::uuid, floor(lat / 0.005)::int, 0, lat, -74, now() + e
  FROM (VALUES (1,40.0025,interval '1 hour'),(2,40.0075,'1 hour'),(3,40.0025,'1 hour'),(4,40.0025,'1 hour'),(5,41.0025,'1 hour'),(6,40.0025,'-1 minute')) v(n, lat, e);
DO $$
DECLARE a uuid := '00000000-0000-0000-0000-000000000001'; b uuid := '00000000-0000-0000-0000-000000000002';
        c uuid := '00000000-0000-0000-0000-000000000003'; far uuid := '00000000-0000-0000-0000-000000000005'; m uuid;
BEGIN
  ASSERT (SELECT array_agg(name) FROM nearby(a)) = ARRAY['u2','u3','u4'], 'similar rare interest first; far and expired hidden';
  ASSERT (SELECT count(*) FROM nearby('00000000-0000-0000-0000-000000000006')) = 0, 'invisible people see nobody';
  ASSERT wave(a, b) IS NULL, 'one wave is not a match';
  m := wave(b, a);
  ASSERT m IS NOT NULL AND wave(a, b) = m, 'waves both ways make one match';
  ASSERT send_message(a, m, 'hi') > 0;
  BEGIN PERFORM send_message(c, m, 'hi'); ASSERT false, 'outsider wrote in a chat'; EXCEPTION WHEN no_data_found THEN END;
  BEGIN PERFORM wave(a, far); ASSERT false, 'waved at someone far away'; EXCEPTION WHEN no_data_found THEN END;
  PERFORM block_user(b, a);
  ASSERT NOT EXISTS (SELECT 1 FROM matches) AND NOT EXISTS (SELECT 1 FROM messages), 'block removes the chat';
  ASSERT (SELECT array_agg(name) FROM nearby(a)) = ARRAY['u3','u4'], 'block hides both ways';
  BEGIN PERFORM wave(a, b); ASSERT false, 'waved past a block'; EXCEPTION WHEN no_data_found THEN END;
END $$;
ROLLBACK;
\echo rules ok
