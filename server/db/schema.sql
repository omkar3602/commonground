-- CommonGround schema. No column anywhere holds an exact position: only a grid cell and its centre.
CREATE TABLE users (
    id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    name        text NOT NULL CHECK (length(name) BETWEEN 1 AND 40),
    bio         text NOT NULL DEFAULT '' CHECK (length(bio) <= 200),
    token_hash  bytea NOT NULL UNIQUE,
    adult_confirmed_at timestamptz NOT NULL,
    created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE interests (
    id    int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name  text NOT NULL UNIQUE CHECK (name = lower(trim(name)) AND length(name) BETWEEN 2 AND 40),
    weight real NOT NULL DEFAULT 1,  -- rarity: refreshed by refresh_weights()
    embedding bytea                  -- 384 float32, compared when a new interest appears
);

CREATE TABLE user_interests (
    user_id     uuid NOT NULL REFERENCES users ON DELETE CASCADE,
    interest_id int  NOT NULL REFERENCES interests ON DELETE CASCADE,
    PRIMARY KEY (user_id, interest_id)
);
CREATE INDEX ON user_interests (interest_id);

-- Pairs of interests with similar meaning, both directions, plus each interest with itself at 1.
-- Filled when an interest is first used, so matching needs no model call.
CREATE TABLE interest_similarity (
    a   int NOT NULL REFERENCES interests ON DELETE CASCADE,
    b   int NOT NULL REFERENCES interests ON DELETE CASCADE,
    sim real NOT NULL CHECK (sim > 0 AND sim <= 1),
    PRIMARY KEY (a, b)
);

CREATE TABLE events (
    id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    code       text NOT NULL UNIQUE,
    name       text NOT NULL CHECK (length(name) BETWEEN 1 AND 80),
    created_by uuid REFERENCES users ON DELETE SET NULL,
    ends_at    timestamptz NOT NULL
);

CREATE TABLE event_members (
    event_id uuid NOT NULL REFERENCES events ON DELETE CASCADE,
    user_id  uuid NOT NULL REFERENCES users ON DELETE CASCADE,
    PRIMARY KEY (event_id, user_id)
);

-- Short-lived, so UNLOGGED: losing it in a crash only makes people invisible.
CREATE UNLOGGED TABLE presence (
    user_id    uuid PRIMARY KEY REFERENCES users ON DELETE CASCADE,
    cell_row   int NOT NULL,
    cell_col   int NOT NULL,
    lat        double precision NOT NULL,   -- cell centre
    lng        double precision NOT NULL,   -- cell centre
    expires_at timestamptz NOT NULL CHECK (expires_at <= now() + interval '4 hours 1 minute')
);
CREATE INDEX ON presence (cell_row, lng);

CREATE TABLE waves (
    from_user  uuid NOT NULL REFERENCES users ON DELETE CASCADE,
    to_user    uuid NOT NULL REFERENCES users ON DELETE CASCADE,
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (from_user, to_user),
    CHECK (from_user <> to_user)
);
CREATE INDEX ON waves (to_user);

CREATE TABLE matches (
    id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_a     uuid NOT NULL REFERENCES users ON DELETE CASCADE,
    user_b     uuid NOT NULL REFERENCES users ON DELETE CASCADE,
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (user_a, user_b),
    CHECK (user_a < user_b)
);
CREATE INDEX ON matches (user_b);

CREATE TABLE messages (
    id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    match_id   uuid NOT NULL REFERENCES matches ON DELETE CASCADE,
    sender     uuid NOT NULL REFERENCES users ON DELETE CASCADE,
    body       text NOT NULL CHECK (length(body) BETWEEN 1 AND 2000),
    created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON messages (match_id, id);

CREATE TABLE blocks (
    blocker uuid NOT NULL REFERENCES users ON DELETE CASCADE,
    blocked uuid NOT NULL REFERENCES users ON DELETE CASCADE,
    PRIMARY KEY (blocker, blocked)
);
CREATE INDEX ON blocks (blocked);

-- Reports outlive the accounts involved.
CREATE TABLE reports (
    id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    reporter   uuid NOT NULL,
    reported   uuid NOT NULL,
    reason     text NOT NULL CHECK (length(reason) BETWEEN 1 AND 500),
    created_at timestamptz NOT NULL DEFAULT now()
);
