/* Tabla de puntos, roles reales y cara a cara. Usa las globales de index.html */
const PESOS = [['Hierro',1],['Bronce',2],['Plata',4],['Oro',7],['Platino',11],['Esmeralda',17],['Diamante',26]];
const pesoMaster = k => 40 + 11 * k + k * k;   // Maestro: 40, 52, 66, 82… cada 200 LP
/* puntos acumulados desde Hierro IV; la tabla usa la diferencia entre hoy y el inicio */
function acumulado(elo){
  let t = 0;
  PESOS.forEach(([, w], i) => t += Math.max(0, Math.min(400, elo - i * 400)) * w);
  for (let lp = elo - 2800, k = 0; lp > 0; lp -= 200, k++) t += Math.min(200, lp) * pesoMaster(k);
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
function statsRol(id, rol){
  const l = juegos(id).filter(([, x]) => ROL[x] === rol);
  return {g:l.length, w:l.reduce((s, x) => s + x[2], 0)};
}
function aplicarRoles(){
  players.forEach(p => {
    const r = rolesDe(p.id);
    p._main = r.t ? r.lista[0][0] : '';
    p.role = r.t ? r.lista.map(([n]) => { const s = statsRol(p.id, n); return `${n} ${s.g} (${s.w}V ${s.g - s.w}D, ${Math.round(s.w / s.g * 100)}%)`; }).join(' | ') : 'roles por cargar';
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
const arte = p => { const c = champsDe(p.id)[0]?.n || (p.champions || [])[0];
  return c ? `https://ddragon.leagueoflegends.com/cdn/img/champion/splash/${c === 'FiddleSticks' ? 'Fiddlesticks' : champId(c)}_0.jpg` : ''; };
function renderVs(){
  const a = byId(+$('#vsA').value), b = byId(+$('#vsB').value);
  if (!a || !b) return;
  if (a === b) { $('#vsBody').innerHTML = '<p class="note">Elige dos jugadores distintos.</p>'; return; }
  const c = cruces(a.id, b.id), pct = v => v.toFixed(0) + '%';
  const lado = (p, cls) => `<div class="vs-lado ${cls}" style="background-image:linear-gradient(transparent 30%,#000d),url('${arte(p)}')">
    <img src="${icon(p.profileIconId)}" alt=""><h3>${esc(p.name)}</h3><span>${esc(rankText(p.tier, p.division, p.lp))}</span><small>${esc(p.role)}</small></div>`;
  /* barra enfrentada: el largo de cada lado es su parte del total */
  const barra = (nombre, x, y, fx = v => v) => { const min = Math.min(x, y, 0), X = x - min, Y = y - min, t = X + Y || 1;
    return `<div class="vs-stat"><div><b class="${x > y ? 'gana' : ''}">${fx(x)}</b><span>${nombre}</span><b class="${y > x ? 'gana' : ''}">${fx(y)}</b></div>
    <div class="vs-barra"><i style="width:${X / t * 100}%"></i><i style="width:${Y / t * 100}%"></i></div></div>`; };
  const champs = p => champsDe(p.id).slice(0, 5).map(x => `<li><img src="${champImg(x.n)}" alt=""><div><span>${esc(x.n)}</span><div class="wr-mini"><i style="width:${x.w / x.g * 100}%"></i></div></div><em>${x.g} partidas<br>${pct(x.w / x.g * 100)}</em></li>`).join('') || '<li>Aún sin partidas cargadas</li>';
  $('#vsBody').innerHTML = `<div class="vs-duelo">${lado(a, 'izq')}<strong>VS</strong>${lado(b, 'der')}</div>
    <div class="vs-marcador"><b>${c.ga}</b><p>${c.contra ? `${c.contra} enfrentamientos en SoloQ` : 'Sin enfrentamientos registrados'}<small>${c.juntos ? `Juntos: ${c.juntos} partidas, ${pct(c.gj / c.juntos * 100)} ganadas` : 'No han jugado en el mismo equipo'}</small></p><b>${c.contra - c.ga}</b></div>
    ${barra('Elo', a._elo, b._elo, eloShort)}${barra('Puntos del reto', puntosDe(a), puntosDe(b))}${barra('LP en el reto', a._gain, b._gain, fmtSigned)}
    ${barra('Winrate temporada', a._wr, b._wr, pct)}${barra('Partidas', a._games, b._games)}
    <div class="vs-champs"><ul>${champs(a)}</ul><ul>${champs(b)}</ul></div>`;
}

document.querySelector('main').insertAdjacentHTML('beforeend', `
<section class="card"><h2>Cara a cara</h2><p class="note" id="vsEstado"></p>
  <div class="tools"><select id="vsA" class="field" aria-label="Primer jugador"></select><select id="vsB" class="field" aria-label="Segundo jugador"></select></div>
  <div id="vsBody"></div></section>
<section class="card"><h2>Tabla por puntos</h2>
  <p class="note">Puntos por LP ganado desde el inicio, según la liga donde se ganó: ${PESOS.map(([n, w]) => `${n} ${w}`).join(', ')}, Maestro ${[0,1,2,3].map(pesoMaster).join(", ")}… (sube cada 200 LP). Si tu saldo de LP es negativo, solo resta un tercio.</p>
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
