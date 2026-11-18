CREATE TABLE carriers (
    code         TEXT PRIMARY KEY,
    display_name TEXT NOT NULL
);

CREATE TABLE shipments (
    id         BIGSERIAL PRIMARY KEY,
    carrier    TEXT NOT NULL REFERENCES carriers (code),
    tracking   TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
