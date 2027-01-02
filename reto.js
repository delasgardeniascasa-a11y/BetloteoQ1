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

const INICIO = TEMP.inicio;   // inicio del reto: todo cuenta desde aquí, menos los enfrentamientos
const juegos = id => Object.values(SEASON.matches).map(m => m[id]).filter(x => x && x[12] >= INICIO);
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
/* elo en texto: liga y división; desde Maestro, los LP */
function eloTexto(e){
  if (e == null) return '—';
  if (e >= 2800) return `Maestro ${Math.round(e - 2800)} LP`;
  const t = ['Hierro','Bronce','Plata','Oro','Platino','Esmeralda','Diamante'][Math.max(0, Math.floor(e / 400))];
  return `${t} ${['IV','III','II','I'][Math.floor((Math.max(0, e) % 400) / 100)]}`;
}
/* rango de cada rival en ESA partida (x[15]); si aún no está, el último conocido */
const rangosDe = x => (x[14] || []).map((k, i) => x[15]?.[i] ?? SEASON.rivales?.[k]);
function eloRivales(l){
  const v = l.flatMap(rangosDe).filter(e => e >= 0);
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
}
function aplicarRoles(){
  players.forEach(p => {
    const r = rolesDe(p.id), c = champsDe(p.id);
    p._main = r.t ? r.lista[0][0] : '';
    p._riv = eloRivales(juegos(p.id));
    p.role = p._main || 'sin datos';
    if (c.length) p.champions = c.slice(0, 3).map(x => x.n);
  });
}
function tablaStats(filas){
  const max = Math.max(1, ...filas.map(([, x]) => x.dmg || 0));
  return `<div class="tw marco"><table class="stats"><thead><tr><th>Campeón</th><th>PJ</th><th>WR</th><th>KDA</th><th>K / D / A</th><th>CS/min</th><th>Daño/min</th><th>Visión</th></tr></thead><tbody>${filas.map(([n, x]) => {
    const pc = Math.round(x.w / x.g * 100);
    return `<tr><td><span class="cn"><img src="${champImg(n)}" alt="">${esc(nombreChamp(n))}</span></td><td>${x.g}</td><td><em class="pill ${pc >= 50 ? 'bien' : 'mal'}">${pc}%</em></td><td class="${x.kda >= 3 ? 'oro' : x.kda >= 2 ? 'up' : 'down'}">${num(x.kda, 2)}</td><td><span class="up">${num(x.k)}</span> / <span class="down">${num(x.d)}</span> / <span class="azul">${num(x.a)}</span></td><td>${num(x.cs)}</td><td>${num(x.dmg, 0)}<span class="mini"><i style="width:${(x.dmg || 0) / max * 100}%"></i></span></td><td>${num(x.vis)}</td></tr>`; }).join('')}</tbody></table></div>`;
}
const abrirBase = openPlayer;
openPlayer = function(id){
  abrirBase(id);
  if (!juegos(id).length) return;
  $('#playerBody').insertAdjacentHTML('beforeend', `<h3>Campeones más jugados del reto</h3>${tablaStats(champsDe(id).filter(c => c.g >= 10).slice(0, 10).map(c => [c.n, resumen(juegos(id).filter(x => x[0] === c.n))]))}`);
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
  players.forEach((a, i) => players.slice(i + 1).forEach(b => { const c = cruces(a.id, b.id, INICIO);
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
  caja.innerHTML = filas.length ? `<p class="note">Partidas de ${roleFilter} del reto (mínimo 10), ordenado por winrate.</p><div class="tw"><table><thead><tr><th>Jugador</th><th>PJ</th><th>V / D</th><th>Winrate</th><th>Derrotas</th><th>KDA</th><th>Campeones</th></tr></thead><tbody>${filas.map(({p, l, s}) =>
    `<tr onclick="openPlayer(${p.id})"><td>${quien(p)}</td><td>${s.g}</td><td>${s.w} / ${s.g - s.w}</td><td class="num pts">${wr(s)}</td><td>${100 - Math.round(s.w / s.g * 100)}%</td><td>${num(s.kda, 2)}</td><td>${champs(l)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="note">Nadie llega a 10 partidas en este rol.</p>';
}
/* Bono semanal: los 4 que más puntos ganaron en cada semana ya cerrada (lunes a domingo, hora de Lima) */
const BONOS = [500, 300, 200, 100];
function bonosSemanales(hasta = Date.now()){
  hasta = Math.min(hasta, Date.parse(FIN));
  const total = new Map(players.map(p => [p.id, 0])), semana = 7 * 864e5, semanas = [];
  const primer = TEMP.nueva ? TEMP.lunes : Date.UTC(2026, 9, 5, 5);   // lunes 5 de octubre, 00:00 en Lima
  for (let ini = primer; ini + semana <= hasta; ini += semana) {
    const ganadores = players.map(p => {
      const h = realHistory(p), a = h.filter(e => e.t <= ini).pop() || h[0], b = h.filter(e => e.t <= ini + semana).pop();
      const t = a && b ? acumulado(b.elo) - acumulado(a.elo) : 0;
      return {p, pts:Math.round(t < 0 ? t / 3 : t)};
    }).filter(x => x.pts > 0).sort((x, y) => y.pts - x.pts).slice(0, BONOS.length);
    ganadores.forEach((x, i) => total.set(x.p.id, total.get(x.p.id) + BONOS[i]));
    semanas.push({ini, fin:ini + 6 * 864e5, bonos:BONOS, ganadores});
  }
  /* última semana (lunes 4 al miércoles 6 de enero): bono doble, se paga al cerrar el reto */
  const cierre = Date.parse(FIN), lunes = Date.UTC(2027, 0, 4, 5);
  if (hasta >= cierre) {
    const dobles = BONOS.map(b => b * 2);
    const ganadores = players.map(p => {
      const h = realHistory(p), a = h.filter(e => e.t <= lunes).pop() || h[0], b = h.filter(e => e.t <= cierre + 864e5).pop();   // el historial ya viene cortado al cierre
      const t = a && b ? acumulado(b.elo) - acumulado(a.elo) : 0;
      return {p, pts:Math.round(t < 0 ? t / 3 : t)};
    }).filter(x => x.pts > 0).sort((x, y) => y.pts - x.pts).slice(0, dobles.length);
    ganadores.forEach((x, i) => total.set(x.p.id, total.get(x.p.id) + dobles[i]));
    semanas.push({ini:lunes, fin:cierre, bonos:dobles, ganadores});
  }
  return {total, semanas};
}
function renderHistorial(semanas){
  const dia = t => new Date(t).toLocaleDateString('es-PE', {day:'numeric', month:'short', timeZone:'America/Lima'});
  const sel = $('#selSem');
  const ver = () => {
    const g = semanas[sel.value]?.ganadores || [];
    $('#histSem').innerHTML = g.length ? g.map((x, i) => `<tr><td class="num">${i + 1}</td><td>${quien(x.p)}</td><td class="num">${x.pts.toLocaleString('es-PE')}</td><td class="num pts">+${semanas[sel.value].bonos[i]}</td></tr>`).join('')
      : '<tr><td colspan="4">Nadie sumó puntos esta semana.</td></tr>';
  };
  const previa = sel.value;
  sel.innerHTML = semanas.map(({ini, fin}, i) => `<option value="${i}">Semana ${i + 1}: ${dia(ini)} – ${dia(fin)}</option>`).reverse().join('');
  sel.value = previa || String(semanas.length - 1);
  sel.onchange = ver;
  ver();
}
function renderPuntos(){
  renderPers();
  const {total:bonos, semanas} = bonosSemanales();
  renderHistorial(semanas);
  const filas = players.map(p => ({p, b:bonos.get(p.id), r:puntosPorRendimiento(p), pts:puntosReto(p) + bonos.get(p.id) + puntosPorRendimiento(p)})).sort((a, b) => b.pts - a.pts);
  $('#ptsBody').innerHTML = filas.map(({p, b, r, pts}, i) => `<tr><td class="num">${i + 1}</td><td>${quien(p)}</td>
    <td class="num ${signClass(p._gain)}">${fmtSigned(p._gain)}</td><td class="num">+${b.toLocaleString('es-PE')}</td><td class="num ${signClass(r)}">${fmtSigned(r)}</td><td class="num pts ${signClass(pts)}">${pts.toLocaleString('es-PE')}</td></tr>`).join('');
}

function cruces(a, b, desde = 0){
  const r = {juntos:0, gj:0, contra:0, ga:0};
  Object.values(SEASON.matches).forEach(m => {
    const x = m[a], y = m[b]; if (!x || !y || (desde && !(x[12] >= desde))) return;
    if (x[3] === y[3]) { r.juntos++; r.gj += x[2]; } else { r.contra++; r.ga += x[2]; }
  });
  return r;
}
const arte = p => { const c = champsDe(p.id)[0]?.n || (p.champions || [])[0];
  return c ? fondos(c) : "url('')"; };
function detalleCruces(a, b){
  const ids = Object.keys(SEASON.matches).filter(id => SEASON.matches[id][a.id] && SEASON.matches[id][b.id]);
  const item = i => i ? `<img src="${champImg('Ahri').replace(/champion\/.*$/, `item/${i}.png`)}" alt="">` : '<i></i>';
  const icono = n => `<img src="${champImg(n)}" alt="${esc(nombreChamp(n))}" title="${esc(nombreChamp(n))}">`;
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
    return `<h3>${titulo} (${l.length})</h3>${tablaStats(filas)}${usados(a)}${usados(b)}<div data-tandas="10">${l.map(partida).join('')}</div>`;
  };
  return bloque('Como rivales', false) + bloque('En el mismo equipo', true);
}
function renderVs(){
  const a = byId(+$('#vsA').value), b = byId(+$('#vsB').value);
  if (!a || !b) return;
  if (a === b) { $('#vsBody').innerHTML = '<p class="note">Elige dos jugadores distintos.</p>'; return; }
  const c = cruces(a.id, b.id), pct = v => v.toFixed(0) + '%';
  const lado = (p, cls) => `<div class="vs-lado ${cls}" style="background-image:linear-gradient(transparent 30%,#000d),${arte(p)}">
    <img src="${icon(p.profileIconId)}" alt=""><h3>${esc(p.name)}</h3><span>${esc(rankText(p.tier, p.division, p.lp))}</span></div>`;
  /* barra enfrentada: el largo de cada lado es su parte del total */
  const barra = (nombre, x, y, fx = v => v) => { const min = Math.min(x, y, 0), X = x - min, Y = y - min, t = X + Y || 1;
    return `<div class="vs-stat"><div><b class="${x > y ? 'gana' : ''}">${fx(x)}</b><span>${nombre}</span><b class="${y > x ? 'gana' : ''}">${fx(y)}</b></div>
    <div class="vs-barra"><i style="width:${X / t * 100}%"></i><i style="width:${Y / t * 100}%"></i></div></div>`; };
  const champs = p => champsDe(p.id).slice(0, 5).map(x => `<li><img src="${champImg(x.n)}" alt=""><div><span>${esc(nombreChamp(x.n))}</span><div class="wr-mini"><i style="width:${x.w / x.g * 100}%"></i></div></div><em>${x.g} partidas<br>${pct(x.w / x.g * 100)}</em></li>`).join('') || '<li>Aún sin partidas cargadas</li>';
  $('#vsBody').innerHTML = `<div class="vs-duelo">${lado(a, 'izq')}<strong>VS</strong>${lado(b, 'der')}</div>
    <div class="vs-grid"><div class="vs-col"><div class="vs-marcador"><b>${c.ga}</b><p>${c.contra ? `${c.contra} enfrentamientos en SoloQ` : 'Sin enfrentamientos registrados'}<small>${c.juntos ? `Juntos: ${c.juntos} partidas, ${pct(c.gj / c.juntos * 100)} ganadas` : 'No han jugado en el mismo equipo'}</small></p><b>${c.contra - c.ga}</b></div>
    ${barra('Elo', a._elo, b._elo, eloShort)}${barra('Puntos del reto', puntosReto(a), puntosReto(b))}${barra('LP en el reto', a._gain, b._gain, fmtSigned)}
    ${[['KDA', 'kda', 2], ['CS por minuto', 'cs', 1], ['Daño por minuto', 'dmg', 0]].map(([t, key, dec]) => { const x = resumen(juegos(a.id))[key], y = resumen(juegos(b.id))[key]; return x != null && y != null ? barra(t, x, y, v => v.toFixed(dec)) : ''; }).join('')}
    ${(() => { const x = resumen(juegos(a.id)), y = resumen(juegos(b.id)); return x.g && y.g ? barra('Winrate del reto', x.w / x.g * 100, y.w / y.g * 100, pct) + barra('Partidas', x.g, y.g) : ''; })()}
    </div><div class="vs-col"><h3>Campeones del reto</h3><div class="vs-champs"><ul>${champs(a)}</ul><ul>${champs(b)}</ul></div>
    </div></div>
    ${detalleCruces(a, b)}`;
  $('#vsBody').closest('section').style.cssText = `--ca:${colorDe(a)};--cb:${colorDe(b)}`;
}

document.querySelector('main').insertAdjacentHTML('beforeend', `
<section class="card"><h2>Cara a cara</h2><p class="note" id="vsEstado"></p>
  <div class="tools"><select id="vsA" class="field" aria-label="Primer jugador"></select><select id="vsB" class="field" aria-label="Segundo jugador"></select></div>
  <div id="vsBody"></div></section>
<section class="card"><h2>Tabla por puntos</h2>
  <div class="tw"><table><thead><tr><th>#</th><th>Jugador</th><th>LP</th><th>Bono semanal</th><th>Rendimiento</th><th>Total</th></tr></thead><tbody id="ptsBody"></tbody></table></div>
  <h3>Historial semanal</h3>
  <p><select id="selSem" aria-label="Elegir semana" style="font:inherit;color:#111;background:#fff;border:1px solid #888;padding:6px 10px;border-radius:8px;max-width:100%"></select></p>
  <div class="tw"><table><thead><tr><th>#</th><th>Jugador</th><th>Puntos de la semana</th><th>Bono</th></tr></thead><tbody id="histSem"></tbody></table></div></section>`);

const renderBase = renderAll;
function extras(){
  renderPuntos(); renderCampeones(); renderSemana(); vistaRol(); destacados(); destacadosExtra();
  window.pintarDiario?.();
  window.pintarGala?.();
  window.pintarPartidas?.();
  const op = players.map(p => `<option value="${p.id}">${esc(p.name)}</option>`).join('');
  $('#vsA').innerHTML = $('#vsB').innerHTML = op;
  if (players[1]) $('#vsB').value = players[1].id;
  $('#vsEstado').textContent = TEMP.nueva ? 'Cifras de la temporada 2027.' : SEASON.completo ? 'Cifras del reto desde el 7 de octubre; los enfrentamientos incluyen toda la temporada.' : 'El historial del reto todavía se está cargando; las cifras de campeones y cruces son parciales.';
  $('#vsA').onchange = $('#vsB').onchange = renderVs;
  renderVs();
};
renderAll = function(){
  renderBase(); extras();   // primero pinta lo que ya hay
  fetch('season.json?' + Date.now(), {cache:'no-store'}).then(r => r.ok ? r.json() : null).then(s => {
    if (!s) return;
    SEASON = s; congelar(); aplicarRoles(); renderBase(); extras();
  }).catch(() => {});
};

$('#tbody').closest('.tw').insertAdjacentHTML('beforebegin', '<div id="vistaRol"></div>');
$('#roleSeg').addEventListener('click', () => setTimeout(vistaRol));
document.querySelector('main').insertAdjacentHTML('beforeend', `<section class="card"><h2>Premio semanal</h2>
  <p class="note">Puntos ganados desde el lunes. Se reinicia cada semana.</p>
  <div class="tw"><table><thead><tr><th>#</th><th>Jugador</th><th>Puntos</th></tr></thead><tbody id="semBody"></tbody></table></div></section>`);

/* Fin del reto y premio: rellena estas dos líneas para que aparezcan arriba */
const FIN = TEMP.fin;
const PREMIO = TEMP.nueva ? '' : 'Cherri OWO';
/* Al pasar la hora de cierre, todo queda como estaba: no cuentan las partidas empezadas después.
   De cada jugador se toma su última medición antes de volver a jugar (como máximo un día después del cierre). */
function congelar(){
  if (TEMP.nueva) {   // temporada nueva: fuera todo lo anterior
    Object.entries(SEASON.matches).forEach(([id, m]) => {
      Object.keys(m).forEach(k => { if (m[k][12] * 1000 < TEMP.corte) delete m[k]; });
      if (!Object.keys(m).length) delete SEASON.matches[id];
    });
    return;
  }
  const fin = Date.parse(FIN);
  if (!(Date.now() > fin)) return;
  players.forEach(p => {
    const nuevas = Object.values(SEASON.matches).map(m => m[p.id]).filter(x => x && x[12] * 1000 >= fin).map(x => x[12] * 1000);
    const corte = Math.min(fin + 864e5, ...nuevas);
    const h = (p.history || []).filter(e => Date.parse(e.run) <= corte).sort((a, b) => Date.parse(a.run) - Date.parse(b.run));
    const u = h[h.length - 1];
    if (!u) return;
    Object.assign(p, {tier:u.tier, division:u.division, lp:u.lp, wins:u.wins, losses:u.losses, history:h});
    delete p.recent;
  });
  Object.entries(SEASON.matches).forEach(([id, m]) => {
    Object.keys(m).forEach(k => { if (m[k][12] * 1000 >= fin) delete m[k]; });
    if (!Object.keys(m).length) delete SEASON.matches[id];
  });
}
if (!TEMP.nueva && (FIN || PREMIO)) {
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
    l.forEach(x => out.set(x, {lp:(x[2] ? 20 : -20) + resto, elo:pts[i - 1].elo}));   // elo del momento
  }
  return out;
}
/* ---- Bono de rendimiento: KDA, daño, CS y visión según línea y clase ---- */
/* clases según Data Dragon 16.24.1: al salir un campeón nuevo, agrégalo en "campeones" */
const CLASES = {"lineas":{"TOP":{"kda":30,"dano":35,"cs":30,"vision":5},"JGL":{"kda":40,"dano":25,"cs":15,"vision":20},"MID":{"kda":30,"dano":40,"cs":25,"vision":5},"ADC":{"kda":25,"dano":40,"cs":35,"vision":0},"SUP":{"kda":45,"dano":10,"cs":0,"vision":45}},"clases":{"Assassin":{"kda":40,"dano":60},"Mage":{"kda":35,"dano":65},"Marksman":{"kda":35,"dano":65},"Fighter":{"kda":50,"dano":50},"Tank":{"kda":80,"dano":20},"Support":{"kda":80,"dano":20}},"campeones":{"Aatrox":["Fighter"],"Ahri":["Mage","Assassin"],"Akali":["Assassin"],"Akshan":["Marksman","Assassin"],"Alistar":["Tank","Support"],"Ambessa":["Fighter","Assassin"],"Amumu":["Tank","Support"],"Anivia":["Mage"],"Annie":["Mage","Support"],"Aphelios":["Marksman"],"Ashe":["Marksman","Support"],"AurelionSol":["Mage"],"Aurora":["Mage","Assassin"],"Azir":["Mage","Marksman"],"Bard":["Support","Mage"],"Belveth":["Fighter"],"Blitzcrank":["Tank","Support"],"Brand":["Mage","Support"],"Braum":["Tank","Support"],"Briar":["Fighter","Assassin"],"Caitlyn":["Marksman"],"Camille":["Fighter","Assassin"],"Cassiopeia":["Mage"],"Chogath":["Tank","Mage"],"Corki":["Marksman","Mage"],"Darius":["Fighter","Tank"],"Diana":["Fighter","Assassin"],"DrMundo":["Tank","Fighter"],"Draven":["Marksman"],"Ekko":["Assassin","Mage"],"Elise":["Assassin","Mage"],"Evelynn":["Assassin","Mage"],"Ezreal":["Marksman","Mage"],"FiddleSticks":["Mage","Support"],"Fiora":["Fighter","Assassin"],"Fizz":["Assassin","Fighter"],"Galio":["Tank","Mage"],"Gangplank":["Fighter"],"Garen":["Fighter","Tank"],"Gnar":["Fighter","Tank"],"Gragas":["Fighter","Mage"],"Graves":["Marksman"],"Gwen":["Fighter"],"Hecarim":["Fighter","Tank"],"Heimerdinger":["Mage","Support"],"Hwei":["Mage","Support"],"Illaoi":["Fighter","Tank"],"Irelia":["Fighter","Assassin"],"Ivern":["Support","Mage"],"Janna":["Support","Mage"],"JarvanIV":["Fighter","Tank"],"Jax":["Fighter"],"Jayce":["Fighter","Marksman"],"Jhin":["Marksman","Mage"],"Jinx":["Marksman"],"KSante":["Tank","Fighter"],"Kaisa":["Marksman","Mage"],"Kalista":["Marksman"],"Karma":["Mage","Support"],"Karthus":["Mage"],"Kassadin":["Assassin","Mage"],"Katarina":["Assassin","Mage"],"Kayle":["Marksman","Mage"],"Kayn":["Fighter","Assassin"],"Kennen":["Mage"],"Khazix":["Assassin"],"Kindred":["Marksman"],"Kled":["Fighter"],"KogMaw":["Marksman","Mage"],"Leblanc":["Assassin","Mage"],"LeeSin":["Fighter","Assassin"],"Leona":["Tank","Support"],"Lillia":["Fighter","Mage"],"Lissandra":["Mage"],"Locke":["Assassin","Mage"],"Lucian":["Marksman","Assassin"],"Lulu":["Support","Mage"],"Lux":["Mage","Support"],"Malphite":["Tank","Mage"],"Malzahar":["Mage"],"Maokai":["Tank","Support"],"MasterYi":["Fighter","Assassin"],"Mel":["Mage","Support"],"Milio":["Support","Mage"],"MissFortune":["Marksman","Mage"],"MonkeyKing":["Fighter","Tank"],"Mordekaiser":["Fighter","Mage"],"Morgana":["Support","Mage"],"Naafiri":["Assassin","Fighter"],"Nami":["Support","Mage"],"Nasus":["Fighter","Tank"],"Nautilus":["Tank","Support"],"Neeko":["Mage","Support"],"Nidalee":["Assassin","Mage"],"Nilah":["Fighter","Assassin"],"Nocturne":["Fighter","Assassin"],"Nunu":["Tank","Mage"],"Olaf":["Fighter","Tank"],"Orianna":["Mage","Support"],"Ornn":["Tank"],"Pantheon":["Fighter","Assassin"],"Poppy":["Tank","Fighter"],"Pyke":["Support","Assassin"],"Qiyana":["Assassin"],"Quinn":["Marksman","Assassin"],"Rakan":["Support"],"Rammus":["Tank"],"RekSai":["Fighter","Tank"],"Rell":["Tank","Support"],"Renata":["Support","Mage"],"Renekton":["Fighter","Tank"],"Rengar":["Assassin","Fighter"],"Riven":["Fighter","Assassin"],"Rumble":["Fighter","Mage"],"Ryze":["Mage"],"Samira":["Marksman","Assassin"],"Sejuani":["Tank"],"Senna":["Support","Marksman"],"Seraphine":["Support","Mage"],"Sett":["Fighter","Tank"],"Shaco":["Assassin"],"Shen":["Tank"],"Shyvana":["Fighter","Tank"],"Singed":["Tank","Mage"],"Sion":["Tank","Fighter"],"Sivir":["Marksman"],"Skarner":["Tank","Fighter"],"Smolder":["Marksman","Mage"],"Sona":["Support","Mage"],"Soraka":["Support","Mage"],"Swain":["Mage","Support"],"Sylas":["Mage","Assassin"],"Syndra":["Mage"],"TahmKench":["Tank","Support"],"Taliyah":["Mage","Support"],"Talon":["Assassin"],"Taric":["Support","Tank"],"Teemo":["Marksman","Mage"],"Thresh":["Support","Tank"],"Tristana":["Marksman","Assassin"],"Trundle":["Fighter","Tank"],"Tryndamere":["Fighter","Assassin"],"TwistedFate":["Mage","Marksman"],"Twitch":["Marksman","Assassin"],"Udyr":["Fighter","Tank"],"Urgot":["Fighter","Tank"],"Varus":["Marksman","Mage"],"Vayne":["Marksman","Assassin"],"Veigar":["Mage"],"Velkoz":["Mage","Support"],"Vex":["Mage"],"Vi":["Fighter","Assassin"],"Viego":["Fighter","Assassin"],"Viktor":["Mage"],"Vladimir":["Mage","Fighter"],"Volibear":["Fighter","Tank"],"Warwick":["Fighter","Tank"],"Xayah":["Marksman"],"Xerath":["Mage","Support"],"XinZhao":["Fighter","Tank"],"Yasuo":["Fighter","Assassin"],"Yone":["Fighter","Assassin"],"Yorick":["Fighter","Tank"],"Yunara":["Marksman"],"Yuumi":["Support","Mage"],"Zaahen":["Fighter"],"Zac":["Tank","Fighter"],"Zed":["Assassin"],"Zeri":["Marksman"],"Ziggs":["Mage"],"Zilean":["Support","Mage"],"Zoe":["Mage"],"Zyra":["Mage","Support"]}};
const METRICAS = ['kda', 'dano', 'cs', 'vision'];
function metricas(x){
  const min = x[10] / 60;
  return {kda:(x[4] + x[6]) / Math.max(1, x[5]), dano:x[8] / min, cs:x[7] / min, vision:x[9] / min};
}
/* ---- Rendimiento: metas FIJAS por línea y clase (criterio propio, sin promedios de nadie) ----
   Puntos de cada dato = 10 × peso × ((valor / meta)² − 1): cumplir la meta vale 0, superarla suma
   cada vez más y quedar debajo resta. El KDA avanza de 0.2 en 0.2; el resto, de 5% en 5% de la meta. */
const METAS = {TOP:{kda:2.4, dano:750, cs:7, vision:0.7}, JGL:{kda:3.2, dano:650, cs:6.5, vision:1},
  MID:{kda:3, dano:800, cs:7, vision:0.8}, ADC:{kda:2.8, dano:850, cs:7.5, vision:0.7}, SUP:{kda:3.6, dano:350, cs:1.2, vision:2.4}};
/* cuánto sube o baja la meta de la línea según la clase del campeón */
const AJUSTE = {Tank:{kda:1.1, dano:0.75, cs:0.9, vision:1.1}, Fighter:{kda:0.9, dano:1, cs:1, vision:1},
  Assassin:{kda:1, dano:1.05, cs:1, vision:1}, Mage:{kda:1, dano:1.1, cs:1, vision:1},
  Marksman:{kda:1, dano:1.05, cs:1.05, vision:1}, Support:{kda:1.1, dano:0.8, cs:0.9, vision:1.1}};
/* puntos de un grupo de partidas del mismo campeón en la misma línea */
function puntosRendimiento(n, rol, l){
  const tags = CLASES.campeones[n], L = CLASES.lineas[rol], r = resumen(l);
  const media = f => tags.reduce((s, c) => s + f(c), 0) / tags.length;
  const valor = {kda:r.kda, dano:r.dmg, cs:r.cs, vision:l.reduce((s, x) => s + x[9], 0) / l.reduce((s, x) => s + x[10] / 60, 0)};
  const resto = 100 - L.cs - L.vision;
  const clase = {kda:resto * media(c => CLASES.clases[c].kda) / 100, dano:resto * media(c => CLASES.clases[c].dano) / 100, cs:L.cs, vision:L.vision};
  return METRICAS.reduce((total, i) => {
    const meta = METAS[rol][i] * media(c => AJUSTE[c][i]);
    const razon = i === 'kda' ? Math.floor(valor.kda * 5 + 1e-9) / 5 / meta : Math.floor(valor[i] / meta * 20 + 1e-9) / 20;
    return total + 10 * (L[i] + clase[i]) / 200 * (Math.min(2, razon) ** 2 - 1);
  }, 0);
}
/* si jugó el campeón en varias líneas, cada una pesa según sus partidas */
function bonoRendimiento(partidas){
  let total = 0, n = 0;
  Object.entries(ROL).forEach(([pos, rol]) => {
    const l = partidas.filter(x => x[1] === pos && x.length >= 12 && CLASES.campeones[x[0]]);
    if (l.length) { total += puntosRendimiento(l[0][0], rol, l) * l.length; n += l.length; }
  });
  return n ? total / n : 0;
}

/* ---- Rendimiento en la tabla por puntos: todas las partidas del reto, mismas metas ----
   En cada línea se compara lo conseguido con la suma de las metas de cada partida (según su campeón),
   así una sola partida rara no dispara el resultado. 100 puntos por unidad, tope ±1000, desde 20 partidas. */
function puntosPorRendimiento(p, hasta = Infinity){
  const todas = juegos(p.id).filter(x => !(x[12] * 1000 >= hasta) && x.length >= 12 && ROL[x[1]] && CLASES.campeones[x[0]]);
  if (todas.length < 20) return 0;
  let total = 0;
  Object.entries(ROL).forEach(([pos, rol]) => {
    const l = todas.filter(x => x[1] === pos);
    if (!l.length) return;
    const L = CLASES.lineas[rol], resto = 100 - L.cs - L.vision, suma = f => l.reduce((s, x) => s + f(x), 0);
    const media = (x, f) => CLASES.campeones[x[0]].reduce((s, c) => s + f(c), 0) / CLASES.campeones[x[0]].length;
    const meta = (x, i) => METAS[rol][i] * media(x, c => AJUSTE[c][i]);
    const min = x => x[10] / 60;
    const razon = {
      kda:suma(x => x[4] + x[6]) / Math.max(1, suma(x => x[5])) / (suma(x => meta(x, 'kda')) / l.length),
      dano:suma(x => x[8]) / suma(x => meta(x, 'dano') * min(x)),
      cs:suma(x => x[7]) / suma(x => meta(x, 'cs') * min(x)),
      vision:suma(x => x[9]) / suma(x => meta(x, 'vision') * min(x))};
    const peso = {kda:suma(x => resto * media(x, c => CLASES.clases[c].kda) / 100) / l.length,
      dano:suma(x => resto * media(x, c => CLASES.clases[c].dano) / 100) / l.length, cs:L.cs, vision:L.vision};
    total += l.length * METRICAS.reduce((s, i) => s + 10 * (L[i] + peso[i]) / 200 * (Math.min(2, razon[i]) ** 2 - 1), 0);
  });
  return Math.round(limitar(total / todas.length * 100, -1000, 1000));
}

/* ---- Dificultad: elo medio de los rivales menos el elo propio en esas partidas ----
   Desde Maestro 200 LP, enfrentar rivales más bajos pesa menos (la mitad desde 400 LP). */
const limitar = (v, a, b) => Math.min(b, Math.max(a, v));
function dificultad(partidas, lp){
  const g = partidas.filter(x => lp.has(x) && eloRivales([x]) != null);
  if (!g.length) return {d:0, n:0};
  const propio = g.reduce((s, x) => s + lp.get(x).elo, 0) / g.length;
  let d = eloRivales(g) - propio;
  if (d < 0) d *= 1 - 0.5 * limitar((propio - 3000) / 200, 0, 1);
  return {d, n:g.length};
}
/* ---- Valor de los rivales: sube por tramos de 5 LP, cada vez más rápido ---- */
function valorRival(e){
  e = Math.floor(Math.max(0, e) / 5) * 5;
  if (e >= 2800) { const k = (e - 2800) / 200; return 40 + 11 * k + k * k; }
  const B = [1,2,4,7,11,17,26,40], i = Math.floor(e / 400);
  return B[i] * Math.pow(B[i + 1] / B[i], (e % 400) / 400);
}
/* valor medio de los rivales de una partida; null si no hay rangos */
function valorPartida(x){
  const v = rangosDe(x).filter(e => e >= 0);
  return v.length ? v.reduce((a, e) => a + valorRival(e), 0) / v.length : null;
}
/* mejores campeones: valor medio de los rivales vencidos / 20 */
function extraVencidos(partidas){
  const v = partidas.filter(x => x[2]).map(valorPartida).filter(x => x != null);
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length / 20 : 0;
}
/* tabla por puntos: valor de tus rivales comparado con el tuyo, desde 20 partidas con rivales conocidos */
function puntosReto(p, hasta = Infinity){
  const pts = puntosDe(p), lp = lpPorPartida(p);
  const g = juegos(p.id).filter(x => !(x[12] * 1000 >= hasta) && lp.has(x) && valorPartida(x) != null);
  if (g.length < 20) return pts;
  let r = g.reduce((a, x) => a + valorPartida(x), 0) / g.reduce((a, x) => a + valorRival(lp.get(x).elo), 0);
  const propio = g.reduce((a, x) => a + lp.get(x).elo, 0) / g.length;
  if (r < 1) r = 1 - (1 - r) * (1 - 0.5 * limitar((propio - 3000) / 200, 0, 1));
  return Math.round(pts * (pts >= 0 ? r : 1 / r));   // en negativo, rivales fuertes restan menos
}

/* Puntaje = winrate ajustado + elo del momento de cada partida/100 + LP promedio/2
   + volumen + bono de rendimiento.
   Solo cuentan las partidas con elo conocido (desde el inicio del reto). */
function rankingCampeones(){
  const filas = [];
  players.forEach(p => {
    const lp = lpPorPartida(p), todas = juegos(p.id);
    champsDe(p.id).forEach(c => {
      const con = todas.filter(x => x[0] === c.n && lp.has(x));
      if (con.length < 10) return;
      const r = resumen(con), total = con.reduce((s, x) => s + lp.get(x).lp, 0), elo = con.reduce((s, x) => s + lp.get(x).elo, 0) / con.length;
      const {d} = dificultad(con, lp), f = limitar(d / 200, -1, 1), base = bonoRendimiento(con);
      const bono = base * (base >= 0 ? 1 + f : 1 - f);   // 50% por cada 100 de diferencia
      const extra = extraVencidos(con);
      const fic = limitar(40 - (r.g - 10) * 0.75, 25, 40); // ficticias: 40 con 10 partidas, baja hasta 25 desde 30
      const lpPts = total / (r.g + 2 * fic) / 2;
      const partes = [(r.w + fic) / (r.g + 2 * fic) * 100, 8 * Math.log10(r.g / 10), elo / 100, lpPts + bono + extra];
      filas.push({p, n:c.n, bono, extra, lpPts, partes, s:r, lp:total, elo, riv:eloRivales(con),
        score:partes.reduce((a, b) => a + b, 0)});
    });
  });
  return filas.sort((a, b) => b.score - a.score);
}
/* puesto que tenía cada campeón al empezar la semana (lunes 00:00, hora de Lima) */
function puestosAntes(){
  const d = new Date(Date.now() - 5 * 36e5);
  const lunes = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - (d.getUTCDay() + 6) % 7, 5) / 1000;
  const hoy = SEASON.matches;
  SEASON.matches = Object.fromEntries(Object.entries(hoy).filter(([, m]) => Object.values(m).some(x => x[12] < lunes)));
  try { return new Map(rankingCampeones().map((f, i) => [f.p.id + f.n, i + 1])); }
  finally { SEASON.matches = hoy; }
}
function movimiento(antes, f, puesto){
  if (!antes.size) return '';
  const a = antes.get(f.p.id + f.n);
  if (!a) return '<span class="mov sube">nuevo</span>';
  return a === puesto ? '' : `<span class="mov ${a > puesto ? 'sube' : 'baja'}">${a > puesto ? '▲' : '▼'} ${Math.abs(a - puesto)}</span>`;
}
/* panel "cómo puntúa": se abre al tocar un campeón */
let CAMP = [], campSel = null;
const claveCamp = f => `${f.p.id}|${f.n}`;
function fichaPuntos(f){
  const lista = [['Winrate ajustado', f.partes[0], `${wr(f.s)} real en ${f.s.g} partidas`, '#ffa366'],
    ['Partidas jugadas', f.partes[1], `${f.s.g} partidas con el campeón`, '#2fbf8f'],
    ['Elo de las partidas', f.partes[2], `${eloTexto(f.elo)} de media`, '#2e8bff'],
    ['LP ganados', f.lpPts, `${f.lp >= 0 ? '+' : ''}${Math.round(f.lp)} LP estimados`, '#c9ced6'],
    ['Rendimiento', f.bono, `KDA ${num(f.s.kda, 2)} · ${num(f.s.cs)} CS/min · ${num(f.s.dmg, 0)} daño/min`, '#b57bff'],
    ['Rivales vencidos', f.extra, f.riv == null ? 'sin datos de rivales' : `rivales de ${eloTexto(f.riv)} de media`, '#ffc14d']];
  const max = Math.max(1, ...lista.map(x => Math.abs(x[1])));
  return `<header style="background-image:linear-gradient(transparent 10%,#101010),${fondos(f.n)}"><div><h3>${esc(nombreChamp(f.n))}</h3><span>${esc(f.p.name)} · puesto ${CAMP.indexOf(f) + 1}</span></div><strong>${f.score.toFixed(1)}</strong></header>
    <ul>${lista.map(([t, v, det, c]) => `<li><span>${t}<small>${det}</small></span><b class="${v < 0 ? 'down' : ''}">${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(1)}</b><i><u style="width:${Math.abs(v) / max * 100}%;background:${v < 0 ? '#ff5d6c' : c}"></u></i></li>`).join('')}</ul>
    <button class="ver-perfil" onclick="openPlayer(${f.p.id})">Ver perfil de ${esc(f.p.name)}</button>`;
}
function marcarCampeon(){
  const f = CAMP.find(x => claveCamp(x) === campSel) || CAMP[0], panel = $('#campPanel');
  if (!f || !panel) return;
  campSel = claveCamp(f);
  panel.innerHTML = fichaPuntos(f);
  document.querySelectorAll('#campBody [data-camp]').forEach(e => e.classList.toggle('sel', CAMP[e.dataset.camp] === f));
}
function elegirCampeon(i){
  campSel = claveCamp(CAMP[i]);
  marcarCampeon();
  if (matchMedia('(max-width:900px)').matches) {   // en teléfono el panel se abre encima
    const d = $('#dlgPartida');
    d.innerHTML = `<header class="solo-cerrar"><button class="cerrar" aria-label="Cerrar">✕</button></header><div class="camp-panel">${fichaPuntos(CAMP[i])}</div>`;
    d.showModal();
  }
}
const splash = n => `https://ddragon.leagueoflegends.com/cdn/img/champion/splash/${champId(n)}_0.jpg`;
/* Data Dragon trae un arte antiguo de Fiddlesticks: se usa el de CommunityDragon y, si falla, el anterior */
const fondos = n => (champId(n) === 'Fiddlesticks' ? "url('https://cdn.communitydragon.org/latest/champion/9/splash-art')," : "") + `url('${splash(n)}')`;
function renderCampeones(){
  const todos = rankingCampeones(), antes = puestosAntes();
  CAMP = todos;
  const tocar = i => `data-camp="${i}" tabindex="0" onclick="elegirCampeon(${i})" onkeydown="if(event.key==='Enter')elegirCampeon(${i})"`;
  const carta = (f, i) => `<div class="campeon" ${tocar(i)} style="background-image:linear-gradient(transparent 45%,#000),${fondos(f.n)}">
    <i class="m m${i + 1}">${i + 1}</i><h3>${esc(nombreChamp(f.n))}</h3><span>${esc(f.p.name)}</span>${movimiento(antes, f, i + 1)}<div class="pts">${f.score.toFixed(1)}</div><p><b>${wr(f.s)}</b> winrate · ${f.s.g} partidas</p></div>`;
  const fila = f => { const i = todos.indexOf(f); return `<li ${tocar(i)}><em>${i + 1}${movimiento(antes, f, i + 1)}</em><img src="${champImg(f.n)}" alt=""><span><b>${esc(nombreChamp(f.n))}</b><small>${esc(f.p.name)}</small></span><span class="d"><b>${wr(f.s)}</b><small>${f.s.g} PJ</small></span><span class="d kd"><b>${num(f.s.kda, 2)}</b><small>KDA</small></span><strong>${f.score.toFixed(1)}</strong></li>`; };
  const lista = l => `<ol class="camp-lista" data-tandas="12">${l.map(fila).join('')}</ol>`;
  renderPorCampeon(todos);
  $('#campBody').innerHTML = todos.length ? `<p class="note">Toca un campeón para ver cómo se calculan sus puntos.</p><div class="camp-doble"><div><div class="podio">${todos.slice(0, 3).map(carta).join('')}</div>${lista(todos.slice(3))}
    <details class="mas"><summary>Ver el mejor campeón de cada jugador</summary>${lista(players.map(p => todos.find(f => f.p.id === p.id)).filter(Boolean).sort((a, b) => b.score - a.score))}</details></div>
    <aside class="camp-panel" id="campPanel" aria-live="polite"></aside></div>`
    : '<p class="note">Todavía no hay campeones con 10 partidas cargadas.</p>';
  marcarCampeon();
}
document.querySelector('main').insertAdjacentHTML('beforeend', `<section class="card"><h2>Mejores campeones</h2>
  <div id="campBody"></div></section>`);

/* ============ Mejores por campeón: solo los que juegan 2 o más del reto ============ */
function renderPorCampeon(todos){
  const g = new Map();
  todos.forEach(f => g.set(f.n, [...(g.get(f.n) || []), f]));   // ya vienen ordenados por puntaje
  const l = [...g].filter(([, v]) => v.length >= 2).sort((a, b) => b[1].length - a[1].length || b[1][0].score - a[1][0].score);
  $('#porCampBody').innerHTML = l.length ? `<div class="por-camp">${l.map(([n, v]) => `<article><header style="background-image:linear-gradient(transparent 20%,#000e),${fondos(n)}"><h3>${esc(nombreChamp(n))}</h3><span>${v.length} jugadores</span></header><ol>${v.map((f, i) =>
    `<li onclick="openPlayer(${f.p.id})"><em>${i + 1}</em><div><b>${esc(f.p.name)}</b><small>${wr(f.s)} winrate · ${f.s.g} partidas</small></div><strong>${f.score.toFixed(1)}</strong></li>`).join('')}</ol></article>`).join('')}</div>`
    : '<p class="note">Todavía no hay campeones que 2 jugadores hayan usado 10 veces o más.</p>';
}
document.querySelector('main').insertAdjacentHTML('beforeend', `<section class="card"><h2>Mejores por campeón</h2><div id="porCampBody"></div></section>`);

/* ============ Detalle extra: récords, builds y hábitos ============ */
const conExtra = l => l.filter(x => x.length >= 14);
let SPELLS = {}, RUNAS = {};
const dd = () => champImg('Ahri').split('/img/')[0];
Promise.all(['summoner', 'runesReforged'].map(f => fetch(`${dd()}/data/es_MX/${f}.json`).then(r => r.json())))
  .then(([sp, ru]) => {
    Object.values(sp.data).forEach(x => SPELLS[x.key] = `${dd()}/img/spell/${x.image.full}`);
    ru.forEach(t => [t, ...t.slots.flatMap(z => z.runes)].forEach(x => RUNAS[x.id] = `https://ddragon.leagueoflegends.com/cdn/img/${x.icon}`));
  }).catch(() => {});

function extraDe(l){
  const g = conExtra(l), n = g.length, s = i => g.reduce((t, x) => t + x[13][i], 0), min = g.reduce((t, x) => t + x[10], 0) / 60;
  return n ? {n, oro:s(0) / min, tanque:s(1) / min, obj:s(2) / n, solo:s(3) / n, fb:s(4) / n * 100,
    dobles:s(5), triples:s(6), quadras:s(7), wp:s(13) / n, wk:s(14) / n} : null;
}
const masUsado = l => { const c = {}; l.forEach(v => c[v] = (c[v] || 0) + 1); return Object.entries(c).sort((a, b) => b[1] - a[1]).map(x => x[0]); };
const img = src => src ? `<img src="${src}" alt="">` : '';
function buildDe(l){
  const g = conExtra(l);
  if (!g.length) return '';
  const items = masUsado(g.flatMap(x => x[13][8].filter(Boolean))).slice(0, 6);
  let [s1, s2] = masUsado(g.map(x => [x[13][9], x[13][10]].sort().join('-')))[0].split('-');
  if (s1 === '4') [s1, s2] = [s2, s1];   // Destello siempre en la segunda casilla
  return `<span class="build">${img(SPELLS[s1])}${img(SPELLS[s2])}${img(RUNAS[masUsado(g.map(x => x[13][11]))[0]])}${img(RUNAS[masUsado(g.map(x => x[13][12]))[0]])}<i></i>${items.map(i => img(`${dd()}/img/item/${i}.png`)).join('')}</span>`;
}
/* hábitos: hora y día de Lima, mejor racha y winrate tras perder dos seguidas */
function habitos(id){
  const g = juegos(id).filter(x => x.length >= 13).sort((a, b) => a[12] - b[12]);
  const grupo = f => { const c = {}; g.forEach(x => { const k = f(new Date(x[12] * 1000 - 5 * 36e5)); c[k] = c[k] || [0, 0]; c[k][0]++; c[k][1] += x[2]; }); return c; };
  let racha = 0, mejor = 0; const tilt = [0, 0];
  g.forEach((x, i) => {
    racha = x[2] ? racha + 1 : 0; mejor = Math.max(mejor, racha);
    if (i > 1 && !g[i - 1][2] && !g[i - 2][2] && x[12] - g[i - 1][12] < 3 * 3600) { tilt[0]++; tilt[1] += x[2]; }
  });
  return {n:g.length, mejor, tilt, horas:grupo(d => ['Madrugada (0-6)', 'Mañana (6-12)', 'Tarde (12-18)', 'Noche (18-24)'][Math.floor(d.getUTCHours() / 6)]),
    dias:grupo(d => ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'][d.getUTCDay()])};
}
const abrirConExtra = openPlayer;
openPlayer = function(id){
  abrirConExtra(id);
  let html = '';
  const e = extraDe(juegos(id));
  if (e) html += `<h3>Impacto y visión</h3><p class="datos">${[['Oro/min', num(e.oro, 0)], ['Daño recibido/min', num(e.tanque, 0)], ['Daño a objetivos', num(e.obj, 0)], ['Solo kills', num(e.solo)], ['Primera sangre', num(e.fb, 0) + '%'], ['Dobles', e.dobles], ['Triples', e.triples], ['Cuádruples', e.quadras], ['Wards puestos', num(e.wp)], ['Wards destruidos', num(e.wk)]].map(([t, v]) => `<span>${t}<b>${v}</b></span>`).join('')}</p>`;
  const builds = champsDe(id).filter(c => c.g >= 10).slice(0, 8).map(c => [c.n, buildDe(juegos(id).filter(x => x[0] === c.n))]).filter(x => x[1]);
  if (builds.length) html += `<h3>Builds más usadas</h3>${builds.map(([n, b]) => `<p class="fila-build"><img src="${champImg(n)}" alt=""> <b>${esc(nombreChamp(n))}</b> ${b}</p>`).join('')}`;
  const h = habitos(id), ORDEN = ['Madrugada (0-6)', 'Mañana (6-12)', 'Tarde (12-18)', 'Noche (18-24)', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
  const tabla = c => Object.entries(c).filter(([, v]) => v[0] >= 10).sort((x, y) => ORDEN.indexOf(x[0]) - ORDEN.indexOf(y[0])).map(([k, v]) => { const pc = Math.round(v[1] / v[0] * 100); return `<span>${k}<b class="${pc >= 50 ? 'up' : 'down'}">${pc}%</b>${v[0]} PJ</span>`; }).join('');
  if (h.n >= 10) html += `<h3>Cuándo rinde más</h3><p class="datos">${tabla(h.horas)}</p><p class="datos">${tabla(h.dias)}</p>
    <p class="datos"><span>Mejor racha<b>${h.mejor}V</b></span>${h.tilt[0] >= 10 ? `<span>¿Tiltea? WR tras 2 derrotas<b>${Math.round(h.tilt[1] / h.tilt[0] * 100)}%</b>${h.tilt[0]} PJ</span>` : ''}</p>`;
  $('#playerBody').insertAdjacentHTML('beforeend', html);
};
function destacadosExtra(){
  const l = players.map(p => ({p, e:extraDe(juegos(p.id)), h:habitos(p.id)})).filter(x => x.e && x.e.n >= 10);
  $('#highlights').insertAdjacentHTML('beforeend', [['Más oro por minuto', x => x.e.oro, 0], ['Más daño recibido por minuto', x => x.e.tanque, 0], ['Más daño a objetivos', x => x.e.obj, 0],
    ['Más solo kills por partida', x => x.e.solo, 1], ['Más primeras sangres (%)', x => x.e.fb, 0], ['Más dobles', x => x.e.dobles, 0], ['Más triples', x => x.e.triples, 0],
    ['Más cuádruples', x => x.e.quadras, 0], ['Más wards puestos', x => x.e.wp, 1], ['Más wards destruidos', x => x.e.wk, 1], ['Racha histórica', x => x.h.mejor, 0]].map(([t, f, dec]) => {
      const x = [...l].sort((a, b) => f(b) - f(a))[0];
      return x && f(x) > 0 ? `<button onclick="openPlayer(${x.p.id})"><small>${t}</small><b>${esc(x.p.name)}</b><span class="hv num">${f(x).toFixed(dec)}</span></button>` : '';
    }).join(''));
}

/* ============ Aspecto de competición ============ */
const CD = 'https://raw.communitydragon.org/latest/plugins/';
const cresta = t => t ? `<span class="cresta"><img src="${CD}rcp-fe-lol-static-assets/global/default/images/ranked-emblem/emblem-${t.toLowerCase()}.png" alt="${t}" onerror="this.parentNode.remove()"></span>` : '';
const lpTexto = p => isApex(p.tier) ? `${p.lp.toLocaleString('es-PE')} LP` : `${TIER_ES[p.tier] || 'Sin rango'} ${p.division || ''} · ${p.lp} LP`;
const POS = {TOP:'top', JGL:'jungle', MID:'middle', ADC:'bottom', SUP:'utility'};
const rolIcono = r => POS[r] ? `<img class="rol" src="${CD}rcp-fe-lol-clash/global/default/assets/images/position-selector/positions/icon-position-${POS[r]}.png" alt="${r}" title="${r}" onerror="this.replaceWith(this.alt)">` : '—';
renderPodium = function(){
  $('#podium').innerHTML = ranked.slice(0, 3).map(p => `<button class="top3" onclick="openPlayer(${p.id})">
    <i class="m m${p._pos}">${p._pos}</i>
    <span class="quien"><img src="${icon(p.profileIconId)}" alt=""><span><b>${esc(p.name)}</b><small>#${esc(p.tag)}</small></span></span>
    <span class="grande">${cresta(p.tier)}<b>${p.lp.toLocaleString('es-PE')}</b> LP</span>
    <small>${esc(rankText(p.tier, p.division, p.lp))}</small>
    <span class="pie"><span><b>${p._cw ?? 0}V ${p._cl ?? 0}D</b><small>${p._cg ?? 0} partidas</small></span><span><b>${p._cg ? p._cwr.toFixed(0) + '%' : '—'}</b><small>Winrate</small></span></span>
    <span class="linea"><i style="width:${p._cg ? p._cwr : 0}%"></i></span></button>`).join('');
};

/* ============ Elo con emblema ============ */
function eloChip(e){
  if (e == null) return '—';
  const k = e >= 2800 ? 7 : Math.max(0, Math.floor(e / 400));
  const t = ['iron','bronze','silver','gold','platinum','emerald','diamond','master'][k];
  return `<span class="chapa ${t}">${cresta(t)}${eloTexto(e)}</span>`;
}

/* ============ Sin distribución por liga ============ */
renderTiers = () => {};
document.querySelector('#dist')?.closest('article').remove();

/* ============ Destacados con podio ============ */
destacados = () => {};
destacadosExtra = function(){
  const d = new Map(players.map(p => { const j = juegos(p.id); const c = j.filter(x => x[1] !== 'UTILITY');   // sin partidas de soporte
    return [p, {s:resumen(j), e:extraDe(j), h:habitos(p.id), sc:resumen(c), ec:extraDe(c)}]; }));
  const S = k => p => d.get(p).s.n >= 10 ? d.get(p).s[k] : null;
  const E = k => p => d.get(p).e?.n >= 10 ? d.get(p).e[k] : null;
  const SC = k => p => d.get(p).sc.n >= 10 ? d.get(p).sc[k] : null;   // carry: cualquier línea menos soporte
  const EC = k => p => d.get(p).ec?.n >= 10 ? d.get(p).ec[k] : null;
  const actual = p => { const l = Object.keys(SEASON.matches).sort().reverse().map(i => SEASON.matches[i][p.id]).filter(Boolean); let n = 0; while (n < l.length && l[n][2]) n++; return n >= 3 ? n : null; };
  const semana = p => { const a = realHistory(p).filter(e => e.t <= Date.now() - 7 * 864e5).pop(); return a && p._elo > a.elo ? p._elo - a.elo : null; };
  const ent = v => Math.round(v), dec = v => v.toFixed(1);
  const grupos = [
    ['#35c788', [['Mejor winrate (mín. 5)', p => p._cg >= 5 ? p._cwr : null, v => dec(v) + '%'], ['Mejor diferencia de victorias', p => p._cg ? p._cw - p._cl : null, fmtSigned], ['Jugador de la semana', semana, v => `+${v} LP`], ['En racha ahora', actual, v => v + ' seguidas'], ['Racha histórica', p => d.get(p).h.mejor || null, ent]]],
    ['#ffa366', [['Elo más alto del reto', p => p._pts.length > 1 ? p._peak.y : null, eloShort], ['Más cerca de subir', p => p.lp < 100 && p._elo < 2800 ? 100 - p.lp : null, v => v + ' LP', true], ['Mayor caída de LP', p => p._gain < 0 ? p._gain : null, fmtSigned, true], ['Más partidas', p => p._cg || null, ent]]],
    ['#ff5d6c', [['Mejor KDA', S('kda'), v => v.toFixed(2)], ['Más asesinatos', SC('k'), dec], ['Menos muertes', S('d'), dec, true], ['Más daño por minuto', SC('dmg'), ent], ['Más solo kills', EC('solo'), dec], ['Más primeras sangres', EC('fb'), v => ent(v) + '%'], ['Más dobles', E('dobles'), ent], ['Más triples', E('triples'), ent], ['Más cuádruples', E('quadras'), ent], ['Más pentakills', S('penta'), ent]]],
    ['#ff9f43', [['Más CS por minuto', SC('cs'), dec], ['Más oro por minuto', EC('oro'), ent], ['Más daño recibido', E('tanque'), ent], ['Más daño a objetivos', E('obj'), ent]]],
    ['#4aa8ff', [['Más asistencias', S('a'), dec], ['Mejor visión', S('vis'), dec], ['Más wards puestos', E('wp'), dec], ['Más wards destruidos', E('wk'), dec]]]];
  const foto = p => `<img src="${icon(p.profileIconId)}" alt="">`;
  $('#highlights').innerHTML = grupos.flatMap(([color, lista]) => lista.map(([t, f, fx, menor]) => {
    const r = players.map(p => [p, f(p)]).filter(x => x[1] != null && Number.isFinite(x[1])).sort((a, b) => menor ? a[1] - b[1] : b[1] - a[1]);
    if (!r.length) return '';
    return `<details class="logro" name="logro" style="--c:${color}"><summary><small>${t}</small>${foto(r[0][0])}<b>${esc(r[0][0].name)}</b><strong>${fx(r[0][1])}</strong><u>Ver podio</u></summary><ol>${r.slice(0, 4).map(([p, v], i) => `<li onclick="openPlayer(${p.id})"><em>${i + 1}</em>${foto(p)}<span>${esc(p.name)}</span><b>${fx(v)}</b></li>`).join('')}</ol></details>`;
  })).join('');
};
/* ============ Encabezado ============ */
(function(){
  const hero = document.querySelector('#kpis').parentElement;
  hero.classList.add('portada');
  const aviso = PREMIO && [...document.querySelectorAll('main > section.card')].find(x => x.querySelector('h2 + p')?.textContent === PREMIO);
  if (aviso) aviso.remove();
  const falta = Math.max(0, new Date(FIN) - Date.now());
  hero.querySelector('h1').insertAdjacentHTML('beforebegin', '<div class="titular"></div>');
  const titular = hero.querySelector('.titular');
  titular.append(hero.querySelector('h1'), hero.querySelector('.sub'));
  titular.insertAdjacentHTML('afterend', TEMP.nueva ? '<aside class="reloj"><small>Temporada 2027</small><p>Cierre<strong>Por anunciar</strong></p></aside>' : `<aside class="reloj"><small>${falta ? 'El reto termina en' : 'Reto terminado'}</small>
    <div><b>${Math.floor(falta / 864e5)}</b><span>días</span><b>${Math.floor(falta / 36e5) % 24}</b><span>horas</span></div>
    <p>Premio<strong>${esc(PREMIO)}</strong></p></aside>`);
})();

/* emblema real en lugar del rombo de cada liga */
function emblemas(){
  document.querySelectorAll('.rank i').forEach(i => {
    const color = i.parentElement.style.getPropertyValue('--c').trim();
    const t = Object.keys(TIER_COLOR).find(k => TIER_COLOR[k] === color);
    if (t) i.outerHTML = cresta(t);
  });
}
const abrirConEmblema = openPlayer;
openPlayer = function(id){ abrirConEmblema(id); emblemas(); };
const pintarTodo = renderAll;
renderAll = function(){ pintarTodo(); emblemas(); };
/* ============ Pestañas: cada apartado es una hoja ============ */
/* ============ Partidas personalizadas (no cuentan para el reto) ============ */
let PERS = [];
const fuera = new Set();   // jugadores que no entran al sorteo
document.querySelector('main').insertAdjacentHTML('beforeend', `<section class="card" id="pers"><h2>Partidas personalizadas</h2>
<style>
#pers h3{margin:32px 0 12px;color:#ffa366}
#persTabla tr:nth-child(-n+3) td{background:#1c140f!important}
#persTabla tr:nth-child(1){--m:#ffc14d}#persTabla tr:nth-child(2){--m:#b9d4ea}#persTabla tr:nth-child(3){--m:#e0915f}
.med{display:inline-grid;place-items:center;width:30px;height:30px;border-radius:50%;font-weight:800;color:var(--m,var(--muted));border:2px solid var(--m,var(--line-2))}
.ck{color:#ffa366;font-weight:800;font-size:18px}.ck2{color:#ffc14d}.ck3{color:#c9a3ff}
.pm{border:1px solid var(--line-2);border-radius:3px;background:var(--panel);margin-bottom:10px}
.pm summary{cursor:pointer;display:flex;flex-wrap:wrap;gap:8px 20px;align-items:center;justify-content:space-between;padding:12px 16px}
.pm summary small,.pf small,.sj small{color:var(--muted);display:block}
.caras{display:flex;gap:4px;align-items:center}.caras img{width:34px;height:34px;border-radius:50%;border:2px solid var(--up)}
.caras img.l{border-color:var(--down);opacity:.75}.caras span{color:var(--dim);margin:0 6px}
.eq{border-top:1px solid var(--line);padding:10px 16px;border-left:3px solid var(--up)}.eq.l{border-left-color:var(--down)}
.eq>b{color:var(--up)}.eq.l>b{color:var(--down)}
.pf{display:grid;grid-template-columns:44px minmax(110px,1fr) 90px 188px 60px;gap:12px;align-items:center;padding:6px 0;min-width:540px}
.pf>img:first-child{width:44px;height:44px;border-radius:50%}.pf .obj{width:188px}
.scroll{overflow-x:auto}
.grid-s{display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:8px}
.sj{display:flex;gap:10px;align-items:center;text-align:left;padding:10px;border:1px solid var(--line-2);border-radius:3px;background:var(--panel-2);cursor:pointer}
.sj img{width:46px;height:46px;border-radius:8px}.sj[aria-pressed="true"]{border-color:var(--gold)}.sj[aria-pressed="false"]{opacity:.35}
.acc{display:flex;gap:8px;flex-wrap:wrap;margin:16px 0}
.acc button{padding:10px 20px;font-weight:700;cursor:pointer;border-radius:3px;border:1px solid var(--gold);background:none}
.acc button:first-child{background:var(--gold);color:#111}
.versus{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:16px}
.bando{border:1px solid var(--line-2);border-top:3px solid var(--blue);padding:12px;border-radius:3px}.bando+.bando{border-top-color:var(--down)}
.bando .sj{margin-top:8px;width:100%;cursor:grab;color:inherit;font:inherit}.bando .sj.entrando{animation:entra .4s both}
.bando .sj.marcado{border-color:var(--gold);box-shadow:0 0 0 2px var(--gold)}.bando img{pointer-events:none}
.prom{font-size:24px;font-weight:800;margin-top:4px}.dif{font-size:17px}
@keyframes entra{from{opacity:0;transform:translateY(14px)}}
</style>
<h3>Tabla general</h3><div class="tw"><table><thead><tr><th>#</th><th>Jugador</th><th>PJ</th><th>V / D</th><th>Winrate</th><th>KDA</th><th>K / D / A</th><th>Oro medio</th></tr></thead><tbody id="persTabla"></tbody></table></div>
<h3>Historial de partidas</h3><div id="persHist"></div>
<h3>Sorteo de equipos</h3><p class="note">Toca a quien no juegue para dejarlo fuera.</p>
<div class="grid-s" id="presentes"></div>
<div class="acc"><button id="azar">Sortear al azar</button><button id="parejo">Equilibrar por elo</button></div>
<div id="equipos" aria-live="polite"></div></section>`);
const jug = n => players.find(p => p.name === n);
const colorDe = p => `var(--j${players.map(x => x.id).sort((a, b) => a - b).indexOf(p.id) % 10})`;
const media = l => l.reduce((s, n) => s + (jug(n)?._elo || 0), 0) / (l.length || 1);
// fuerza para equilibrar: elo de SoloQ, corregido por cómo le va en las personalizadas
const fuerza = n => {
  const l = PERS.filter(m => m.azul.includes(n) || m.rojo.includes(n));
  const balance = l.reduce((s, m) => s + (m[m.ganador].includes(n) ? 1 : -1), 0);
  return (jug(n)?._elo || 0) + balance / (l.length + 4) * 150;
};
const nivel = l => l.reduce((s, n) => s + fuerza(n), 0) / (l.length || 1);
// hándicap: LP de ventaja que se le suma al equipo que tiene más gente. 4v3 = peso / 3, 5v4 = peso / 4
let pesoHandicap = 1200;
const ventaja = (mio, rival) => mio > rival && rival ? Math.round(pesoHandicap * (mio - rival) / rival) : 0;
const poder = (a, b) => nivel(a) + ventaja(a.length, b.length);
const salidos = new Set();   // repartos parejos que ya salieron
const ficha = (p, extra = '') => `<img src="${icon(p.profileIconId)}" alt=""><span><b>${esc(p.name)}</b><small>${esc(rankText(p.tier, p.division, p.lp))}</small></span>${extra}`;
function armar(parejo){
  const l = players.map(p => p.name).filter(n => !fuera.has(n));
  if (l.length < 2) { $('#equipos').innerHTML = '<p class="note">Deja al menos 2 jugadores.</p>'; return; }
  for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; }
  const mitad = Math.floor(l.length / 2);
  let azul = l.slice(0, mitad);
  if (parejo) {
    const op = [];
    for (let m = 0; m < 1 << l.length; m++) {
      const a = l.filter((_, i) => m >> i & 1);
      if (a.length !== mitad || (l.length % 2 === 0 && !(m & 1))) continue;   // cada reparto una sola vez, sin espejos
      const b = l.filter(n => !a.includes(n));
      op.push({a, b, d:Math.abs(poder(a, b) - poder(b, a)), clave:[[...a].sort().join(), [...b].sort().join()].sort().join('|')});
    }
    op.sort((x, y) => x.d - y.d);
    const mejores = op.slice(0, 8);
    let libres = mejores.filter(o => !salidos.has(o.clave));
    if (!libres.length) { salidos.clear(); libres = mejores; }
    const o = libres[Math.floor(Math.random() * libres.length)];
    salidos.add(o.clave);
    azul = Math.random() < .5 ? o.a : o.b;
  }
  bandos = [azul, l.filter(n => !azul.includes(n))];
  elegido = null;
  pintarEquipos(true);
}
let bandos = [[], []], elegido = null;   // equipos en pantalla y jugador marcado para mover
function pintarEquipos(animar){
  const extra = [0, 1].map(c => ventaja(bandos[c].length, bandos[1 - c].length));
  const dif = Math.round(media(bandos[0]) + extra[0] - media(bandos[1]) - extra[1]);
  const impar = extra[0] || extra[1];
  const ajuste = impar ? `<p class="note">Un equipo tiene más gente: se le suman <b>${impar} LP</b> de ventaja. Peso del hándicap: <select id="peso">${[[800, 'Suave'], [1200, 'Normal'], [1600, 'Fuerte']].map(([v, t]) => `<option value="${v}"${v === pesoHandicap ? ' selected' : ''}>${t}</option>`).join('')}</select></p>` : '';
  const vacio = bandos.some(e => !e.length);
  $('#equipos').innerHTML = `<p class="note">Toca un jugador y luego otro del equipo rival para intercambiarlos, o toca el otro equipo para pasarlo. También puedes arrastrar.</p>
    <p class="dif">${vacio ? 'Un equipo está vacío.' : dif ? `El equipo ${dif > 0 ? 'azul' : 'rojo'} está <b>${Math.abs(dif)} LP</b> por encima${impar ? ' contando el hándicap' : ' en promedio'}.` : '<b>Equipos parejos.</b>'}</p>${ajuste}
    <div class="versus">${bandos.map((eq, c) => `<div class="bando" data-c="${c}"><b>Equipo ${c ? 'rojo' : 'azul'}</b> <small class="muted">${eq.length} ${eq.length === 1 ? 'jugador' : 'jugadores'}</small>
      <div class="prom">${eq.length ? eloTexto(media(eq)) : 'Sin jugadores'}</div>${elegido && !eq.includes(elegido) ? '<button type="button" class="ui-chip">Pasar aquí</button>' : ''}${extra[c] ? `<small class="muted">Con hándicap pesa como ${eloTexto(media(eq) + extra[c])}</small>` : ''}${eq.map((n, i) => `<button class="sj${n === elegido ? ' marcado' : ''}${animar ? ' entrando' : ''}" draggable="true" data-n="${esc(nombreChamp(n))}" style="animation-delay:${(i * 2 + c) * .25}s">${ficha(jug(n))}</button>`).join('')}</div>`).join('')}</div>`;
}
// mueve a n al bando c; si se suelta sobre un rival (con), se intercambian
function mover(n, c, con){
  const desde = bandos[0].includes(n) ? 0 : 1;
  if (desde !== c) {
    const i = bandos[desde].indexOf(n);
    if (con) { bandos[c][bandos[c].indexOf(con)] = n; bandos[desde][i] = con; }
    else { bandos[desde].splice(i, 1); bandos[c].push(n); }
  }
  elegido = null;
  pintarEquipos(false);
}
$('#equipos').onclick = e => {
  const caja = e.target.closest('.bando');
  if (!caja) return;
  const n = e.target.closest('.sj')?.dataset.n, c = +caja.dataset.c;
  if (elegido && !bandos[c].includes(elegido)) mover(elegido, c, n);
  else if (n) { elegido = elegido === n ? null : n; pintarEquipos(false); }
};
$('#equipos').onchange = e => { if (e.target.id === 'peso') { pesoHandicap = +e.target.value; pintarEquipos(false); } };
$('#equipos').ondragstart = e => { const b = e.target.closest('.sj'); if (b) e.dataTransfer.setData('text/plain', b.dataset.n); };
$('#equipos').ondragover = e => { if (e.target.closest('.bando')) e.preventDefault(); };
$('#equipos').ondrop = e => {
  const caja = e.target.closest('.bando'), n = e.dataTransfer.getData('text/plain');
  if (!caja || !bandos.flat().includes(n)) return;
  e.preventDefault();
  mover(n, +caja.dataset.c, e.target.closest('.sj')?.dataset.n);
};
$('#azar').onclick = () => armar(false);
$('#parejo').onclick = () => armar(true);
$('#presentes').onclick = e => {
  const b = e.target.closest('button');
  if (!b) return;
  const n = b.dataset.n;
  fuera.has(n) ? fuera.delete(n) : fuera.add(n);
  b.setAttribute('aria-pressed', !fuera.has(n));
};
function renderPers(){
  $('#presentes').innerHTML = players.map(p => `<button class="sj" data-n="${esc(p.name)}" aria-pressed="${!fuera.has(p.name)}">${ficha(p)}</button>`).join('');
  const t = {};
  PERS.forEach(m => ['azul', 'rojo'].forEach(c => m[c].forEach(n => {
    const x = t[n] = t[n] || {g:0, w:0, k:0, d:0, a:0, oro:0};
    x.g++; if (m.ganador === c) x.w++;
    const [k, d, a] = m.kda[n]; x.k += k; x.d += d; x.a += a; x.oro += m.oro[n];
  })));
  $('#persTabla').innerHTML = Object.entries(t).sort((a, b) => b[1].w / b[1].g - a[1].w / a[1].g || b[1].g - a[1].g).map(([n, x], i) => {
    const pc = Math.round(x.w / x.g * 100);
    return `<tr><td><span class="med">${i + 1}</span></td><td>${jug(n) ? quien(jug(n)) : esc(n)}</td><td>${x.g}</td><td>${x.w} / ${x.g - x.w}</td><td><em class="pill ${pc >= 50 ? 'bien' : 'mal'}">${pc}%</em></td><td class="num ck">${((x.k + x.a) / Math.max(1, x.d)).toFixed(2)}</td><td><span class="up">${(x.k / x.g).toFixed(1)}</span> / <span class="down">${(x.d / x.g).toFixed(1)}</span> / <span class="ck3">${(x.a / x.g).toFixed(1)}</span></td><td class="num ck2">${Math.round(x.oro / x.g).toLocaleString('es-PE')}</td></tr>`;
  }).join('');
  $('#persHist').innerHTML = [...PERS].reverse().map(m => {
    const g = m[m.ganador], p = m[m.ganador === 'azul' ? 'rojo' : 'azul'];
    const caras = (l, c) => l.map(n => `<img class="${c}" src="${m.champ[n]}" alt="${esc(nombreChamp(n))}" title="${esc(nombreChamp(n))}">`).join('');
    const equipo = (l, c, titulo) => `<div class="eq ${c}"><b>${titulo}</b><div class="scroll">${l.map(n => `<div class="pf"><img src="${m.champ[n]}" alt=""><span><b>${esc(nombreChamp(n))}</b><small>Nivel ${m.nivel[n]}</small></span><b class="num">${m.kda[n].join(' / ')}</b><img class="obj" src="${m.items[n]}" alt="Objetos"><span class="num">${(m.oro[n] / 1000).toFixed(1)}k</span></div>`).join('')}</div></div>`;
    const kills = l => l.reduce((s, n) => s + m.kda[n][0], 0);
    return `<details class="pm"><summary><span><b>ARAM Caos</b><small>${m.fecha.split('-').reverse().join('/')} · ${m.duracion}</small></span><span class="caras">${caras(g, '')}<span>vs</span>${caras(p, 'l')}</span><b class="num"><span class="up">${kills(g)}</span> - <span class="down">${kills(p)}</span></b></summary>${equipo(g, '', 'Victoria')}${equipo(p, 'l', 'Derrota')}</details>`;
  }).join('') || '<p class="note">Aún no hay partidas registradas.</p>';
}
fetch('personalizadas.json?' + Date.now(), {cache:'no-store'}).then(r => r.ok ? r.json() : []).then(d => { PERS = d; if (players.length) renderPers(); }).catch(() => {});

document.querySelector('main').insertAdjacentHTML('beforeend', '<section id="diario" aria-label="El diario"></section>');

document.querySelector('main').insertAdjacentHTML('beforeend', TEMP.nueva ? '<section class="card" id="partidas" aria-label="Partidas"></section>' : '<section id="gala" aria-label="Gala de cierre"></section>');
$('#podium').insertAdjacentHTML('afterend', '<section class="card" id="recta"></section>');

const pestanas = (function(){
  const main = document.querySelector('main');
  const titulo = t => [...main.querySelectorAll(':scope > section h2')].find(h => h.textContent.trim() === t)?.closest('main > section');
  const hojas = [
    ['inicio', 'Inicio', [main.querySelector('.portada'), $('#podium'), main.querySelector('.grid-a')]],
    ['diario', '📰 El diario', [$('#diario')]],
    ['clasificacion', 'Clasificación', [titulo('Clasificación')]],
    ['puntos', 'Puntos', [titulo('Tabla por puntos'), titulo('Premio semanal')]],
    ['logros', 'Logros', [main.querySelector('.grid-b')]],
    ['campeones', 'Mejores campeones', [titulo('Mejores campeones')]],
    ['por-campeon', 'Por campeón', [titulo('Mejores por campeón')]],
    ['cara', 'Cara a cara', [titulo('Cara a cara')]],
    TEMP.nueva ? ['partidas', 'Partidas', [$('#partidas')]] : ['gala', 'Gala de cierre', [$('#gala')]],
    ['personalizadas', 'Personalizadas', [titulo('Partidas personalizadas')]],
  ];
  const usadas = new Set(hojas.flatMap(h => h[2]));
  hojas[0][2].push(...[...main.children].filter(x => !usadas.has(x)));   // lo que no tenga hoja queda en Inicio
  main.insertAdjacentHTML('beforebegin', `<nav class="pestanas" aria-label="Apartados">${hojas.map(([id, t]) => `<a href="#${id}">${t}</a>`).join('')}</nav>`);
  const nav = document.querySelector('.pestanas');
  return function mostrar(){
    const actual = hojas.find(h => '#' + h[0] === location.hash) || hojas[0];
    hojas.forEach(h => h[2].forEach(el => el && (el.hidden = h !== actual)));
    nav.querySelectorAll('a').forEach(a => a.classList.toggle('activa', a.hash === '#' + actual[0]));
    actual[2].forEach(el => el?.classList.add('in'));
    if (actual === hojas[0] && players.length) drawEvolution();   // el gráfico necesita estar visible para medirse
  };
})();
window.addEventListener('hashchange', () => { pestanas(); window.scrollTo(0, 0); });

renderAll();
pestanas();

/* ============ Teléfono: cada fila de tabla es una tarjeta con sus etiquetas ============ */
function etiquetar(){
  document.querySelectorAll('.card .tw table:not(.stats)').forEach(t => {
    const h = [...t.querySelectorAll('thead th')].map(x => x.textContent.trim());
    t.querySelectorAll('tbody tr').forEach(r => [...r.cells].forEach((c, i) => { if (h[i]) c.dataset.l = h[i]; }));
  });
}
new MutationObserver(etiquetar).observe(document.querySelector('main'), {childList:true, subtree:true});
etiquetar();

/* ============ Cómo se puntúa: nota corta debajo de cada tabla ============ */
[['#tbody', 'Ordenada por rango actual: liga, división y LP (o según el orden que elijas).'],
 ['#ptsBody', '<b>Total = puntos por subir + bono semanal + rendimiento.</b> Subir en ligas altas vale más y bajar resta solo un tercio; el rango de tus rivales ajusta esos puntos. El rendimiento suma o resta según tu KDA, daño, farmeo y visión frente a las metas de tu rol y campeón.'],
 ['#histSem', 'Al cerrar cada semana, los 4 que más puntos ganaron reciben +500, +300, +200 y +100. ' + (TEMP.nueva ? '' : 'La última semana (4 al 6 de enero) paga el doble: +1000, +600, +400 y +200.')],
 ['#semBody', 'Puntos ganados por subir desde el lunes. No incluye rendimiento.'],
 ['#campBody', '<b>Puntos = winrate + partidas jugadas + elo + LP ganados + rendimiento + rivales vencidos.</b> Se necesitan 10 partidas con el campeón. El rendimiento compara tu KDA, daño, farmeo y visión con metas fijas según rol y campeón.'],
 ['#porCampBody', 'Mismo puntaje que en Mejores campeones, comparando a quienes usan el mismo campeón.'],
 ['#highlights', 'Asesinatos, daño por minuto, primeras sangres, solo kills, CS y oro por minuto no cuentan las partidas de soporte (mínimo 10 partidas en otras líneas).'],
 ['#persTabla', 'Ordenada por winrate; en caso de empate, va primero quien jugó más.']
].forEach(([id, texto]) => {
  const e = $(id);
  if (e) (e.closest('.tw') || e).insertAdjacentHTML('afterend', `<p class="note como">${texto}</p>`);
});

/* ============ Destacados: apodos, récords de una partida, vergüenza y dúos ============ */
const APODOS = {'Más asesinatos':'El carnicero', 'Menos muertes':'El intocable', 'Más daño por minuto':'El cañón', 'Más solo kills':'El duelista',
  'Más primeras sangres':'El madrugador', 'Más CS por minuto':'El farmeador', 'Más oro por minuto':'El magnate', 'Más daño recibido':'El saco de boxeo',
  'Más daño a objetivos':'El demoledor', 'Mejor visión':'El vigilante', 'Más wards destruidos':'El apagaluces', 'Más partidas':'El viciado',
  'Mayor caída de LP':'El paracaidista'};
function ponerApodos(){
  document.querySelectorAll('#highlights summary small').forEach(s => {
    const a = APODOS[s.textContent];
    if (a) s.insertAdjacentHTML('beforeend', `<i class="apodo">${a}</i>`);
  });
}
function tarjeta(titulo, filas, color){
  if (!filas.length) return '';
  const foto = p => `<img src="${icon(p.profileIconId)}" alt="">`, r = filas[0];
  return `<details class="logro" name="logro" style="--c:${color}"><summary><small>${titulo}</small>${foto(r.p)}<b>${esc(r.nombre || r.p.name)}</b><strong>${r.v}</strong><em class="ctx">${esc(r.ctx)}</em><u>Ver podio</u></summary><ol>${filas.slice(0, 4).map((f, i) =>
    `<li onclick="openPlayer(${f.p.id})"><em>${i + 1}</em>${foto(f.p)}<span>${esc(f.nombre || f.p.name)}<small class="ctx">${esc(f.ctx)}</small></span><b>${f.v}</b></li>`).join('')}</ol></details>`;
}
const idDePartida = () => new Map(Object.entries(SEASON.matches).flatMap(([id, m]) => Object.values(m).map(x => [x, id])));
const fechaCorta = t => new Date(t * 1000).toLocaleDateString('es-PE', {day:'numeric', month:'short', timeZone:'America/Lima'});
const reloj = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const miniCampeon = n => `<img src="${champImg(n)}" alt="${esc(nombreChamp(n))}" title="${esc(nombreChamp(n))}">`;
function cartaRecord(titulo, l, color){
  if (!l.length) return '';
  const abrir = f => f.id ? `onclick="verPartida('${f.id}',${f.p.id})"` : `onclick="openPlayer(${f.p.id})"`, [r, ...resto] = l;
  return `<article class="rec" style="--c:${color}"><h4>${titulo}</h4>
    <button class="rec-top" ${abrir(r)}>${r.champ ? miniCampeon(r.champ) : `<img src="${icon(r.p.profileIconId)}" alt="">`}<span><b>${r.v}</b><strong>${esc(r.p.name)}</strong><small>${r.ctx}</small></span></button>
    <button class="rec-ver" ${abrir(r)}>${r.id ? 'Ver partida' : 'Ver perfil'}</button>
    ${resto.length ? `<details><summary>Ver del 2.º al ${l.length}.º</summary>${resto.map((f, i) =>
      `<button ${abrir(f)}><em>${i + 2}</em>${f.champ ? miniCampeon(f.champ) : `<img src="${icon(f.p.profileIconId)}" alt="">`}<span>${esc(f.p.name)}<small>${f.ctx}</small></span><b>${f.v}</b></button>`).join('')}</details>` : ''}</article>`;
}
function records(){
  const ids = idDePartida();
  const todas = players.flatMap(p => juegos(p.id).filter(x => x.length >= 13 && x[10] >= 600).map(x => ({p, x, id:ids.get(x)})));   // sin remakes
  const fila = ({p, x, id}, v) => ({p, id, v, champ:x[0], ctx:`${esc(nombreChamp(x[0]))} · ${fechaCorta(x[12])} · ${x[2] ? 'victoria' : 'derrota'}`});
  const top = (titulo, f, texto, color, menor) => cartaRecord(titulo, [...todas].sort((a, b) => (menor ? f(a.x) - f(b.x) : f(b.x) - f(a.x)) || a.x[12] - b.x[12])
    .slice(0, 4).map(e => fila(e, texto(e.x))), color);
  const kda = x => (x[4] + x[6]) / Math.max(1, x[5]);
  $('#records').innerHTML = top('Más asesinatos', x => x[4], x => x[4], '#35c788') + top('Mejor KDA', kda, x => `${x[4]}/${x[5]}/${x[6]}`, '#35c788')
    + top('Más asistencias', x => x[6], x => x[6], '#4aa8ff') + top('Más daño', x => x[8], x => x[8].toLocaleString('es-PE'), '#ffa366')
    + top('Más CS', x => x[7], x => x[7], '#ffa366') + top('Más visión', x => x[9], x => x[9], '#4aa8ff')
    + top('Partida más larga', x => x[10], x => reloj(x[10]), '#ff9f43') + top('Partida más corta', x => x[10], x => reloj(x[10]), '#ff9f43', true);
  const rachas = players.map(p => {
    let n = 0, max = 0, fin = null;
    juegos(p.id).filter(x => x.length >= 13 && x[10] >= 600).sort((a, b) => a[12] - b[12]).forEach(x => {
      n = x[2] ? 0 : n + 1; if (n > max) { max = n; fin = x; } });
    return fin && {p, max, id:ids.get(fin), champ:fin[0], v:`${max} derrotas`, ctx:`hasta el ${fechaCorta(fin[12])}`};
  }).filter(Boolean).sort((a, b) => b.max - a.max).slice(0, 4);
  /* mismos filtros que partidas_con_detalle en update_ranks.py, para que el bot baje los 10 jugadores */
  const peor = (titulo, filtro, f, texto, desempate = () => 0) => cartaRecord(titulo, todas.filter(e => filtro(e.x))
    .sort((a, b) => f(a.x) - f(b.x) || desempate(a.x) - desempate(b.x) || a.x[12] - b.x[12]).slice(0, 4).map(e => fila(e, texto(e.x))), '#ff5d6c');
  const miles = v => v.toLocaleString('es-PE');
  /* tarjetas por jugador (no son de una sola partida) */
  const porJugador = (titulo, f) => cartaRecord(titulo, players.map(p => { const r = f(p); return r && {p, ...r}; }).filter(Boolean)
    .sort((a, b) => b.orden - a.orden).slice(0, 4), '#ff5d6c');
  const validas = p => juegos(p.id).filter(x => x.length >= 13 && x[10] >= 600);
  $('#verguenza').innerHTML = top('Más muertes en una partida', x => x[5], x => x[5], '#ff5d6c')
    + peor('Peor KDA', () => true, kda, x => `${x[4]}/${x[5]}/${x[6]}`, x => -x[5])
    + peor('Menos daño (sin soportes, +20 min)', x => x[1] !== 'UTILITY' && x[10] >= 1200, x => x[8], x => miles(x[8]))
    + peor('Menos CS (top, mid y ADC, +20 min)', x => ['TOP', 'MIDDLE', 'BOTTOM'].includes(x[1]) && x[10] >= 1200, x => x[7], x => x[7])
    + peor('Menos visión (+25 min)', x => x[10] >= 1500, x => x[9], x => x[9], x => -x[10])
    + peor('El fantasma: menos kills + asistencias (+20 min)', x => x[10] >= 1200, x => x[4] + x[6], x => `${x[4]}/${x[5]}/${x[6]}`, x => -x[5])
    + peor('Derrota más rápida', x => !x[2], x => x[10], x => reloj(x[10]))
    + cartaRecord('Peor racha de derrotas', rachas, '#ff5d6c')
    + porJugador('Más muertes por partida', p => { const s = resumen(validas(p)); return s.n >= 10 && {orden:s.d, v:num(s.d), ctx:`en ${s.n} partidas`}; })
    + porJugador('El día más negro', p => { const d = {};
        validas(p).forEach(x => { const k = fechaCorta(x[12]); d[k] = d[k] || [0, 0]; d[k][x[2] ? 0 : 1]++; });
        const [k, v] = Object.entries(d).sort((a, b) => b[1][1] - a[1][1])[0] || [];
        return k && {orden:v[1], v:`${v[1]} derrotas`, ctx:`${k} · ${v[0]}V ${v[1]}D ese día`}; })
    + porJugador('Campeón maldito (mín. 10)', p => { const c = champsDe(p.id).filter(c => c.g >= 10).sort((a, b) => a.w / a.g - b.w / b.g || b.g - a.g)[0];
        return c && c.w / c.g < 0.5 && {orden:-c.w / c.g, champ:c.n, v:wr(c), ctx:`${esc(c.n)} · ${c.w}V ${c.g - c.w}D`}; })
    + porJugador('El tilteado: winrate tras 2 derrotas', p => { const t = habitos(p.id).tilt;
        return t[0] >= 10 && {orden:-t[1] / t[0], v:`${Math.round(t[1] / t[0] * 100)}%`, ctx:`${t[0]} partidas jugadas en caliente`}; });
}

/* ---- Ver una partida ---- */
document.body.insertAdjacentHTML('beforeend', '<dialog id="dlgPartida" aria-label="Detalle de la partida"></dialog>');
$('#dlgPartida').addEventListener('click', e => { if (e.target.id === 'dlgPartida' || e.target.closest('.cerrar')) $('#dlgPartida').close(); });
function verPartida(id, pid){
  const m = SEASON.matches[id], d = SEASON.duelos?.[id], yo = m?.[pid], p = byId(pid); if (!yo) return;
  const objeto = i => i ? `<img src="${champImg('Ahri').replace(/champion\/.*$/, `item/${i}.png`)}" alt="">` : '<i></i>';
  const equipo = t => { const l = d.p.filter(q => q[2] === t);
    return `<h4 class="${l[0]?.[3] ? 'gano' : 'perdio'}">${l[0]?.[3] ? 'Victoria' : 'Derrota'}${t === yo[3] ? ` · equipo de ${esc(p.name)}` : ' · rivales'}</h4>${l.map(q =>
      `<div class="jug ${q[1] === yo[0] && t === yo[3] ? 'yo' : ''}">${miniCampeon(q[1])}<span><b>${esc(q[0])}</b><small>${q[7]} CS · ${q[8].toLocaleString('es-PE')} daño · ${(q[9] / 1000).toFixed(1)}k oro</small></span><strong>${q[4]}/${q[5]}/${q[6]}</strong><div class="objs">${q[10].map(objeto).join('')}</div></div>`).join('')}`; };
  const rangos = rangosDe(yo).filter(e => e >= 0);
  const sinDetalle = () => `${Object.entries(m).map(([q, x]) => `<div class="jug yo">${miniCampeon(x[0])}<span><b>${esc(byId(+q)?.name || '?')}</b><small>${x[7]} CS · ${x[8].toLocaleString('es-PE')} daño · ${x[9]} visión</small></span><strong>${x[4]}/${x[5]}/${x[6]}</strong></div>`).join('')}
    ${rangos.length ? `<p class="note">Rango medio de los rivales: ${eloShort(rangos.reduce((a, b) => a + b, 0) / rangos.length)}.</p>` : ''}
    <p class="note">Los 10 jugadores y sus objetos aparecerán cuando el bot descargue el detalle de esta partida.</p>`;
  $('#dlgPartida').innerHTML = `<header><div><h3>${yo[2] ? 'Victoria' : 'Derrota'} de ${esc(p.name)}</h3><small>${fechaCorta(yo[12])} · ${reloj(yo[10])}</small></div><button class="cerrar" aria-label="Cerrar">✕</button></header>
    ${d ? equipo(yo[3]) + equipo(yo[3] === 100 ? 200 : 100) : sinDetalle()}`;
  $('#dlgPartida').showModal();
}

/* ---- Noticiero ---- */
let filtroNoti = 'todo', verNoti = 9;   // 1 portada + 8
function noticias(){
  const out = [], ids = idDePartida(), dia = t => new Date(t - 5 * 36e5).toISOString().slice(0, 10);
  const hist = players.map(p => [p, realHistory(p).sort((a, b) => a.t - b.t)]);
  const liga = e => e >= 2800 ? 2800 : Math.floor(e / 100) * 100;
  const tierDe = e => ['IRON','BRONZE','SILVER','GOLD','PLATINUM','EMERALD','DIAMOND','MASTER'][e >= 2800 ? 7 : Math.max(0, Math.floor(e / 400))];
  const signo = v => `${v >= 0 ? '+' : '−'}${Math.abs(Math.round(v))}`;
  const balance = l => { const w = l.filter(x => x[2]).length; return `${w}V ${l.length - w}D`; };
  const masJugado = l => masUsado(l.map(x => x[0]))[0];
  const marca = x => `${esc(nombreChamp(x[0]))} · ${x[4]}/${x[5]}/${x[6]}`;
  const medalla = e => `<span class="medalla">${cresta(tierDe(e))}${eloTexto(e)}</span>`;
  const partidas = new Map(players.map(p => [p, juegos(p.id).filter(x => x.length >= 13 && x[10] >= 600).sort((a, b) => a[12] - b[12])]));
  hist.forEach(([p, h]) => {
    let previo = h[0];   // medición del cambio de rango anterior
    h.forEach((e, i) => {
      if (!i || liga(e.elo) === liga(h[i - 1].elo)) return;
      const sube = e.elo > h[i - 1].elo, desde = previo.t, l = partidas.get(p).filter(x => x[12] * 1000 > desde && x[12] * 1000 <= e.t);
      const s = resumen(l), datos = [['Antes', medalla(h[i - 1].elo)], ['Ahora', medalla(e.elo)]];
      const clave = [...partidas.get(p)].reverse().find(x => x[12] * 1000 <= e.t && !!x[2] === sube);
      if (l.length) datos.push(['Camino', balance(l)], ['KDA', num(s.kda, 2)]);
      out.push({t:e.t, tipo:'rangos', p, color:sube ? '#35c788' : '#ff5d6c', etiqueta:sube ? 'Ascenso' : 'Descenso', emblema:tierDe(e.elo), champ:clave ? clave[0] : p.champions?.[0], pie:clave ? `${sube ? 'Subió' : 'Bajó'} con ${marca(clave)}` : '',
        txt:`<b>${esc(p.name)}</b> ${sube ? 'subió' : 'bajó'} a ${cresta(tierDe(e.elo))}<span class="nw">${liga(e.elo) >= 2800 ? 'Maestro' : eloTexto(liga(e.elo))}</span>`,
        resumen:l.length ? `${l.length} ${l.length === 1 ? 'partida' : 'partidas'} desde ${previo === h[0] ? 'el primer registro' : 'su anterior cambio de división'}. Lo que más jugó: ${esc(nombreChamp(masJugado(l)))}.` : '', datos, iconos:l.slice(-10)});
      previo = e;
    });
  });
  // hitos: cada 100 LP en Maestro; se repiten si pasó más de 3 días por debajo de la marca
  // primero del reto: nadie (ni al empezar) había llegado antes a esa marca
  const esPrimero = (marca, t) => !hist.some(([, h]) => h.some(e => e.t < t && e.elo >= 2800 + marca));
  hist.forEach(([p, h]) => {
    let desde = h.length ? h[0].t : 0;
    h.forEach((e, i) => {
      const marca100 = Math.floor((e.elo - 2800) / 100) * 100;
      if (!i || marca100 < 100 || h[i - 1].elo >= 2800 + marca100) return;
      let j = i - 1;   // última vez que estuvo en esa marca o más
      while (j >= 0 && h[j].elo < 2800 + marca100) j--;
      const repetido = j >= 0;
      if (repetido && e.t - h[j + 1].t <= 3 * 864e5) return;   // volvió demasiado pronto
      const l = partidas.get(p).filter(x => x[12] * 1000 > desde && x[12] * 1000 <= e.t);
      const clave = [...partidas.get(p)].reverse().find(x => x[2] && x[12] * 1000 <= e.t);
      const primero = !repetido && esPrimero(marca100, e.t);
      const datos = [['Hito', `${marca100} LP`], ['Elo', medalla(e.elo)]];
      if (l.length) datos.push(['Camino', balance(l)], ['KDA', num(resumen(l).kda, 2)]);
      out.push({t:e.t, tipo:'hitos', hito:true, p, color:'#ffc53d', etiqueta:primero ? '👑 Primero del reto' : '★ Hito', emblema:'MASTER', champ:clave ? clave[0] : p.champions?.[0], pie:clave ? `Su última victoria: ${marca(clave)}` : '',
        txt:`¡<b>${esc(p.name)}</b> ${primero ? 'es el primero del reto en llegar' : repetido ? 'volvió' : 'llegó'} a los <span class="nw">${marca100} LP</span> en Maestro!`,
        resumen:l.length ? `${l.length} ${l.length === 1 ? 'partida' : 'partidas'} desde ${desde === h[0].t ? 'el primer registro' : 'su anterior hito'}. Lo que más jugó: ${esc(nombreChamp(masJugado(l)))}.` : '', datos, iconos:l.slice(-10)});
      desde = e.t;
    });
  });
  // adelantamientos: tabla al cierre de cada día (hora de Lima)
  const dias = [...new Set(hist.flatMap(([, h]) => h.map(e => dia(e.t))))].sort(), actual = new Map();
  let antes = null;
  dias.forEach(d => {
    let fin = 0;
    hist.forEach(([p, h]) => h.filter(e => dia(e.t) === d).forEach(e => { actual.set(p, e.elo); fin = Math.max(fin, e.t); }));
    const orden = [...actual].sort((a, b) => b[1] - a[1]).map(x => x[0]);
    if (antes) orden.forEach((p, i) => {
      const pasados = antes.includes(p) ? orden.slice(i + 1).filter(q => antes.includes(q) && antes.indexOf(q) < antes.indexOf(p)) : [];
      if (!pasados.length) return;
      const hoy = partidas.get(p).filter(x => dia(x[12] * 1000) === d);
      const gano = [...hoy].reverse().find(x => x[2]);
      const clave = gano || [...partidas.get(p)].reverse().find(x => x[2] && x[12] * 1000 <= fin);
      const datos = [['Puesto', `${antes.indexOf(p) + 1}.º → ${i + 1}.º`], ['Elo', medalla(actual.get(p))],
        ['Ventaja', `${Math.round(actual.get(p) - actual.get(pasados[0]))} LP sobre ${esc(pasados[0].name)}`]];
      if (hoy.length) datos.push(['Ese día', balance(hoy)]);
      out.push({t:fin, tipo:'pasos', p, color:'#ffe100', etiqueta:'Adelantamiento', otros:pasados, emblema:tierDe(actual.get(p)), champ:clave ? clave[0] : p.champions?.[0], pie:gano ? `Ganó con ${marca(gano)}` : clave ? `Su última victoria: ${marca(clave)}` : '',
        txt:`<b>${esc(p.name)}</b> pasó a ${pasados.map(q => esc(q.name)).join(' y ')} y quedó ${i + 1}.º`, resumen:gano ? '' : 'No ganó partidas ese día: subió de puesto porque el otro perdió LP.', datos, iconos:hoy.slice(-10)});
    });
    antes = orden;
  });
  players.forEach(p => {
    const l = partidas.get(p), lp = lpPorPartida(p);
    let n = 0;
    l.forEach((x, i) => {
      if (x[11] > 0) {
        const min = x[10] / 60;
        out.push({t:x[12] * 1000, tipo:'pentas', p, id:ids.get(x), color:'#b57bff', etiqueta:'Pentakill', champ:x[0],
          txt:`¡Pentakill de <b>${esc(p.name)}</b> con ${esc(nombreChamp(x[0]))}!`,
          pie:`Con ${marca(x)}`,
          resumen:`${x[2] ? 'Victoria' : 'Derrota'} en ${reloj(x[10])}${ROL[x[1]] ? ` jugando ${ROL[x[1]]}` : ''}.`,
          datos:[['K / D / A', `${x[4]}/${x[5]}/${x[6]}`], ['Daño', x[8].toLocaleString('es-PE')], ['CS', `${x[7]} (${(x[7] / min).toFixed(1)}/min)`], ['Visión', x[9]]],
          build:buildDe([x])});
      }
      n = i && l[i - 1][2] === x[2] ? n + 1 : 1;
      if (n >= 5 && (!l[i + 1] || l[i + 1][2] !== x[2])) {
        const r = l.slice(i - n + 1, i + 1), s = resumen(r), conLp = r.filter(y => lp.has(y));
        const datos = [['KDA', num(s.kda, 2)], ['K / D / A', `${num(s.k)} / ${num(s.d)} / ${num(s.a)}`], ['Daño/min', num(s.dmg, 0)]];
        if (conLp.length === r.length) datos.push(['LP aprox.', signo(conLp.reduce((t, y) => t + lp.get(y).lp, 0))]);
        out.push({t:x[12] * 1000, tipo:'rachas', p, color:x[2] ? '#35c788' : '#ff5d6c', etiqueta:x[2] ? 'Racha ganadora' : 'Mala racha', champ:x[0], pie:`La última fue con ${marca(x)}`,
          txt:`<b>${esc(p.name)}</b> ${x[2] ? 'encadenó' : 'sufrió'} ${n} ${x[2] ? 'victorias' : 'derrotas'} seguidas`,
          resumen:`Entre el ${fechaCorta(r[0][12])} y el ${fechaCorta(x[12])}. Lo que más jugó: ${esc(nombreChamp(masJugado(r)))}.`, datos, iconos:r.slice(-12)});
      }
    });
  });
  return out.sort((a, b) => b.t - a.t);
}
function tarjetaNoticia(n, grande){
  const foto = p => `<img src="${icon(p.profileIconId)}" alt="${esc(p.name)}" title="${esc(p.name)}">`;
  return `<li class="nt${grande ? ' grande' : ''}${n.hito ? ' hito' : ''}" style="--c:${n.color}">
    <div class="nt-foto"${n.champ ? ` style="background-image:linear-gradient(transparent 30%,#121212),${fondos(n.champ)}"` : ''}>
      <span class="nt-tipo">${n.etiqueta}</span><time>${fechaCorta(n.t / 1000)}</time>
      <div class="nt-caras">${foto(n.p)}${(n.otros || []).length ? `<i>▲</i>${n.otros.slice(0, 3).map(foto).join('')}` : ''}${n.emblema ? cresta(n.emblema) : ''}</div></div>
    ${n.pie ? `<div class="nt-pie">${n.champ ? miniCampeon(n.champ) : ''}${n.pie}</div>` : ''}
    <div class="nt-txt"><h3>${n.txt}</h3>${n.resumen ? `<p>${n.resumen}</p>` : ''}
      <dl>${n.datos.map(([t, v]) => `<div><dt>${t}</dt><dd>${v}</dd></div>`).join('')}</dl>
      ${n.iconos?.length ? `<div class="nt-juegos">${n.iconos.map(x => `<span class="${x[2] ? 'v' : 'd'}" title="${esc(nombreChamp(x[0]))} ${x[4]}/${x[5]}/${x[6]} · ${x[2] ? 'victoria' : 'derrota'}">${miniCampeon(x[0])}</span>`).join('')}</div>` : ''}
      ${n.build || ''}</div></li>`;
}
function pintarNoticias(){
  const l = noticias().filter(n => filtroNoti === 'todo' || n.tipo === filtroNoti);
  $('#notiFiltros').innerHTML = [['todo', 'Todo'], ['hitos', '★ Hitos'], ['rangos', 'Rangos'], ['pasos', 'Adelantamientos'], ['pentas', 'Pentakills'], ['rachas', 'Rachas']]
    .map(([k, t]) => `<button class="${k === filtroNoti ? 'activa' : ''}" onclick="filtroNoti='${k}';verNoti=9;pintarNoticias()">${t}</button>`).join('');
  $('#notiLista').innerHTML = l.slice(0, verNoti).map((n, i) => tarjetaNoticia(n, !i)).join('') || '<li class="note">Todavía no hay noticias aquí.</li>';
  $('#notiMas').hidden = l.length <= verNoti;
}

function duos(){
  const n = players.map(p => [p, new Map(juegos(p.id).filter(x => x[10] >= 600).map(x => [x[12], x]))]), l = [];
  n.forEach(([p, mias], i) => n.slice(i + 1).forEach(([q, otras]) => {
    let g = 0, w = 0;
    mias.forEach((x, t) => { const y = otras.get(t); if (y && y[3] === x[3]) { g++; w += x[2]; } });
    if (g >= 5) l.push({p, nombre:`${p.name} + ${q.name}`, g, wr:w / g, v:`${Math.round(w / g * 100)}%`, ctx:`${w}V ${g - w}D juntos`});
  }));
  l.sort((a, b) => b.wr - a.wr || b.g - a.g);
  $('#duos').innerHTML = tarjeta('Mejor dúo', l, '#35c788') + tarjeta('Peor dúo', [...l].reverse(), '#ff5d6c');
}
($('#highlights').nextElementSibling?.classList.contains('como') ? $('#highlights').nextElementSibling : $('#highlights')).insertAdjacentHTML('afterend',
  `<h3 class="sub-d">Récords de una partida</h3><div id="records"></div>
   <h3 class="sub-d">Salón de la vergüenza</h3><div id="verguenza"></div>
   <h3 class="sub-d">Mejor y peor dúo</h3><div class="hl" id="duos"></div>
   <p class="note como">Dúos: winrate en el mismo equipo, con al menos 5 partidas juntos. Todo cuenta solo partidas del reto, sin remakes.</p>`);
const extrasDestacados = destacadosExtra;
destacadosExtra = function(){ extrasDestacados(); ponerApodos(); records(); duos(); pintarNoticias(); };
