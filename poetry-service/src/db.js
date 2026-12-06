import Database from "better-sqlite3";

const db = new Database("poems.db");
db.pragma("journal_mode = WAL");

db.exec(`
  CREATE TABLE IF NOT EXISTS poems (
    id            TEXT PRIMARY KEY,
    author_id     TEXT NOT NULL,
    author        TEXT NOT NULL,
    title         TEXT NOT NULL,
    content       TEXT NOT NULL,
    status        TEXT NOT NULL DEFAULT 'pending',  -- pending | published | rejected
    reject_reason TEXT,
    created_at    TEXT NOT NULL,
    updated_at    TEXT NOT NULL
  )
`);

const now = () => new Date().toISOString();

export const getPoem = (id) =>
  db.prepare("SELECT * FROM poems WHERE id = ?").get(id);

export function createPoem({ id, authorId, author, title, content }) {
  const t = now();
  db.prepare(
    `INSERT INTO poems (id, author_id, author, title, content, status, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, 'pending', ?, ?)`
  ).run(id, authorId, author, title, content, t, t);
  return getPoem(id);
}

export const listPublished = () =>
  db.prepare("SELECT * FROM poems WHERE status = 'published' ORDER BY created_at DESC").all();

export const listByAuthor = (authorId) =>
  db
    .prepare("SELECT * FROM poems WHERE author_id = ? ORDER BY created_at DESC")
    .all(authorId);

export function updateStatus(id, status, reason = null) {
  const r = db
    .prepare("UPDATE poems SET status = ?, reject_reason = ?, updated_at = ? WHERE id = ?")
    .run(status, reason, now(), id);
  return r.changes > 0;
}

export function statsByAuthor(authorId) {
  const stats = { total: 0, pending: 0, published: 0, rejected: 0 };
  const rows = db
    .prepare("SELECT status, COUNT(*) AS n FROM poems WHERE author_id = ? GROUP BY status")
    .all(authorId);
  for (const { status, n } of rows) {
    stats[status] = n;
    stats.total += n;
  }
  return stats;
}