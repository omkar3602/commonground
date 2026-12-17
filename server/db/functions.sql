-- These two changed the columns they return, which CREATE OR REPLACE can't do.
DROP FUNCTION IF EXISTS nearby(uuid, int, int);
DROP FUNCTION IF EXISTS event_people(uuid, uuid, int);

-- Rare interests say more about two people than common ones.
CREATE OR REPLACE FUNCTION refresh_weights() RETURNS void LANGUAGE sql AS $$
    UPDATE interests i
    SET weight = ln(1 + (SELECT count(*) FROM users)::real / (1 + c.n))
    FROM (SELECT i2.id, count(ui.user_id) AS n
          FROM interests i2 LEFT JOIN user_interests ui ON ui.interest_id = i2.id
          GROUP BY i2.id) c
    WHERE c.id = i.id;
$$;

CREATE OR REPLACE FUNCTION is_blocked(x uuid, y uuid) RETURNS boolean LANGUAGE sql STABLE AS $$
    SELECT EXISTS (SELECT 1 FROM blocks WHERE (blocker, blocked) IN ((x, y), (y, x)));
$$;

-- Interest score in 0..1 for each candidate: for each of the viewer's interests take the closest one
-- the other person has, weight it by rarity, and divide by the best score possible.
CREATE OR REPLACE FUNCTION score_people(viewer uuid, candidates uuid[])
RETURNS TABLE (user_id uuid, score real, shared jsonb) LANGUAGE sql STABLE AS $$
    WITH mine AS (
        SELECT i.id, i.name, i.weight FROM user_interests ui JOIN interests i ON i.id = ui.interest_id
        WHERE ui.user_id = viewer
    ), near AS MATERIALIZED (
        SELECT m.id, m.name, m.weight, s.b, s.sim FROM mine m JOIN interest_similarity s ON s.a = m.id
    ), best AS (
        SELECT DISTINCT ON (ui.user_id, n.id)
               ui.user_id, n.name AS mine, n.weight, n.sim, ui.interest_id AS theirs
        FROM unnest(candidates) c(id)
        JOIN user_interests ui ON ui.user_id = c.id
        JOIN near n ON n.b = ui.interest_id
        ORDER BY ui.user_id, n.id, n.sim DESC
    )
    SELECT b.user_id,
           (sum(b.sim * b.weight) / (SELECT nullif(sum(weight), 0) FROM mine))::real,
           jsonb_agg(jsonb_build_object('yours', b.mine, 'theirs', t.name) ORDER BY b.sim * b.weight DESC)
    FROM best b JOIN interests t ON t.id = b.theirs
    GROUP BY b.user_id;
$$;

-- People around the viewer. You only see others while you are visible yourself.
CREATE OR REPLACE FUNCTION nearby(viewer uuid, radius_m int DEFAULT 2000, max_rows int DEFAULT 30)
RETURNS TABLE (user_id uuid, name text, bio text, photo_id uuid, distance_m int, score real, shared jsonb)
LANGUAGE sql STABLE AS $$
    WITH me AS MATERIALIZED (
        SELECT * FROM presence WHERE presence.user_id = viewer AND expires_at > now()
    ), around AS MATERIALIZED (
        SELECT p.user_id,
               111195 * sqrt((p.lat - me.lat) ^ 2 + ((p.lng - me.lng) * cos(radians(me.lat))) ^ 2) AS d
        FROM me
        CROSS JOIN generate_series(me.cell_row - radius_m / 556 - 1, me.cell_row + radius_m / 556 + 1) r(cell_row)
        JOIN presence p ON p.cell_row = r.cell_row
            AND p.lng BETWEEN me.lng - radius_m / (111195 * cos(radians(me.lat)))
                          AND me.lng + radius_m / (111195 * cos(radians(me.lat)))
        WHERE p.expires_at > now() AND p.user_id <> viewer
    ), hidden AS (
        SELECT blocked AS id FROM blocks WHERE blocker = viewer
        UNION SELECT blocker FROM blocks WHERE blocked = viewer
    ), candidates AS MATERIALIZED (
        SELECT * FROM around WHERE d <= radius_m AND NOT EXISTS (SELECT 1 FROM hidden h WHERE h.id = around.user_id)
    ), ranked AS (
        SELECT s.user_id, c.d, s.score, s.shared
        FROM score_people(viewer, (SELECT array_agg(candidates.user_id) FROM candidates)) s
        JOIN candidates c USING (user_id)
        ORDER BY s.score / (1 + c.d / 2000) DESC, s.user_id
        LIMIT max_rows
    )
    SELECT u.id, u.name, u.bio, (SELECT ph.id FROM photos ph WHERE ph.user_id = u.id), (round(r.d / 500) * 500)::int, r.score, r.shared
    FROM ranked r JOIN users u ON u.id = r.user_id
    ORDER BY r.score / (1 + r.d / 2000) DESC, u.id;
$$;

-- Who at this event shares my interests. Members only, until the event ends.
CREATE OR REPLACE FUNCTION event_people(viewer uuid, ev uuid, max_rows int DEFAULT 30)
RETURNS TABLE (user_id uuid, name text, bio text, photo_id uuid, score real, shared jsonb) LANGUAGE sql STABLE AS $$
    SELECT u.id, u.name, u.bio, (SELECT ph.id FROM photos ph WHERE ph.user_id = u.id), s.score, s.shared
    FROM score_people(viewer, (
        SELECT array_agg(m.user_id) FROM event_members m JOIN events e ON e.id = m.event_id
        WHERE m.event_id = ev AND e.ends_at > now() AND m.user_id <> viewer AND NOT is_blocked(viewer, m.user_id)
          AND EXISTS (SELECT 1 FROM event_members me WHERE me.event_id = ev AND me.user_id = viewer))) s
    JOIN users u ON u.id = s.user_id
    ORDER BY s.score DESC, u.id LIMIT max_rows;
$$;

-- Returns the match id when the other person already waved, otherwise null.
-- The lock makes two people waving at the same moment end in exactly one match.
CREATE OR REPLACE FUNCTION wave(sender uuid, receiver uuid) RETURNS uuid LANGUAGE plpgsql AS $$
DECLARE m uuid;
BEGIN
    PERFORM pg_advisory_xact_lock(hashtextextended(least(sender, receiver)::text || greatest(sender, receiver)::text, 0));
    IF is_blocked(sender, receiver) THEN
        RAISE EXCEPTION 'not available' USING ERRCODE = 'P0002';
    END IF;
    -- Only people you can currently meet: visible near you, at your event, or who waved first.
    IF NOT EXISTS (SELECT 1 FROM waves WHERE from_user = receiver AND to_user = sender)
       AND NOT EXISTS (
           SELECT 1 FROM event_members a JOIN event_members b USING (event_id) JOIN events e ON e.id = a.event_id
           WHERE a.user_id = sender AND b.user_id = receiver AND e.ends_at > now())
       AND NOT EXISTS (
           SELECT 1 FROM presence a, presence b
           WHERE a.user_id = sender AND b.user_id = receiver AND a.expires_at > now() AND b.expires_at > now()
             AND 111195 * sqrt((a.lat - b.lat) ^ 2 + ((a.lng - b.lng) * cos(radians(a.lat))) ^ 2) <= 5000)
    THEN
        RAISE EXCEPTION 'not available' USING ERRCODE = 'P0002';
    END IF;
    INSERT INTO waves (from_user, to_user) VALUES (sender, receiver) ON CONFLICT DO NOTHING;
    IF EXISTS (SELECT 1 FROM waves WHERE from_user = receiver AND to_user = sender) THEN
        INSERT INTO matches (user_a, user_b) VALUES (least(sender, receiver), greatest(sender, receiver))
        ON CONFLICT DO NOTHING;
        SELECT id INTO m FROM matches WHERE user_a = least(sender, receiver) AND user_b = greatest(sender, receiver);
    END IF;
    RETURN m;
END $$;

-- Blocking also removes the chat and any waves, in both directions.
CREATE OR REPLACE FUNCTION block_user(me uuid, other uuid) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
    PERFORM pg_advisory_xact_lock(hashtextextended(least(me, other)::text || greatest(me, other)::text, 0));
    INSERT INTO blocks VALUES (me, other) ON CONFLICT DO NOTHING;
    DELETE FROM matches WHERE user_a = least(me, other) AND user_b = greatest(me, other);
    DELETE FROM waves WHERE (from_user, to_user) IN ((me, other), (other, me));
END $$;

CREATE OR REPLACE FUNCTION send_message(me uuid, m uuid, txt text) RETURNS bigint LANGUAGE plpgsql AS $$
DECLARE new_id bigint;
BEGIN
    INSERT INTO messages (match_id, sender, body)
    SELECT id, me, txt FROM matches WHERE id = m AND me IN (user_a, user_b) RETURNING id INTO new_id;
    IF new_id IS NULL THEN RAISE EXCEPTION 'not available' USING ERRCODE = 'P0002'; END IF;
    RETURN new_id;
END $$;
