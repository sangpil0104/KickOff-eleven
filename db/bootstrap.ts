export const ROOM_SCHEMA = [
  `CREATE TABLE IF NOT EXISTS rooms (
    id TEXT PRIMARY KEY NOT NULL,
    title TEXT NOT NULL,
    host_token TEXT NOT NULL,
    guest_token TEXT,
    host_name TEXT NOT NULL,
    guest_name TEXT,
    host_club TEXT,
    guest_club TEXT,
    host_ready INTEGER DEFAULT 0 NOT NULL,
    guest_ready INTEGER DEFAULT 0 NOT NULL,
    status TEXT DEFAULT 'waiting' NOT NULL,
    host_seen INTEGER NOT NULL,
    guest_seen INTEGER,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    offer TEXT,
    answer TEXT,
    state TEXT,
    input TEXT
  )`,
  'CREATE INDEX IF NOT EXISTS rooms_updated_idx ON rooms (updated_at)',
];
