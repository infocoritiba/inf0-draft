// INFO DRAFT — frontend
// O SAVE É NO SERVIDOR (API / banco). O token fica só na sessão do navegador
// (sessionStorage) e NÃO é o save: fechar o navegador não apaga nada no servidor.
const $ = (s) => document.querySelector(s);
const app = $('#app');
const token = () => sessionStorage.getItem('id_token');
const S = { user: null, players: [], market: [], clubs: {}, squad2026: [], campaigns: [], careers: [], ranking: [], view: 'login', draft: null, career: null, careerTab: 'Visão geral' };
const FORMATIONS = {
  '4-3-3': ['GOL','LD','ZAG','ZAG','LE','VOL','MEI','MEI','ATA','ATA','ATA'],
  '4-4-2': ['GOL','LD','ZAG','ZAG','LE','VOL','VOL','MEI','MEI','ATA','ATA'],
  '4-2-3-1': ['GOL','LD','ZAG','ZAG','LE','VOL','VOL','MEI','MEI','MEI','ATA'],
  '3-5-2': ['GOL','ZAG','ZAG','ZAG','VOL','VOL','MEI','MEI','MEI','ATA','ATA'],
};
const LEVELS = { 1: { name: 'Fase 1 — Copa do Brasil', key: 'copa_brasil' }, 2: { name: 'Fase 2 — Sul-Americana', key: 'sulamericana' }, 3: { name: 'Fase 3 — Libertadores', key: 'libertadores' } };
const fmt = (n) => 'R$ ' + Number(n || 0).toLocaleString('pt-BR', { maximumFractionDigits: 0 });
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.remove('hidden'); setTimeout(() => t.classList.add('hidden'), 3500); }
async function api(path, opts = {}) {
  const r = await fetch(path, { ...opts, headers: { 'Content-Type': 'application/json', ...(token() ? { Authorization: 'Bearer ' + token() } : {}), ...(opts.headers || {}) } });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || 'Erro no servidor.');
  return data;
}
async function loadData() {
  const [p, m, c, s] = await Promise.all([api('/api/data/players'), api('/api/data/market'), api('/api/data/clubs'), api('/api/data/squad2026')]);
  S.players = p.players || p; S.market = m.market || m; S.clubs = c; S.squad2026 = s.squad || s;
}
async function refreshMine() {
  const [d, c, r] = await Promise.all([api('/api/draft/campaigns'), api('/api/careers'), api('/api/ranking')]);
  S.campaigns = d.campaigns; S.careers = c.careers; S.ranking = r.ranking;
}
function setUser(u, tok) { S.user = u; if (tok) sessionStorage.setItem('id_token', tok); $('#userChip').textContent = '👤 ' + u.username; $('#userChip').classList.remove('hidden'); $('#logoutBtn').classList.remove('hidden'); }
$('#logoutBtn').onclick = () => { sessionStorage.removeItem('id_token'); S.user = null; location.reload(); };

// ---------- LOGIN ----------
function renderLogin() {
  S.view = 'login';
  app.innerHTML = `<h1>INFO DRAFT</h1><p>O Draft definitivo do Coritiba — e o Modo Carreira de treinador. Crie sua conta e seu progresso fica salvo no servidor.</p>
  <div class="card"><h2>Entrar / Criar conta</h2>
  <label>Usuário</label><input id="lgUser" placeholder="ex: coxa1909" autocomplete="username">
  <label>Senha</label><input id="lgPass" type="password" placeholder="mínimo 6 caracteres" autocomplete="current-password">
  <label>Nome de exibição (só no cadastro)</label><input id="lgName" placeholder="ex: Professor Mig">
  <div class="grid2"><button class="btn" id="btnLogin" type="button">Entrar</button><button class="btn ghost" id="btnReg" type="button">Criar conta</button></div>
  <p class="small">Sua senha é guardada só como hash com sal, nunca em texto puro. Cada conta tem seus próprios saves.</p></div>`;
  $('#btnLogin').onclick = async () => { try { const d = await api('/api/auth/login', { method: 'POST', body: JSON.stringify({ username: $('#lgUser').value, password: $('#lgPass').value }) }); setUser(d.user, d.token); await boot(); } catch (e) { toast(e.message); } };
  $('#btnReg').onclick = async () => { try { const d = await api('/api/auth/register', { method: 'POST', body: JSON.stringify({ username: $('#lgUser').value, password: $('#lgPass').value, displayName: $('#lgName').value }) }); setUser(d.user, d.token); await boot(); toast('Conta criada! Bem-vindo ao Coxa.'); } catch (e) { toast(e.message); } };
}

// ---------- INÍCIO / SELETOR DE MODOS ----------
function renderHome() {
  S.view = 'home';
  app.innerHTML = `<h1>ESCOLHA O SEU<br>MODO DE JOGO</h1>
  <p>Olá, <b>${esc(S.user.username)}</b> — seu progresso fica salvo na sua conta.</p>
  <div class="grid2">
    <button class="card mode-card" id="goDraft" type="button"><span class="badge">MODO 1</span><h2>INFO DRAFT</h2><p>O draft histórico do Coritiba: 11 rodadas, pacotes de 5 jogadores, ${S.players.length} jogadores de 1909 a 2026 e a Copa em 3 níveis.</p></button>
    <button class="card mode-card" id="goCareer" type="button"><span class="badge gold">MODO 2</span><h2>MODO INFO</h2><p>Modo Carreira — Treinador do Coritiba: elenco real de 2026, mercado mundial, finanças, táticas e temporadas infinitas.</p></button>
  </div>
  <div class="card"><h2>Minhas campanhas (Draft)</h2>${S.campaigns.length ? S.campaigns.map((c) => `<div class="list-row"><span><b>${esc(c.name)}</b> — ${esc(c.formation)} · ${c.squad.length}/11 jogadores · ${esc(c.status)}</span><button class="btn small" data-resume-draft="${c.id}" type="button">Continuar</button></div>`).join('') : '<p>Nenhuma campanha ainda. Comece um draft!</p>'}</div>
  <div class="card"><h2>Minhas carreiras</h2>${S.careers.length ? S.careers.map((c) => `<div class="list-row"><span><b>${esc(c.name)}</b> — temporada ${c.season} · caixa ${fmt(c.cash)}</span><button class="btn small" data-resume-career="${c.id}" type="button">Continuar</button></div>`).join('') : '<p>Nenhuma carreira ainda.</p>'}</div>
  <div class="card"><h2>Ranking — mais campanhas</h2>${S.ranking.length ? S.ranking.map((r, i) => `<div class="list-row"><span>${i + 1}. ${esc(r.display_name || r.username)}</span><b>${r.campaigns} campanhas</b></div>`).join('') : '<p>Sem jogadores no ranking ainda.</p>'}</div>`;
  $('#goDraft').onclick = renderDraftSetup;
  $('#goCareer').onclick = renderCareerSetup;
  app.querySelectorAll('[data-resume-draft]').forEach((b) => b.onclick = () => { const c = S.campaigns.find((x) => x.id == b.dataset.resumeDraft); resumeDraft(c); });
  app.querySelectorAll('[data-resume-career]').forEach((b) => b.onclick = () => { S.career = S.careers.find((x) => x.id == b.dataset.resumeCareer); renderCareer(); });
}
function backHome() { renderHome(); }

// ---------- DRAFT ----------
function renderDraftSetup() {
  app.innerHTML = `<button class="btn ghost small" id="back" type="button">← Voltar</button>
  <h1>INFO DRAFT</h1><p>${S.players.length} jogadores históricos · 11 rodadas · pacotes de 5 · escolha 1 por rodada.</p>
  <div class="card"><label>Nome do seu time</label><input id="teamName" value="Coxa Histórico">
  <label>Formação inicial</label><select id="formation">${Object.keys(FORMATIONS).map((f) => `<option>${f}</option>`).join('')}</select>
  <button class="btn" id="startDraft" type="button">Jogar Draft</button></div>`;
  $('#back').onclick = backHome;
  $('#startDraft').onclick = async () => {
    const d = await api('/api/draft/campaigns', { method: 'POST', body: JSON.stringify({ name: $('#teamName').value || 'Coxa Histórico', formation: $('#formation').value, squad: [], history: [] }) });
    S.draft = { id: d.id, name: $('#teamName').value || 'Coxa Histórico', formation: $('#formation').value, squad: [], history: [], round: 0, level: 1 };
    await refreshMine(); renderDraftRound();
  };
}
function resumeDraft(c) { S.draft = { id: c.id, name: c.name, formation: c.formation, squad: c.squad || [], history: c.history || [], round: (c.squad || []).length, level: c.level || 1 }; renderDraftRound(); }
function neededSlot() { return FORMATIONS[S.draft.formation][S.draft.round]; }
function packFor(slot) {
  const used = new Set(S.draft.squad.map((p) => p.id));
  let pool = S.players.filter((p) => p.pos === slot && !used.has(p.id));
  if (pool.length < 5) pool = pool.concat(S.players.filter((p) => p.pos !== slot && !used.has(p.id) && (p.pos === 'MEI' || p.pos === 'ATA')));
  pool = [...new Set(pool)];
  return pool.sort(() => Math.random() - 0.5).slice(0, 5);
}
function renderDraftRound() {
  const d = S.draft;
  if (d.round >= 11) return renderCopa();
  const slot = neededSlot();
  const pack = packFor(slot);
  app.innerHTML = `<button class="btn ghost small" id="back" type="button">← Início</button>
  <h1>DRAFT — Rodada ${d.round + 1} de 11</h1><p>Time: <b>${esc(d.name)}</b> · Formação ${esc(d.formation)} · Vaga: <b>${slot}</b></p>
  <div class="bar"><i style="width:${(d.round / 11) * 100}%"></i></div>
  <h2>Escolha 1 jogador para ${slot}</h2>
  <div class="player-grid">${pack.map((p, i) => `<div class="pcard ${p.rarity === 'Lenda' ? 'gold' : ''} ${i === 4 ? 'center' : ''}" data-pick="${p.id}"><div class="ovr">${p.overall}</div><div class="pos">${p.pos}</div><div class="nm">${esc(p.name)}</div><div class="meta">${esc(p.nat)} · ${esc(p.decade)} · ${esc(p.rarity)}</div><div class="meta">${esc(p.note || '')}</div></div>`).join('')}</div>
  <h3>Seu time no campo</h3><div class="pitch">${pitchHtml(d.formation, d.squad)}</div>`;
  $('#back').onclick = backHome;
  app.querySelectorAll('[data-pick]').forEach((el) => el.onclick = async () => {
    const p = S.players.find((x) => x.id === el.dataset.pick);
    d.squad.push({ ...p, slot }); d.round++;
    await api('/api/draft/campaigns/' + d.id, { method: 'PUT', body: JSON.stringify({ squad: d.squad, formation: d.formation }) });
    toast(p.name + ' entrou para o time! Save guardado no servidor.');
    renderDraftRound();
  });
}
function pitchHtml(formation, squad) {
  const slots = FORMATIONS[formation];
  const rows = { GOL: [], DEF: [], MEI: [], ATA: [] };
  slots.forEach((s, i) => { const p = squad[i]; const key = s === 'GOL' ? 'GOL' : (s === 'ATA' ? 'ATA' : (s === 'MEI' || s === 'VOL' ? 'MEI' : 'DEF')); rows[key].push({ slot: s, p }); });
  return Object.values(rows).map((row) => `<div class="pitch-row">${row.map((x) => `<div class="slot"><b>${x.p ? esc(x.p.name) : x.slot}</b>${x.p ? x.p.overall + ' · ' + x.p.pos : 'vazio'}</div>`).join('')}</div>`).join('');
}

// ---------- COPA ----------
async function simMatch(homeName, awayName, homeOv, awayOv) {
  const r = await api('/api/match/simulate', { method: 'POST', body: JSON.stringify({ homeOverall: homeOv, awayOverall: awayOv, home: true }) });
  return { home: homeName, away: awayName, hg: r.homeGoals, ag: r.awayGoals };
}
async function renderCopa() {
  const d = S.draft;
  const level = LEVELS[d.level] || LEVELS[1];
  const clubs = (S.clubs[level.key] || []).slice(0, 15);
  const teamOv = Math.round(d.squad.reduce((a, p) => a + p.overall, 0) / Math.max(1, d.squad.length));
  app.innerHTML = `<h1>COPA — ${esc(level.name)}</h1><p>Time: <b>${esc(d.name)}</b> · Overall ${teamOv} · Formação ${esc(d.formation)}</p>
  <div class="card"><h2>Final</h2><p>Para subir de nível, vença a final por ao menos 1 gol no tempo normal. Título nos pênaltis dá a taça, mas exige revanche.</p>
  <label>Adversário da final</label><select id="opp">${clubs.map((c) => `<option>${esc(c)}</option>`).join('')}</select>
  <button class="btn" id="playFinal" type="button">Jogar a final</button>
  <div id="result"></div></div>
  <button class="btn ghost" id="back" type="button">Voltar ao início</button>`;
  $('#back').onclick = backHome;
  $('#playFinal').onclick = async () => {
    const opp = $('#opp').value;
    const m = await simMatch(d.name, opp, teamOv, 78);
    const won = m.hg > m.ag; const byOne = won && (m.hg - m.ag) >= 1;
    d.history.push({ match: `${m.home} ${m.hg} x ${m.ag} ${m.away}`, level: d.level, champion: won });
    let msg = `<h2>${m.home} ${m.hg} x ${m.ag} ${m.away}</h2>`;
    if (byOne) { d.level = Math.min(3, d.level + 1); msg += `<p>🏆 CAMPEÃO! Você subiu para o nível ${d.level} (${esc((LEVELS[d.level] || {}).name || '')}).</p>`; }
    else if (won) { msg += `<p>🏆 Campeão nos pênaltis! A taça é sua, mas para subir de nível jogue a revanche e vença no tempo normal.</p>`; }
    else { msg += `<p>Derrota na final. Tente de novo — seu time continua salvo.</p>`; }
    $('#result').innerHTML = msg;
    await api('/api/draft/campaigns/' + d.id, { method: 'PUT', body: JSON.stringify({ squad: d.squad, history: d.history, level: d.level, status: 'copa' }) });
    await refreshMine();
  };
}

// ---------- CARREIRA ----------
function careerSquad() {
  const base = [...S.squad2026];
  const byPos = (pos) => S.players.filter((p) => p.pos === pos).sort((a, b) => b.overall - a.overall);
  const need = { GOL: 2, ZAG: 4, LD: 2, LE: 2, VOL: 3, MEI: 3, ATA: 4 };
  Object.entries(need).forEach(([pos, n]) => { const have = base.filter((p) => p.pos === pos).length; byPos(pos).slice(0, Math.max(0, n - have)).forEach((p) => base.push({ id: p.id, name: p.name, pos: p.pos, overall: p.overall, nat: p.nat, age: 28, value_eur: 1000000, wage_eur: 10000, contract_until: 2027 })); });
  return base;
}
function renderCareerSetup() {
  app.innerHTML = `<button class="btn ghost small" id="back" type="button">← Voltar</button>
  <h1>MODO INFO — CARREIRA</h1><p>Treinador do Coritiba. Elenco real de 2026, Brasileirão Série A, mercado mundial, finanças e temporadas infinitas.</p>
  <div class="card"><label>Nome da carreira</label><input id="cName" value="Carreira Coxa">
  <button class="btn" id="startCareer" type="button">Começar carreira</button>
  <p class="small">Valores de salários e finanças sem fonte pública são estimativas de jogo.</p></div>`;
  $('#back').onclick = backHome;
  $('#startCareer').onclick = async () => {
    const squad = careerSquad();
    const d = await api('/api/careers', { method: 'POST', body: JSON.stringify({ name: $('#cName').value || 'Carreira Coxa', squad, state: { round: 1, points: 0, news: [{ title: 'Você é o novo treinador do Coritiba!', text: 'A diretoria confia em você para levar o Coxa de volta ao topo.', date: new Date().toISOString() }] } }) });
    S.career = { id: d.id, name: $('#cName').value || 'Carreira Coxa', season: 2026, cash: 68000000, transfer_budget: 25000000, board_confidence: 65, squad, state: { round: 1, points: 0, news: [] } };
    await refreshMine(); renderCareer();
  };
}
const TABS = ['Visão geral', 'Elenco', 'Táticas', 'Calendário', 'Competições', 'Mercado', 'Finanças', 'Diretoria', 'Base', 'Notícias', 'Estatísticas', 'Histórico'];
async function saveCareer() { const c = S.career; await api('/api/careers/' + c.id, { method: 'PUT', body: JSON.stringify({ name: c.name, season: c.season, cash: c.cash, transfer_budget: c.transfer_budget, board_confidence: c.board_confidence, squad: c.squad, state: c.state }) }); }
function renderCareer() {
  const c = S.career; if (!c) return renderHome();
  const tab = S.careerTab;
  const ov = Math.round(c.squad.reduce((a, p) => a + (p.overall || 70), 0) / Math.max(1, c.squad.length));
  let body = '';
  if (tab === 'Visão geral') body = `<div class="kpi"><div><b>${fmt(c.cash)}</b><span>Caixa</span></div><div><b>${fmt(c.transfer_budget)}</b><span>Orçamento de transferências</span></div><div><b>${ov}</b><span>Overall do elenco</span></div><div><b>${c.board_confidence}%</b><span>Confiança da diretoria</span></div></div>
  <div class="card"><h2>Próximo jogo</h2><p>Rodada ${c.state.round || 1} — Coritiba x ${esc((S.clubs.clubs || [])[((c.state.round || 1) % 19) + 1] || 'Palmeiras')} (Brasileirão Série A)</p><button class="btn" id="simNext" type="button">Simular partida</button><div id="simOut"></div></div>
  <div class="card"><h2>Últimas notícias</h2>${(c.state.news || []).slice(0, 3).map((n) => `<p><b>${esc(n.title)}</b> — ${esc(n.text)}</p>`).join('') || '<p>Sem notícias.</p>'}</div>`;
  else if (tab === 'Elenco') body = `<div class="player-grid">${c.squad.map((p) => `<div class="pcard"><div class="ovr">${p.overall}</div><div class="pos">${p.pos}</div><div class="nm">${esc(p.name)}</div><div class="meta">${esc(p.nat || '')} · ${p.age || ''} anos · contrato até ${p.contract_until || 2027}</div><div class="meta">Valor ${fmt(p.value_eur || 0)}</div></div>`).join('')}</div>`;
  else if (tab === 'Táticas') body = `<label>Formação</label><select id="tacForm">${Object.keys(FORMATIONS).map((f) => `<option ${c.state.formation === f ? 'selected' : ''}>${f}</option>`).join('')}</select><button class="btn" id="saveTac" type="button">Salvar formação</button><div class="pitch">${pitchHtml(c.state.formation || '4-3-3', c.squad.slice(0, 11))}</div>`;
  else if (tab === 'Calendário') body = `<table><tr><th>Rodada</th><th>Jogo</th><th>Competição</th></tr>${(S.clubs.clubs || []).slice(1, 10).map((cl, i) => `<tr><td>${i + 1}</td><td>Coritiba x ${esc(cl)}</td><td>Brasileirão</td></tr>`).join('')}</table>`;
  else if (tab === 'Competições') body = `<table><tr><th>#</th><th>Clube</th><th>Pts</th></tr>${(S.clubs.clubs || []).map((cl, i) => `<tr><td>${i + 1}</td><td>${esc(cl)}</td><td>${cl === 'Coritiba' ? (c.state.points || 0) : Math.max(0, 40 - i * 2)}</td></tr>`).join('')}</table><p class="small">Tabela ilustrativa da temporada — os pontos do Coritiba são os seus, os demais são simulados.</p>`;
  else if (tab === 'Mercado') body = `<label>Buscar no mercado mundial (${S.market.length} jogadores)</label><input id="mSearch" placeholder="Nome, clube ou posição..."><div id="mList"></div>`;
  else if (tab === 'Finanças') body = `<div class="kpi"><div><b>${fmt(c.cash)}</b><span>Caixa</span></div><div><b>${fmt(c.transfer_budget)}</b><span>Orçamento de transferências</span></div><div><b>${fmt(c.squad.reduce((a, p) => a + (p.wage_eur || 0), 0) * 4)}</b><span>Folha mensal (estimativa)</span></div><div><b>${fmt(12000000)}</b><span>Patrocínio / temporada (estimativa)</span></div></div><p>Valores sem fonte pública são estimativas de jogo.</p>`;
  else if (tab === 'Diretoria') body = `<p>Confiança da diretoria</p><div class="bar"><i style="width:${c.board_confidence}%"></i></div><p>${c.board_confidence}%</p><h3>Objetivos</h3><p>• Terminar entre os 10 primeiros do Brasileirão<br>• Vencer o Campeonato Paranaense<br>• Revelar 1 jogador da base<br>• Não estourar o orçamento</p>`;
  else if (tab === 'Base') body = `<div class="card"><h2>Olheiros</h2><p>Promessas da base aparecem aqui. Promova para o profissional.</p><button class="btn" id="scout" type="button">Buscar promessa</button><div id="youthOut"></div></div>`;
  else if (tab === 'Notícias') body = (c.state.news || []).map((n) => `<div class="card"><h3>${esc(n.title)}</h3><p>${esc(n.text)}</p></div>`).join('') || '<p>Sem notícias.</p>';
  else if (tab === 'Estatísticas') body = `<div class="kpi"><div><b>${c.squad.length}</b><span>Jogadores no elenco</span></div><div><b>${ov}</b><span>Overall médio</span></div><div><b>${c.state.points || 0}</b><span>Pontos no Brasileirão</span></div><div><b>${c.season}</b><span>Temporada</span></div></div>`;
  else if (tab === 'Histórico') body = `<p>Temporada ${c.season} em andamento. Títulos e campanhas ficam guardados na sua conta, no servidor.</p><button class="btn" id="nextSeason" type="button">Encerrar temporada e avançar</button>`;
  app.innerHTML = `<button class="btn ghost small" id="back" type="button">← Início</button>
  <h1>${esc(c.name)}</h1><p>Temporada ${c.season} · Caixa ${fmt(c.cash)} · Confiança ${c.board_confidence}%</p>
  <div class="tabs">${TABS.map((t) => `<button class="tab ${t === tab ? 'active' : ''}" data-tab="${t}" type="button">${t}</button>`).join('')}</div>${body}`;
  $('#back').onclick = backHome;
  app.querySelectorAll('[data-tab]').forEach((b) => b.onclick = () => { S.careerTab = b.dataset.tab; renderCareer(); });
  if (tab === 'Visão geral') $('#simNext').onclick = async () => {
    const opp = (S.clubs.clubs || [])[((c.state.round || 1) % 19) + 1] || 'Palmeiras';
    const m = await simMatch('Coritiba', opp, ov, 78);
    const pts = m.hg > m.ag ? 3 : (m.hg === m.ag ? 1 : 0);
    c.state.points = (c.state.points || 0) + pts; c.state.round = (c.state.round || 1) + 1;
    c.cash += 1200000; c.board_confidence = Math.max(0, Math.min(100, c.board_confidence + (pts === 3 ? 5 : pts === 1 ? 1 : -4)));
    c.state.news = [{ title: `Coritiba ${m.hg} x ${m.ag} ${opp}`, text: pts === 3 ? 'Vitória do Coxa! A torcida comemora.' : pts === 1 ? 'Empate no Couto Pereira.' : 'Derrota. A diretoria cobra reação.', date: new Date().toISOString() }, ...(c.state.news || [])].slice(0, 20);
    await saveCareer(); $('#simOut').innerHTML = `<h2>Coritiba ${m.hg} x ${m.ag} ${esc(opp)}</h2><p>+${pts} pontos · Bilheteria +R$ 1,2 mi</p>`; toast('Partida simulada e salva no servidor.');
  };
  if (tab === 'Táticas') $('#saveTac').onclick = async () => { c.state.formation = $('#tacForm').value; await saveCareer(); toast('Formação salva.'); renderCareer(); };
  if (tab === 'Mercado') {
    const draw = (q = '') => { const list = S.market.filter((p) => (p.name + p.club + p.pos).toLowerCase().includes(q.toLowerCase())).slice(0, 30); $('#mList').innerHTML = list.map((p) => `<div class="list-row"><span><b>${esc(p.name)}</b> (${p.pos} · ${p.overall}) — ${esc(p.club)} · ${fmt(p.value_eur)} · interesse ${p.interest}%</span><button class="btn small" data-buy="${p.id}" type="button">Comprar</button></div>`).join('') || '<p>Nenhum jogador encontrado.</p>';
      $('#mList').querySelectorAll('[data-buy]').forEach((b) => b.onclick = async () => { try { const r = await api('/api/careers/' + c.id + '/buy', { method: 'POST', body: JSON.stringify({ playerId: b.dataset.buy }) }); c.transfer_budget = r.transfer_budget; const pl = S.market.find((x) => x.id === b.dataset.buy); c.squad.push({ ...pl, contract_until: 2029 }); await refreshMine(); toast(pl.name + ' contratado!'); renderCareer(); } catch (e) { toast(e.message); } }); };
    $('#mSearch').oninput = (e) => draw(e.target.value); draw();
  }
  if (tab === 'Base') $('#scout').onclick = async () => { const names = ['Kauã Silva', 'Pedro Henrique', 'Lucas Ferreira', 'Gabriel Santos', 'João Vitor']; const y = { id: 'y' + Date.now(), name: names[Math.floor(Math.random() * names.length)], pos: ['ATA', 'MEI', 'VOL', 'ZAG'][Math.floor(Math.random() * 4)], overall: 58 + Math.floor(Math.random() * 10), nat: 'Brasil', age: 17, value_eur: 200000, wage_eur: 3000, contract_until: 2030 }; c.squad.push(y); c.state.news = [{ title: 'Promessa promovida da base!', text: `${y.name} (${y.pos}, ${y.overall}) subiu para o profissional.`, date: new Date().toISOString() }, ...(c.state.news || [])].slice(0, 20); await saveCareer(); $('#youthOut').innerHTML = `<p><b>${esc(y.name)}</b> — ${y.pos} · overall ${y.overall} · 17 anos. Já está no elenco!</p>`; };
  if (tab === 'Histórico') $('#nextSeason').onclick = async () => { c.season += 1; c.state.round = 1; c.state.points = 0; c.squad.forEach((p) => { p.age = (p.age || 28) + 1; }); await saveCareer(); toast('Temporada ' + c.season + ' começou!'); renderCareer(); };
}

// ---------- BOOT ----------
async function boot() {
  try {
    await loadData();
    if (token()) { const me = await api('/api/me'); setUser(me.user); await refreshMine(); renderHome(); }
    else renderLogin();
  } catch (e) { renderLogin(); }
  const sp = document.getElementById('splash'); if (sp) sp.remove();
}
boot();
