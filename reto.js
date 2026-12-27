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
/* promedios de una lista de partidas; el KDA solo cuenta las que ya tienen detalle */
function resumen(l){
  const d = l.filter(x => x.length >= 12), suma = i => d.reduce((s, x) => s + x[i], 0), n = d.length, min = suma(10) / 60;
  return {g:l.length, w:l.reduce((s, x) => s + x[2], 0), n,
    kda:n ? (suma(4) + suma(6)) / Math.max(1, suma(5)) : null,
    k:n ? suma(4) / n : null, d:n ? suma(5) / n : null, a:n ? suma(6) / n : null,
    cs:n ? suma(7) / min : null, dmg:n ? suma(8) / min : null, vis:n ? suma(9) / n : null, penta:suma(11)};
}
const num = (v, dec = 1) => v == null ? '—' : v.toFixed(dec);
const wr = s => Math.round(s.w / s.g * 100) + '%';
function aplicarRoles(){
  players.forEach(p => {
    const r = rolesDe(p.id), c = champsDe(p.id);
    p._main = r.t ? r.lista[0][0] : '';
    p.role = p._main || 'sin datos';
    if (c.length) p.champions = c.slice(0, 3).map(x => x.n);
  });
}
function tablaStats(filas){
  return `<div class="tw"><table class="stats"><thead><tr><th></th><th>PJ</th><th>WR</th><th>KDA</th><th>K / D / A</th><th>CS/min</th><th>Daño/min</th><th>Visión</th></tr></thead><tbody>${filas.map(([n, s]) =>
    `<tr><td>${esc(n)}</td><td>${s.g}</td><td>${wr(s)}</td><td>${num(s.kda, 2)}</td><td>${num(s.k)} / ${num(s.d)} / ${num(s.a)}</td><td>${num(s.cs)}</td><td>${num(s.dmg, 0)}</td><td>${num(s.vis)}</td></tr>`).join('')}</tbody></table></div>`;
}
const abrirBase = openPlayer;
openPlayer = function(id){
  abrirBase(id);
  if (!juegos(id).length) return;
  $('#playerBody').insertAdjacentHTML('beforeend', `<h3>Campeones más jugados</h3>${tablaStats(champsDe(id).filter(c => c.g >= 10).slice(0, 10).map(c => [c.n, resumen(juegos(id).filter(x => x[0] === c.n))]))}`);
};
function destacados(){
  const l = players.map(p => ({p, s:resumen(juegos(p.id))})).filter(x => x.s.n >= 10);
  const fila = (t, p, v) => `<button onclick="openPlayer(${p.id})"><small>${t}</small><b>${esc(p.name)}</b><span class="hv num">${v}</span></button>`;
  const top = (t, f, fx, menor) => { const x = [...l].sort((a, b) => menor ? f(a.s) - f(b.s) : f(b.s) - f(a.s))[0];
    return x ? fila(t, x.p, fx(f(x.s))) : ''; };
  let html = top('Mejor KDA', s => s.kda, v => v.toFixed(2)) + top('Más asesinatos por partida', s => s.k, num)
    + top('Menos muertes por partida', s => s.d, num, true) + top('Más asistencias por partida', s => s.a, num)
    + top('Más CS por minuto', s => s.cs, num) + top('Más daño por minuto', s => s.dmg, v => num(v, 0))
    + top('Mejor visión por partida', s => s.vis, num) + top('Más pentakills', s => s.penta, v => v);
  let duo;
  players.forEach((a, i) => players.slice(i + 1).forEach(b => { const c = cruces(a.id, b.id);
    if (c.juntos >= 10 && (!duo || c.gj / c.juntos > duo.r)) duo = {a, b, r:c.gj / c.juntos, n:c.juntos}; }));
  if (duo) html += fila(`Mejor dúo, con ${esc(duo.b.name)} (${duo.n} partidas)`, duo.a, Math.round(duo.r * 100) + '%');
  let racha;
  players.forEach(p => {
    const l = Object.keys(SEASON.matches).sort().reverse().map(id => SEASON.matches[id][p.id]).filter(Boolean);
    let n = 0; while (n < l.length && l[n][2]) n++;
    if (n >= 3 && (!racha || n > racha.n)) racha = {p, n};
  });
  if (racha) html += fila('En racha ahora', racha.p, `${racha.n} victorias seguidas`);
  const hace7 = Date.now() - 7 * 864e5;
  const semana = players.map(p => { const antes = realHistory(p).filter(e => e.t <= hace7).pop();
    return {p, v:antes ? p._elo - antes.elo : 0}; }).sort((a, b) => b.v - a.v)[0];
  if (semana && semana.v > 0) html += fila('Jugador de la semana', semana.p, `+${semana.v} LP`);
  $('#highlights').insertAdjacentHTML('beforeend', html);
}
const quien = p => `<div class="pl"><img src="${icon(p.profileIconId)}" alt=""><div><b>${esc(p.name)}</b><small>${esc(rankText(p.tier, p.division, p.lp))}</small></div></div>`;
/* Saldo desde el inicio: si subiste, valor completo de cada liga; si bajaste, solo un tercio. */
function puntosDe(p, desde = p._base?.elo){
  if (desde == null) return 0;
  const t = acumulado(p._elo) - acumulado(desde);
  return Math.round(t < 0 ? t / 3 : t);
}
/* lunes 00:00 hora de Lima */
function inicioSemana(){
  const d = new Date(Date.now() - 5 * 36e5);
  d.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 6) % 7); d.setUTCHours(5, 0, 0, 0);
  return d.getTime();
}
function renderSemana(){
  const lunes = inicioSemana();
  const filas = players.map(p => { const h = realHistory(p);
    const base = h.filter(e => e.t <= lunes).pop() || h[0];
    return {p, pts:puntosDe(p, base ? base.elo : p._elo)}; }).sort((a, b) => b.pts - a.pts);
  $('#semBody').innerHTML = filas.map(({p, pts}, i) => `<tr><td class="num">${i + 1}</td><td>${quien(p)}</td><td class="num pts ${signClass(pts)}">${pts.toLocaleString('es-PE')}</td></tr>`).join('');
}
/* vista por rol en la clasificación */
function vistaRol(){
  const tabla = $('#tbody').closest('.tw'), caja = $('#vistaRol'), todos = roleFilter === 'ALL';
  tabla.style.display = todos ? '' : 'none';
  if (todos) { caja.innerHTML = ''; return; }
  const filas = players.map(p => { const l = juegos(p.id).filter(x => ROL[x[1]] === roleFilter); return {p, l, s:resumen(l)}; })
    .filter(x => x.s.g >= 10).sort((a, b) => b.s.w / b.s.g - a.s.w / a.s.g);
  const champs = l => [...new Set(l.map(x => x[0]))].map(n => ({n, s:resumen(l.filter(x => x[0] === n))}))
    .filter(c => c.s.g >= 10).sort((a, b) => b.s.g - a.s.g).slice(0, 4)
    .map(c => `<span class="chip"><img src="${champImg(c.n)}" alt="${esc(c.n)}" title="${esc(c.n)}"><small>${c.s.g} PJ<br>${wr(c.s)}</small></span>`).join('');
  caja.innerHTML = filas.length ? `<p class="note">Partidas de ${roleFilter} de la temporada (mínimo 10), ordenado por winrate.</p><div class="tw"><table><thead><tr><th>Jugador</th><th>PJ</th><th>V / D</th><th>Winrate</th><th>Derrotas</th><th>KDA</th><th>Campeones</th></tr></thead><tbody>${filas.map(({p, l, s}) =>
    `<tr onclick="openPlayer(${p.id})"><td>${quien(p)}</td><td>${s.g}</td><td>${s.w} / ${s.g - s.w}</td><td class="num pts">${wr(s)}</td><td>${100 - Math.round(s.w / s.g * 100)}%</td><td>${num(s.kda, 2)}</td><td>${champs(l)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="note">Nadie llega a 10 partidas en este rol.</p>';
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
  return c ? `https://ddragon.leagueoflegends.com/cdn/img/champion/splash/${champId(c)}_0.jpg` : ''; };
function detalleCruces(a, b){
  const ids = Object.keys(SEASON.matches).filter(id => SEASON.matches[id][a.id] && SEASON.matches[id][b.id]);
  const item = i => i ? `<img src="${champImg('Ahri').replace(/champion\/.*$/, `item/${i}.png`)}" alt="">` : '<i></i>';
  const icono = n => `<img src="${champImg(n)}" alt="${esc(n)}" title="${esc(n)}">`;
  const bloque = (titulo, mismo) => {
    const l = ids.filter(id => (SEASON.matches[id][a.id][3] === SEASON.matches[id][b.id][3]) === mismo)
      .sort((x, y) => (SEASON.duelos?.[y]?.t || 0) - (SEASON.duelos?.[x]?.t || 0) || y.localeCompare(x));
    if (!l.length) return `<h3>${titulo}</h3><p class="note">Sin partidas.</p>`;
    const filas = [a, b].map(p => { const g = l.map(id => SEASON.matches[id][p.id]); return [p.name, resumen(g)]; });
    const usados = p => { const c = {}; l.forEach(id => { const x = SEASON.matches[id][p.id]; c[x[0]] = c[x[0]] || [0, 0]; c[x[0]][0]++; c[x[0]][1] += x[2]; });
      return `<p class="usados"><b>${esc(p.name)}</b> ${Object.entries(c).sort((x, y) => y[1][0] - x[1][0]).map(([n, [g, w]]) => `<span class="chip">${icono(n)}<small>${g} PJ<br>${Math.round(w / g * 100)}%</small></span>`).join('')}</p>`; };
    const partida = id => {
      const x = SEASON.matches[id][a.id], y = SEASON.matches[id][b.id], d = SEASON.duelos?.[id];
      const mini = (p, r) => `<span class="lado">${icono(r[0])}<span><b>${esc(p.name)}</b> ${ROL[r[1]] || ''}<br>${r.length >= 12 ? `${r[4]}/${r[5]}/${r[6]} · ${r[7]} CS` : ''}</span></span>`;
      const fecha = d ? `${new Date(d.t).toLocaleDateString('es-PE')} · ${Math.floor(d.s / 60)} min` : 'Detalle pendiente';
      const equipo = t => `<div class="tw"><table class="stats"><thead><tr><th>${d.p.find(q => q[2] === t)?.[3] ? 'Victoria' : 'Derrota'}</th><th>KDA</th><th>CS</th><th>Daño</th><th>Oro</th><th>Objetos</th></tr></thead><tbody>${d.p.filter(q => q[2] === t).map(q =>
        `<tr class="${q[11] ? 'reto' : ''}"><td>${icono(q[1])} ${esc(q[0])}</td><td>${q[4]}/${q[5]}/${q[6]}</td><td>${q[7]}</td><td>${q[8].toLocaleString('es-PE')}</td><td>${(q[9] / 1000).toFixed(1)}k</td><td class="items">${q[10].map(item).join('')}</td></tr>`).join('')}</tbody></table></div>`;
      return `<details class="partida ${x[2] ? 'gano' : 'perdio'}"><summary><em>${mismo ? (x[2] ? 'Victoria' : 'Derrota') : `Ganó ${esc(x[2] ? a.name : b.name)}`}<small>${fecha}</small></em>${mini(a, x)}${mini(b, y)}</summary>${d ? equipo(100) + equipo(200) : '<p class="note">El marcador completo aparecerá tras la próxima corrida.</p>'}</details>`;
    };
    return `<h3>${titulo} (${l.length})</h3>${tablaStats(filas)}${usados(a)}${usados(b)}${l.map(partida).join('')}`;
  };
  return bloque('Como rivales', false) + bloque('En el mismo equipo', true);
}
function renderVs(){
  const a = byId(+$('#vsA').value), b = byId(+$('#vsB').value);
  if (!a || !b) return;
  if (a === b) { $('#vsBody').innerHTML = '<p class="note">Elige dos jugadores distintos.</p>'; return; }
  const c = cruces(a.id, b.id), pct = v => v.toFixed(0) + '%';
  const lado = (p, cls) => `<div class="vs-lado ${cls}" style="background-image:linear-gradient(transparent 30%,#000d),url('${arte(p)}')">
    <img src="${icon(p.profileIconId)}" alt=""><h3>${esc(p.name)}</h3><span>${esc(rankText(p.tier, p.division, p.lp))}</span></div>`;
  /* barra enfrentada: el largo de cada lado es su parte del total */
  const barra = (nombre, x, y, fx = v => v) => { const min = Math.min(x, y, 0), X = x - min, Y = y - min, t = X + Y || 1;
    return `<div class="vs-stat"><div><b class="${x > y ? 'gana' : ''}">${fx(x)}</b><span>${nombre}</span><b class="${y > x ? 'gana' : ''}">${fx(y)}</b></div>
    <div class="vs-barra"><i style="width:${X / t * 100}%"></i><i style="width:${Y / t * 100}%"></i></div></div>`; };
  const champs = p => champsDe(p.id).slice(0, 5).map(x => `<li><img src="${champImg(x.n)}" alt=""><div><span>${esc(x.n)}</span><div class="wr-mini"><i style="width:${x.w / x.g * 100}%"></i></div></div><em>${x.g} partidas<br>${pct(x.w / x.g * 100)}</em></li>`).join('') || '<li>Aún sin partidas cargadas</li>';
  $('#vsBody').innerHTML = `<div class="vs-duelo">${lado(a, 'izq')}<strong>VS</strong>${lado(b, 'der')}</div>
    <div class="vs-marcador"><b>${c.ga}</b><p>${c.contra ? `${c.contra} enfrentamientos en SoloQ` : 'Sin enfrentamientos registrados'}<small>${c.juntos ? `Juntos: ${c.juntos} partidas, ${pct(c.gj / c.juntos * 100)} ganadas` : 'No han jugado en el mismo equipo'}</small></p><b>${c.contra - c.ga}</b></div>
    ${barra('Elo', a._elo, b._elo, eloShort)}${barra('Puntos del reto', puntosDe(a), puntosDe(b))}${barra('LP en el reto', a._gain, b._gain, fmtSigned)}
    ${[['KDA', 'kda', 2], ['CS por minuto', 'cs', 1], ['Daño por minuto', 'dmg', 0]].map(([t, key, dec]) => { const x = resumen(juegos(a.id))[key], y = resumen(juegos(b.id))[key]; return x != null && y != null ? barra(t, x, y, v => v.toFixed(dec)) : ''; }).join('')}
    ${barra('Winrate temporada', a._wr, b._wr, pct)}${barra('Partidas', a._games, b._games)}
    <h3>Campeones de la temporada</h3><div class="vs-champs"><ul>${champs(a)}</ul><ul>${champs(b)}</ul></div>
    ${detalleCruces(a, b)}`;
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
  renderPuntos(); renderCampeones(); renderSemana(); vistaRol(); destacados();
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

$('#tbody').closest('.tw').insertAdjacentHTML('beforebegin', '<div id="vistaRol"></div>');
$('#roleSeg').addEventListener('click', () => setTimeout(vistaRol));
document.querySelector('main').insertAdjacentHTML('beforeend', `<section class="card"><h2>Premio semanal</h2>
  <p class="note">Puntos ganados desde el lunes. Se reinicia cada semana.</p>
  <div class="tw"><table><thead><tr><th>#</th><th>Jugador</th><th>Puntos</th></tr></thead><tbody id="semBody"></tbody></table></div></section>`);

/* Fin del reto y premio: rellena estas dos líneas para que aparezcan arriba */
const FIN = '2027-01-06T21:59:00-05:00';
const PREMIO = 'Cherri OWO';
if (FIN || PREMIO) {
  const ms = FIN ? new Date(FIN) - Date.now() : null;
  const resta = ms == null ? '' : ms > 0 ? `Quedan ${Math.floor(ms / 864e5)} días y ${Math.floor(ms / 36e5) % 24} h` : 'Reto terminado';
  document.querySelector('main').insertAdjacentHTML('afterbegin', `<section class="card"><h2>${resta}</h2><p>${esc(PREMIO)}</p></section>`);
}

/* ============ Mejores campeones ============ */
/* LP estimado de cada partida: se reparte el cambio real de elo entre dos mediciones */
function lpPorPartida(p){
  const out = new Map();
  if (!p._base) return out;
  const pts = [p._base, ...realHistory(p).filter(e => e.t > p._base.t), {t:Date.parse(p.lastSync) || Date.now(), elo:p._elo}];
  const g = juegos(p.id).filter(x => x.length >= 13);
  for (let i = 1; i < pts.length; i++) {
    const l = g.filter(x => x[12] * 1000 + x[10] * 1000 > pts[i - 1].t && x[12] * 1000 + x[10] * 1000 <= pts[i].t);
    if (!l.length) continue;
    const resto = (pts[i].elo - pts[i - 1].elo - 20 * l.reduce((s, x) => s + (x[2] ? 1 : -1), 0)) / l.length;
    l.forEach(x => out.set(x, (x[2] ? 20 : -20) + resto));
  }
  return out;
}
/* Puntaje = winrate ajustado por nº de partidas + elo/100 + LP promedio/2 */
function rankingCampeones(){
  const filas = [];
  players.forEach(p => {
    const lp = lpPorPartida(p), todas = juegos(p.id);
    champsDe(p.id).filter(c => c.g >= 10).forEach(c => {
      const l = todas.filter(x => x[0] === c.n), con = l.filter(x => lp.has(x));
      const total = con.length ? con.reduce((s, x) => s + lp.get(x), 0) : null;
      filas.push({p, n:c.n, s:resumen(l), lp:total,
        score:(c.w + 5) / (c.g + 10) * 100 + p._elo / 100 + (con.length ? total / con.length / 2 : 0)});
    });
  });
  return filas.sort((a, b) => b.score - a.score);
}
const splash = n => `https://ddragon.leagueoflegends.com/cdn/img/champion/splash/${champId(n)}_0.jpg`;
function renderCampeones(){
  const todos = rankingCampeones(), top = todos.slice(0, 20);
  const datos = f => `${wr(f.s)} WR · ${f.s.g} PJ · ${num(f.s.kda, 2)} KDA`;
  const lp = f => f.lp == null ? '' : `<span class="${f.lp >= 0 ? 'sube' : 'baja'}">${f.lp >= 0 ? '+' : ''}${Math.round(f.lp)} LP</span>`;
  const elo = p => esc(rankText(p.tier, p.division, p.lp));
  const carta = (f, i) => `<div class="campeon" onclick="openPlayer(${f.p.id})" style="background-image:linear-gradient(transparent 35%,#000e),url('${splash(f.n)}')">
    <strong>#${i + 1}</strong><h3>${esc(f.n)}</h3><b>${esc(f.p.name)}</b><small>${elo(f.p)}<br>${datos(f)} ${lp(f)}</small></div>`;
  const fila = (f, i) => `<li onclick="openPlayer(${f.p.id})"><em>${i}</em><img src="${champImg(f.n)}" alt=""><div><b>${esc(f.n)}</b><small>${esc(f.p.name)} · ${elo(f.p)}</small></div><span>${datos(f)} ${lp(f)}</span></li>`;
  const porJugador = players.map(p => todos.find(f => f.p.id === p.id)).filter(Boolean);
  $('#campBody').innerHTML = top.length ? `<div class="podio">${top.slice(0, 3).map(carta).join('')}</div>
    <ol class="lista-champs">${top.slice(3).map((f, i) => fila(f, i + 4)).join('')}</ol>
    <h3>El mejor de cada jugador</h3><ol class="lista-champs">${porJugador.map(f => fila(f, '★')).join('')}</ol>`
    : '<p class="note">Todavía no hay campeones con 10 partidas cargadas.</p>';
}
document.querySelector('main').insertAdjacentHTML('beforeend', `<section class="card"><h2>Mejores campeones</h2>
  <p class="note">Mínimo 10 partidas. Puntaje: winrate ajustado por cantidad de partidas, más elo del jugador, más LP promedio por partida. El LP por campeón es una estimación desde el inicio del reto.</p>
  <div id="campBody"></div></section>`);
