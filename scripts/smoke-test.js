// Teste de fumaça: sobe o servidor, cadastra 2 usuários, salva uma campanha
// para o usuário A, confirma que o usuário B NÃO vê, e que o save persiste
// depois de "recarregar" (nova requisição sem o token em memória).
// Uso: npm test   (precisa de `npm install` antes; usa SQLite local por padrão)
const { spawn } = require('child_process');
const http = require('http');

const PORT = 3456;
const BASE = `http://127.0.0.1:${PORT}`;
function req(method, path, body, token) {
  return new Promise((resolve, reject) => {
    const r = http.request(BASE + path, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) } }, (res) => {
      let d = ''; res.on('data', (c) => (d += c)); res.on('end', () => resolve({ status: res.statusCode, body: JSON.parse(d || '{}') }));
    });
    r.on('error', reject);
    if (body) r.write(JSON.stringify(body));
    r.end();
  });
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function main() {
  const srv = spawn(process.execPath, ['server/server.js'], { env: { ...process.env, PORT: String(PORT), JWT_SECRET: 'teste-local' }, stdio: 'pipe' });
  let out = ''; srv.stdout.on('data', (d) => (out += d));
  try {
    for (let i = 0; i < 40; i++) { try { const h = await req('GET', '/api/health'); if (h.body.ok) break; } catch {} await sleep(250); }
    const a = await req('POST', '/api/auth/register', { username: 'teste_a', password: 'senha123', displayName: 'Teste A' });
    const b = await req('POST', '/api/auth/register', { username: 'teste_b', password: 'senha123', displayName: 'Teste B' });
    if (!a.body.token || !b.body.token) throw new Error('Falha no cadastro/login: ' + JSON.stringify({ a: a.body, b: b.body }));
    console.log('✓ 2 usuários criados, login com JWT funciona');
    const wrong = await req('POST', '/api/auth/login', { username: 'teste_a', password: 'errada' });
    if (wrong.status !== 401) throw new Error('Senha errada deveria ser recusada');
    console.log('✓ senha errada recusada (401)');
    const camp = await req('POST', '/api/draft/campaigns', { name: 'Teste Coxa', formation: '4-3-3', squad: [{ id: 'alex', name: 'Alex', pos: 'MEI', overall: 96 }], history: [] }, a.body.token);
    if (!camp.body.id) throw new Error('Falha ao salvar campanha: ' + JSON.stringify(camp.body));
    console.log('✓ campanha salva para o usuário A (id', camp.body.id + ')');
    const listA = await req('GET', '/api/draft/campaigns', null, a.body.token);
    const listB = await req('GET', '/api/draft/campaigns', null, b.body.token);
    if (listA.body.campaigns.length !== 1) throw new Error('Usuário A deveria ver 1 campanha');
    if (listB.body.campaigns.length !== 0) throw new Error('ISOLAMENTO QUEBRADO: usuário B viu a campanha de A');
    console.log('✓ isolamento por usuário: B vê lista vazia');
    // "recarregar": nova sessão, login de novo, o save continua lá
    const loginAgain = await req('POST', '/api/auth/login', { username: 'teste_a', password: 'senha123' });
    const listA2 = await req('GET', '/api/draft/campaigns', null, loginAgain.body.token);
    if (listA2.body.campaigns.length !== 1 || listA2.body.campaigns[0].squad[0].name !== 'Alex') throw new Error('Save não persistiu após novo login');
    console.log('✓ save persiste após novo login (sobrevive a recarregar / trocar de aparelho)');
    const data = await req('GET', '/api/data/players');
    console.log('✓ dados do jogo: ' + (data.body.players || []).length + ' jogadores históricos no banco');
    console.log('\nTODOS OS TESTES PASSARAM');
  } finally { srv.kill(); }
}
main().catch((e) => { console.error('FALHOU:', e.message); process.exit(1); });
