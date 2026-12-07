// Camada de banco: Postgres (DATABASE_URL, ex. Supabase) ou SQLite local (fallback).
// Toda query usa placeholders "?" — convertidos para $1, $2... no Postgres.
const fs = require('fs');
const path = require('path');

let mode = 'sqlite';
let pool = null;
let sqlite = null;

function init() {
  if (process.env.DATABASE_URL) {
    mode = 'postgres';
    const { Pool } = require('pg');
    pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
  } else {
    const { DatabaseSync } = require('node:sqlite');
    const dbPath = path.join(__dirname, '..', 'data', 'app.db');
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    sqlite = new DatabaseSync(dbPath);
    sqlite.exec('PRAGMA foreign_keys = ON');
    const schema = fs.readFileSync(path.join(__dirname, '..', 'db', 'schema.sqlite.sql'), 'utf8');
    sqlite.exec(schema);
  }
  return mode;
}

function pgSql(sql, params) {
  let i = 0;
  return sql.replace(/\?/g, () => '$' + (++i));
}

async function all(sql, params = []) {
  if (mode === 'postgres') {
    const r = await pool.query(pgSql(sql, params), params);
    return r.rows;
  }
  return sqlite.prepare(sql).all(...params);
}

async function get(sql, params = []) {
  const rows = await all(sql, params);
  return rows[0] || null;
}

async function run(sql, params = []) {
  if (mode === 'postgres') {
    const r = await pool.query(pgSql(sql, params), params);
    return { id: r.rows[0] ? r.rows[0].id : null, changes: r.rowCount };
  }
  const info = sqlite.prepare(sql).run(...params);
  return { id: Number(info.lastInsertRowid), changes: info.changes };
}

// INSERT ... RETURNING id funciona no Postgres; no SQLite devolvemos lastInsertRowid.
async function insert(sql, params = []) {
  if (mode === 'postgres') {
    const r = await pool.query(pgSql(sql, params), params);
    return r.rows[0] ? r.rows[0].id : null;
  }
  const info = sqlite.prepare(sql).run(...params);
  return Number(info.lastInsertRowid);
}

function parseJson(v, fallback) {
  if (v == null) return fallback;
  if (typeof v === 'object') return v;
  try { return JSON.parse(v); } catch { return fallback; }
}

function toJson(v) { return JSON.stringify(v ?? []); }

module.exports = { init, all, get, run, insert, parseJson, toJson, mode: () => mode };
