-- 100,000 simulated, visible people around one city (normal spread, about 5 km), 5 interests each out of 400.
-- Interest names and similarities are synthetic: this measures speed, not match quality.
SELECT setseed(0.42);
INSERT INTO interests (name) SELECT 'interest ' || n FROM generate_series(1, 400) n;
INSERT INTO interest_similarity SELECT id, id, 1 FROM interests;
INSERT INTO interest_similarity SELECT a.id, b.id, 0.7 FROM interests a JOIN interests b ON a.id <> b.id AND (a.id - 1) / 5 = (b.id - 1) / 5;
INSERT INTO users (name, token_hash, adult_confirmed_at) SELECT 'sim ' || n, sha256(n::text::bytea), now() FROM generate_series(1, 100000) n;
-- power() makes a few interests very common, as in real life
INSERT INTO user_interests SELECT u.id, 1 + floor(400 * power(random(), 2))::int FROM users u, generate_series(1, 5) ON CONFLICT DO NOTHING;
INSERT INTO presence
SELECT id, r, c, (r + 0.5) * 0.005, (c + 0.5) * w, now() + interval '4 hours'
FROM (SELECT id, r, 0.005 / cos(radians((r + 0.5) * 0.005)) AS w, floor(lng / (0.005 / cos(radians((r + 0.5) * 0.005))))::int AS c
      FROM (SELECT id, floor((40.73 + 0.045 * sqrt(-2 * ln(1 - x)) * cos(2 * pi() * y)) / 0.005)::int AS r,
                   -73.99 + 0.06 * sqrt(-2 * ln(1 - x)) * sin(2 * pi() * y) AS lng
            FROM (SELECT id, random() AS x, random() AS y FROM users) q) p) g;
SELECT refresh_weights();
CREATE TABLE sim_ids AS SELECT (row_number() OVER ())::int AS n, id FROM users;
CREATE UNIQUE INDEX ON sim_ids (n);
VACUUM ANALYZE;
