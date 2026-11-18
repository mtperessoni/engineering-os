ALTER TABLE carriers ADD COLUMN enabled BOOLEAN NOT NULL;

INSERT INTO carriers (code, display_name, enabled) VALUES ('fastship', 'FastShip', true);
