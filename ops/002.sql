ALTER TABLE decision ADD COLUMN IF NOT EXISTS request varchar NOT NULL DEFAULT 'legacy';
CREATE OR REPLACE FUNCTION immutable_event() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'archive is append only'; END; $$;
DROP TRIGGER IF EXISTS protect ON decision;
CREATE TRIGGER protect BEFORE UPDATE OR DELETE ON decision FOR EACH ROW EXECUTE FUNCTION immutable_event();
CREATE TABLE IF NOT EXISTS archive_migrations(version integer primary key);
INSERT INTO archive_migrations VALUES(2) ON CONFLICT DO NOTHING;
