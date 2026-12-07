// Mostra os dados do jogo carregados (não cria usuários).
// Uso: npm run seed
const fs = require('fs');
const path = require('path');
const players = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'players.json'), 'utf8'));
const market = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'market.json'), 'utf8'));
const squad = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'squad2026.json'), 'utf8'));
console.log('Jogadores históricos:', players.players.length, '(meta: 151 — complete data/players.json)');
console.log('Elenco 2026:', squad.squad.length, '(meta: 33 — complete data/squad2026.json)');
console.log('Mercado:', market.market.length, '(meta: 1.192 — complete data/market.json)');
