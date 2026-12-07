// INFO DRAFT — servidor (Express + Postgres/Supabase ou SQLite local)
// Serve o frontend em /public e a API em /api/*
// Auth: cadastro/login com bcrypt + JWT. Todo save é por usuário (user_id + JWT).
// dotenv é opcional (no Render/Railway as variáveis já vêm do ambiente).
try { require('dotenv').config(); } catch {}
const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const fs = require('fs');
const path = require('path');
const db = require('./db');

const app = express();
app.use(cors());
app.use(express.json({ limit: '2mb' }));
app.use(express.static(path.join(__dirname, '..', 'public')));

const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-troque-em-producao';
const mode = db.init();
console.log('Banco:', mode);

// ---------- dados do jogo (arquivos em /data) ----------
function loadJson(name) {
  return JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', name), 'utf8'));
}
const PLAYERS = loadJson('players.json');
const SQUAD2026 = loadJson('squad2026.json');
const MARKET = loadJson('market.json');
const CLUBS = loadJson('clubs.json');

// ---------- auth ----------
function sign(user) {
  return jwt.sign({ id: user.id, username: user.username }, JWT_SECRET, { expiresIn: '7d' });
}
function auth(req, res, next) {
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Login necessário.' });
  try { req.user = jwt.verify(token, JWT_SECRET); next(); }
  catch { return res.status(401).json({ error: 'Sessão expirada. Entre de novo.' }); }
}

app.post('/api/auth/register', async (req, res) => {
  const { username, password, displayName } = req.body || {};
  if (!username || !password || username.length < 3) return res.status(400).json({ error: 'Usuário com ao menos 3 letras e senha são obrigatórios.' });
  if (password.length < 6) return res.status(400).json({ error: 'Senha com ao menos 6 caracteres.' });
  const clean = String(username).trim().toLowerCase().replace(/[^a-z0-9_.]/g, '');
  if (clean.length < 3) return res.status(400).json({ error: 'Usuário inválido. Use letras, números, ponto ou underline.' });
  const exists = await db.get('SELECT id FROM users WHERE username = ?', [clean]);
  if (exists) return res.status(409).json({ error: 'Esse usuário já existe. Escolha outro ou entre com sua senha.' });
  const hash = await bcrypt.hash(password, 10);
  const id = await db.insert('INSERT INTO users (username, display_name, password_hash) VALUES (?, ?, ?)', [clean, displayName || clean, hash]);
  const user = { id, username: clean };
  res.status(201).json({ token: sign(user), user });
});

app.post('/api/auth/login', async (req, res) => {
  const { username, password } = req.body || {};
  const user = await db.get('SELECT * FROM users WHERE username = ?', [String(username || '').trim().toLowerCase()]);
  if (!user) return res.status(401).json({ error: 'Usuário ou senha incorretos.' });
  const ok = await bcrypt.compare(password || '', user.password_hash);
  if (!ok) return res.status(401).json({ error: 'Usuário ou senha incorretos.' });
  res.json({ token: sign(user), user: { id: user.id, username: user.username } });
});

app.get('/api/me', auth, async (req, res) => {
  const user = await db.get('SELECT id, username, display_name, created_at FROM users WHERE id = ?', [req.user.id]);
  res.json({ user });
});

// ---------- dados públicos do jogo ----------
app.get('/api/data/players', (req, res) => res.json(PLAYERS));
app.get('/api/data/squad2026', (req, res) => res.json(SQUAD2026));
app.get('/api/data/market', (req, res) => res.json(MARKET));
app.get('/api/data/clubs', (req, res) => res.json(CLUBS));

// ---------- ranking (agrega saves de todos os usuários, sem expor senhas) ----------
app.get('/api/ranking', async (req, res) => {
  const rows = await db.all(
    `SELECT u.username, u.display_name, COUNT(c.id) AS campaigns
     FROM users u LEFT JOIN draft_campaigns c ON c.user_id = u.id
     GROUP BY u.id ORDER BY campaigns DESC LIMIT 20`);
  res.json({ ranking: rows });
});

// ---------- Draft: campanhas (isoladas por usuário) ----------
function campaignOut(r) {
  return { ...r, squad: db.parseJson(r.squad_json, []), history: db.parseJson(r.history_json, []) };
}
app.get('/api/draft/campaigns', auth, async (req, res) => {
  const rows = await db.all('SELECT * FROM draft_campaigns WHERE user_id = ? ORDER BY updated_at DESC', [req.user.id]);
  res.json({ campaigns: rows.map(campaignOut) });
});
app.post('/api/draft/campaigns', auth, async (req, res) => {
  const { name, formation, squad, history, level, status } = req.body || {};
  const id = await db.insert(
    'INSERT INTO draft_campaigns (user_id, name, formation, level, status, squad_json, history_json) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [req.user.id, name || 'Coxa Histórico', formation || '4-3-3', level || 1, status || 'draft', db.toJson(squad || []), db.toJson(history || [])]);
  res.status(201).json({ id });
});
app.put('/api/draft/campaigns/:id', auth, async (req, res) => {
  const cur = await db.get('SELECT * FROM draft_campaigns WHERE id = ? AND user_id = ?', [req.params.id, req.user.id]);
  if (!cur) return res.status(404).json({ error: 'Campanha não encontrada.' });
  const b = req.body || {};
  await db.run(
    'UPDATE draft_campaigns SET name=?, formation=?, level=?, status=?, squad_json=?, history_json=?, updated_at=CURRENT_TIMESTAMP WHERE id=? AND user_id=?',
    [b.name ?? cur.name, b.formation ?? cur.formation, b.level ?? cur.level, b.status ?? cur.status,
     db.toJson(b.squad ?? db.parseJson(cur.squad_json, [])), db.toJson(b.history ?? db.parseJson(cur.history_json, [])), req.params.id, req.user.id]);
  res.json({ ok: true });
});
app.delete('/api/draft/campaigns/:id', auth, async (req, res) => {
  await db.run('DELETE FROM draft_campaigns WHERE id = ? AND user_id = ?', [req.params.id, req.user.id]);
  res.json({ ok: true });
});

// ---------- Carreira ----------
function careerOut(r) {
  return { ...r, squad: db.parseJson(r.squad_json, []), state: db.parseJson(r.state_json, {}) };
}
app.get('/api/careers', auth, async (req, res) => {
  const rows = await db.all('SELECT * FROM careers WHERE user_id = ? ORDER BY updated_at DESC', [req.user.id]);
  res.json({ careers: rows.map(careerOut) });
});
app.post('/api/careers', auth, async (req, res) => {
  const { name, squad, state } = req.body || {};
  const id = await db.insert(
    'INSERT INTO careers (user_id, name, season, cash, transfer_budget, board_confidence, squad_json, state_json) VALUES (?, ?, 2026, 68000000, 25000000, 65, ?, ?)',
    [req.user.id, name || 'Carreira Coxa', db.toJson(squad || []), db.toJson(state || {})]);
  res.status(201).json({ id });
});
app.put('/api/careers/:id', auth, async (req, res) => {
  const cur = await db.get('SELECT * FROM careers WHERE id = ? AND user_id = ?', [req.params.id, req.user.id]);
  if (!cur) return res.status(404).json({ error: 'Carreira não encontrada.' });
  const b = req.body || {};
  await db.run(
    'UPDATE careers SET name=?, season=?, cash=?, transfer_budget=?, board_confidence=?, squad_json=?, state_json=?, updated_at=CURRENT_TIMESTAMP WHERE id=? AND user_id=?',
    [b.name ?? cur.name, b.season ?? cur.season, b.cash ?? cur.cash, b.transfer_budget ?? cur.transfer_budget,
     b.board_confidence ?? cur.board_confidence, db.toJson(b.squad ?? db.parseJson(cur.squad_json, [])),
     db.toJson(b.state ?? db.parseJson(cur.state_json, {})), req.params.id, req.user.id]);
  res.json({ ok: true });
});
app.delete('/api/careers/:id', auth, async (req, res) => {
  await db.run('DELETE FROM careers WHERE id = ? AND user_id = ?', [req.params.id, req.user.id]);
  res.json({ ok: true });
});

// Comprar jogador no mercado (validação no servidor: dinheiro + interesse)
app.post('/api/careers/:id/buy', auth, async (req, res) => {
  const cur = await db.get('SELECT * FROM careers WHERE id = ? AND user_id = ?', [req.params.id, req.user.id]);
  if (!cur) return res.status(404).json({ error: 'Carreira não encontrada.' });
  const player = (MARKET.market || []).find((p) => p.id === req.body.playerId);
  if (!player) return res.status(404).json({ error: 'Jogador não encontrado no mercado.' });
  const price = player.value_eur || 0;
  if (Number(cur.transfer_budget) < price) return res.status(400).json({ error: 'Orçamento de transferências insuficiente.' });
  if (Math.random() * 100 > (player.interest ?? 50)) return res.status(400).json({ error: `${player.name} recusou a proposta do Coritiba.` });
  const squad = db.parseJson(cur.squad_json, []);
  squad.push({ ...player, contract_until: 2029 });
  const state = db.parseJson(cur.state_json, {});
  state.news = [{ title: `${player.name} é do Coxa!`, text: `O Coritiba anunciou a contratação de ${player.name}, do ${player.club}.`, date: new Date().toISOString() }, ...(state.news || [])].slice(0, 20);
  await db.run('UPDATE careers SET transfer_budget=?, squad_json=?, state_json=?, updated_at=CURRENT_TIMESTAMP WHERE id=? AND user_id=?',
    [Number(cur.transfer_budget) - price, db.toJson(squad), db.toJson(state), req.params.id, req.user.id]);
  res.json({ ok: true, player, transfer_budget: Number(cur.transfer_budget) - price });
});

// Simulação de partida no servidor (overall, mando, moral e aleatoriedade — zebras acontecem)
app.post('/api/match/simulate', auth, (req, res) => {
  const { homeOverall = 75, awayOverall = 75, home = true } = req.body || {};
  const edge = (homeOverall - awayOverall) / 10 + (home ? 0.35 : 0);
  const lamH = Math.max(0.2, 1.35 + edge * 0.7);
  const lamA = Math.max(0.2, 1.35 - edge * 0.7);
  const pois = (l) => { let k = 0, p = Math.exp(-l), s = 1; while (s > p) { s *= Math.random(); k++; } return k - 1; };
  res.json({ homeGoals: pois(lamH), awayGoals: pois(lamA) });
});

app.get('/api/health', (req, res) => res.json({ ok: true, db: mode }));

// SPA fallback (rotas do frontend)
app.get('*', (req, res) => res.sendFile(path.join(__dirname, '..', 'public', 'index.html')));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`INFO DRAFT no ar em http://localhost:${PORT} (banco: ${mode})`));
