/* Tabla de puntos, roles reales y cara a cara. Usa las globales de index.html */
const PESOS = [['Hierro',1],['Bronce',1],['Plata',5],['Oro',10],['Platino',15],['Esmeralda',20],['Diamante',25]];
const MASTER_PTS = 30, MASTER_EXTRA = 5;   // Maestro: 30 pts por LP y +5 cada 200 LP
/* puntos acumulados desde Hierro IV; la tabla usa la diferencia entre hoy y el inicio */
function acumulado(elo){
  let t = 0;
  PESOS.forEach(([, w], i) => t += Math.max(0, Math.min(400, elo - i * 400)) * w);
  for (let lp = elo - 2800, k = 0; lp > 0; lp -= 200, k++) t += Math.min(200, lp) * (MASTER_PTS + k * MASTER_EXTRA);
  return t;
}
const ROL = {TOP:'TOP', JUNGLE:'JGL', MIDDLE:'MID', BOTTOM:'ADC', UTILITY:'SUP'};
let SEASON = {matches:{}};

const juegos = id => Object.values(SEASON.matches).map(m => m[id]).filter(Boolean);
function champsDe(id){
  const c = {};
  juegos(id).forEach(([n, , w]) => { c[n] = c[n] || {n, g:0, w:0}; c[n].g++; c[n].w += w; });
  return Object.values(c).sort((a, b) => b.g - a.g);
}
function rolesDe(id){
  const r = {}; let t = 0;
  juegos(id).forEach(([, x]) => { if (ROL[x]) { r[ROL[x]] = (r[ROL[x]] || 0) + 1; t++; } });
  return {t, lista:Object.entries(r).sort((a, b) => b[1] - a[1])};
}
function aplicarRoles(){
  players.forEach(p => {
    const r = rolesDe(p.id);
    p._main = r.t ? r.lista[0][0] : '';
    p.role = r.t ? r.lista.map(([n, g]) => `${n} ${g}`).join(', ') : 'roles por cargar';
    const c = champsDe(p.id);
    if (c.length) p.champions = c.slice(0, 3).map(x => x.n);
  });
}

const quien = p => `<div class="pl"><img src="${icon(p.profileIconId)}" alt=""><div><b>${esc(p.name)}</b><small>${esc(p.role)} · ${esc(rankText(p.tier, p.division, p.lp))}</small></div></div>`;
/* Saldo desde el inicio: si subiste, valor completo de cada liga; si bajaste, solo un tercio. */
function puntosDe(p){
  if (!p._base) return 0;
  const t = acumulado(p._elo) - acumulado(p._base.elo);
  return Math.round(t < 0 ? t / 3 : t);
}
function renderPuntos(){
  const filas = players.map(p => ({p, pts:puntosDe(p)})).sort((a, b) => b.pts - a.pts);
  $('#ptsBody').innerHTML = filas.map(({p, pts}, i) => `<tr><td class="num">${i + 1}</td><td>${quien(p)}</td>
    <td class="num ${signClass(p._gain)}">${fmtSigned(p._gain)}</td><td class="num pts ${signClass(pts)}">${pts.toLocaleString('es-PE')}</td></tr>`).join('');
}

function cruces(a, b){
  const r = {juntos:0, gj:0, contra:0, ga:0};
  Object.values(SEASON.matches).forEach(m => {
    const x = m[a], y = m[b]; if (!x || !y) return;
    if (x[3] === y[3]) { r.juntos++; r.gj += x[2]; } else { r.contra++; r.ga += x[2]; }
  });
  return r;
}
function renderVs(){
  const a = byId(+$('#vsA').value), b = byId(+$('#vsB').value);
  if (!a || !b) return;
  if (a === b) { $('#vsBody').innerHTML = '<p class="note">Elige dos jugadores distintos.</p>'; return; }
  const c = cruces(a.id, b.id);
  const fila = (nombre, x, y, tx = x, ty = y) => `<div class="vs-row"><b class="${x != null && y != null && x > y ? 'gana' : ''}">${tx ?? '—'}</b><span>${nombre}</span><b class="${x != null && y != null && y > x ? 'gana' : ''}">${ty ?? '—'}</b></div>`;
  const pct = v => v == null ? '—' : v.toFixed(0) + '%';
  const champs = p => champsDe(p.id).slice(0, 8).map(x => `<li><img src="${champImg(x.n)}" alt=""><span>${esc(x.n)}</span><em>${x.g} partidas</em><b>${pct(x.w / x.g * 100)}</b></li>`).join('') || '<li>Aún sin partidas cargadas</li>';
  $('#vsBody').innerHTML = `<div class="vs-head">${quien(a)}${quien(b)}</div>
    ${fila('Elo', a._elo, b._elo, eloShort(a._elo), eloShort(b._elo))}
    ${fila('LP en el reto', a._gain, b._gain, fmtSigned(a._gain), fmtSigned(b._gain))}
    ${fila('Winrate temporada', a._wr, b._wr, pct(a._wr), pct(b._wr))}
    ${fila('Partidas', a._games, b._games)}
    ${fila('Partidas por rol', null, null, a.role, b.role)}
    <h3>Cuando se cruzaron en SoloQ</h3>
    <p>${c.contra ? `Rivales ${c.contra} veces: ${esc(a.name)} ganó ${c.ga} (${pct(c.ga / c.contra * 100)}) y ${esc(b.name)} ${c.contra - c.ga}.` : 'No se han enfrentado.'}
    ${c.juntos ? `En el mismo equipo ${c.juntos} veces, con ${pct(c.gj / c.juntos * 100)} de victorias.` : 'No han jugado en el mismo equipo.'}</p>
    <div class="vs-champs"><ul>${champs(a)}</ul><ul>${champs(b)}</ul></div>`;
}

document.querySelector('main').insertAdjacentHTML('beforeend', `
<section class="card"><h2>Cara a cara</h2><p class="note" id="vsEstado"></p>
  <div class="tools"><select id="vsA" class="field" aria-label="Primer jugador"></select><select id="vsB" class="field" aria-label="Segundo jugador"></select></div>
  <div id="vsBody"></div></section>
<section class="card"><h2>Tabla por puntos</h2>
  <p class="note">Puntos por LP ganado desde el inicio, según la liga donde se ganó: ${PESOS.map(([n, w]) => `${n} ${w}`).join(', ')}, Maestro ${MASTER_PTS} (+${MASTER_EXTRA} cada 200 LP). Si tu saldo de LP es negativo, solo resta un tercio.</p>
  <div class="tw"><table><thead><tr><th>#</th><th>Jugador</th><th>LP</th><th>Puntos</th></tr></thead><tbody id="ptsBody"></tbody></table></div></section>`);

const renderBase = renderAll;
function extras(){
  renderPuntos();
  const op = players.map(p => `<option value="${p.id}">${esc(p.name)}</option>`).join('');
  $('#vsA').innerHTML = $('#vsB').innerHTML = op;
  if (players[1]) $('#vsB').value = players[1].id;
  $('#vsEstado').textContent = SEASON.completo ? 'Todas las SoloQ de la temporada.' : 'El historial de la temporada todavía se está cargando; las cifras de campeones y cruces son parciales.';
  $('#vsA').onchange = $('#vsB').onchange = renderVs;
  renderVs();
};
renderAll = function(){
  renderBase(); extras();   // primero pinta lo que ya hay
  fetch('season.json?' + Date.now(), {cache:'no-store'}).then(r => r.ok ? r.json() : null).then(s => {
    if (!s) return;
    SEASON = s; aplicarRoles(); renderBase(); extras();
  }).catch(() => {});
};
