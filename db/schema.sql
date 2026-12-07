-- INFO DRAFT — schema Postgres (Supabase / Render / Railway)
-- Rode com: psql "$DATABASE_URL" -f db/schema.sql
-- ou use `npm run migrate` (aplica este arquivo automaticamente).

CREATE TABLE IF NOT EXISTS users (
  id            SERIAL PRIMARY KEY,
  username      TEXT NOT NULL UNIQUE,
  display_name  TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS draft_campaigns (
  id          SERIAL PRIMARY KEY,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name        TEXT NOT NULL DEFAULT 'Coxa Histórico',
  formation   TEXT NOT NULL DEFAULT '4-3-3',
  level       INTEGER NOT NULL DEFAULT 1,
  status      TEXT NOT NULL DEFAULT 'draft', -- draft | copa | finished
  squad_json  JSONB NOT NULL DEFAULT '[]'::jsonb,
  history_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_campaigns_user ON draft_campaigns(user_id);

CREATE TABLE IF NOT EXISTS careers (
  id               SERIAL PRIMARY KEY,
  user_id          INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name             TEXT NOT NULL DEFAULT 'Carreira Coxa',
  season           INTEGER NOT NULL DEFAULT 2026,
  cash             NUMERIC NOT NULL DEFAULT 68000000,
  transfer_budget  NUMERIC NOT NULL DEFAULT 25000000,
  board_confidence INTEGER NOT NULL DEFAULT 65,
  squad_json       JSONB NOT NULL DEFAULT '[]'::jsonb,
  state_json       JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_careers_user ON careers(user_id);

-- Ranking: derivado dos saves (vitórias/títulos guardados em history_json/state_json).
-- Não há tabela separada: o endpoint /api/ranking agrega campanhas e carreiras.
