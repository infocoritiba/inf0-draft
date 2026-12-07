// Aplica o schema ao banco configurado (Postgres via DATABASE_URL ou SQLite local).
// Uso: npm run migrate
const fs = require('fs');
const path = require('path');

async function main() {
  if (process.env.DATABASE_URL) {
    const { Pool } = require('pg');
    const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
    const sql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
    await pool.query(sql);
    await pool.end();
    console.log('Schema Postgres aplicado.');
  } else {
    const { DatabaseSync } = require('node:sqlite');
    const dbPath = path.join(__dirname, '..', 'data', 'app.db');
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    const db = new DatabaseSync(dbPath);
    db.exec(fs.readFileSync(path.join(__dirname, 'schema.sqlite.sql'), 'utf8'));
    db.close();
    console.log('Schema SQLite aplicado em', dbPath);
  }
}
main().catch((e) => { console.error(e); process.exit(1); });
