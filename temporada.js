/* ============ Temporada 2027: todo sale de players.json y season.json, contando desde el cierre de 2026 ============ */
(function(){
const prueba = new URLSearchParams(location.search).get('prueba');   // ?prueba=2026-12-20 para ver la página con datos ya jugados
const CORTE = Date.parse(prueba ? prueba + 'T00:00:00-05:00' : '2027-01-06T21:59:00-05:00');
const LIGAS = ['IRON','BRONZE','SILVER','GOLD','PLATINUM','EMERALD','DIAMOND','MASTER','GRANDMASTER','CHALLENGER'];
const NOMBRE = ['Hierro','Bronce','Plata','Oro','Platino','Esmeralda','Diamante','Maestro','Gran Maestro','Retador'];
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let version = '15.24.1';
const champ = n => `<img src="https://ddragon.leagueoflegends.com/cdn/${version}/img/champion/${n === 'FiddleSticks' ? 'Fiddlesticks' : n}.png" alt="${esc(nombreChamp(n))}" title="${esc(nombreChamp(n))}" loading="lazy">`;
const jug = p => `<span class="t-j"><img src="https://ddragon.leagueoflegends.com/cdn/${version}/img/profileicon/${p.profileIconId || 1}.png" alt="" loading="lazy">${esc(p.name)}</span>`;
const pct = (w, n) => n ? Math.round(w / n * 100) + '%' : '—';
const kda = l => { const d = l.reduce((s, x) => s + x[5], 0); return l.length ? (l.reduce((s, x) => s + x[4] + x[6], 0) / Math.max(1, d)).toFixed(2) : '—'; };
const fecha = t => new Date(t).toLocaleString('es-PE', {day:'numeric', month:'short', hour:'numeric', minute:'2-digit', timeZone:'America/Lima'});
const vacio = '<p class="t-nota">Todavía no hay partidas de la temporada nueva.</p>';

function preparar(players, season){
  const filas = Object.entries(season.matches || {});
  return players.map(p => {
    // partidas nuevas, de la más reciente a la más antigua
    const g = filas.map(([id, m]) => m[p.id] && {id, x:m[p.id]}).filter(f => f && f.x[12] * 1000 >= CORTE).sort((a, b) => b.x[12] - a.x[12]);
    const l = g.map(f => f.x);
    // el rango solo vale si se midió después de su primera partida nueva
    const desde = l.length ? (l[l.length - 1][12] + l[l.length - 1][10]) * 1000 : Infinity;
    const r = (p.history || []).filter(e => Date.parse(e.run) >= desde && LIGAS.includes(e.tier)).sort((a, b) => Date.parse(a.run) - Date.parse(b.run)).pop();
    let elo = -1;
    if (r) { const t = LIGAS.indexOf(r.tier); elo = t >= 7 ? 2800 + r.lp : t * 400 + {IV:0, III:100, II:200, I:300}[r.division] + r.lp; }
    let racha = 0;
    while (racha < l.length && l[racha][2] === l[0][2]) racha++;
    return {...p, g, l, r, elo, racha, v:l.filter(x => x[2]).length};
  });
}

function tabla(ps){
  const orden = [...ps].sort((a, b) => b.elo - a.elo || b.v - a.v || a.l.length - b.l.length);
  $('#tabla').innerHTML = `<table><thead><tr><th>#</th><th>Jugador</th><th>Rango</th><th>V / D</th><th>Winrate</th><th>KDA</th><th>Racha</th><th>Últimas 5</th><th>Campeones</th></tr></thead><tbody>${orden.map((p, i) => {
    const t = p.r ? LIGAS.indexOf(p.r.tier) : -1;
    const rango = p.r ? `<span class="t-r"><img src="https://wsrv.nl/?url=raw.communitydragon.org/latest/plugins/rcp-fe-lol-static-assets/global/default/images/ranked-emblem/emblem-${p.r.tier.toLowerCase()}.png&trim=10&w=64" alt="">${NOMBRE[t]}${t < 7 ? ' ' + p.r.division : ''} · ${p.r.lp} LP</span>` : 'Sin clasificar';
    const usados = {}; p.l.forEach(x => usados[x[0]] = (usados[x[0]] || 0) + 1);
    return `<tr><td>${i + 1}</td><td>${jug(p)}</td><td>${rango}</td><td>${p.v} / ${p.l.length - p.v}</td><td>${pct(p.v, p.l.length)}</td><td>${kda(p.l)}</td>
      <td class="${!p.l.length ? '' : p.l[0][2] ? 'up' : 'down'}">${p.racha ? p.racha + (p.l[0][2] ? ' V' : ' D') : '—'}</td>
      <td class="t-form">${p.l.slice(0, 5).map(x => `<i class="${x[2] ? 'g' : ''}" title="${x[2] ? 'Victoria' : 'Derrota'}"></i>`).join('') || '—'}</td>
      <td class="t-champs">${Object.entries(usados).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([n]) => champ(n)).join('')}</td></tr>`;
  }).join('')}</tbody></table>`;
}

function records(ps){
  const todas = ps.flatMap(p => p.l.map(x => ({p, x})));
  if (!todas.length) return $('#rec').innerHTML = vacio;
  const top = (titulo, valor, texto = valor) => {
    const m = todas.reduce((a, b) => valor(b.x) > valor(a.x) ? b : a);
    return valor(m.x) > 0 ? `<article><small>${titulo}</small><b>${texto(m.x)}</b>${esc(m.p.name)}<small>con ${esc(nombreChamp(m.x[0]))} · ${fecha(m.x[12] * 1000)}</small></article>` : '';
  };
  const serie = (titulo, gano) => {
    let mejor = {n:0};
    ps.forEach(p => { let n = 0; p.l.forEach(x => { n = !!x[2] === gano ? n + 1 : 0; if (n > mejor.n) mejor = {n, p}; }); });
    return mejor.n > 1 ? `<article><small>${titulo}</small><b>${mejor.n}</b>${esc(mejor.p.name)}<small>partidas seguidas</small></article>` : '';
  };
  const n = v => v.toLocaleString('es-PE');
  $('#rec').innerHTML = top('Más asesinatos', x => x[4]) + top('Más asistencias', x => x[6]) + top('Más muertes 💀', x => x[5])
    + top('Más daño a campeones', x => x[8], x => n(x[8])) + top('Más súbditos', x => x[7]) + top('Más visión', x => x[9])
    + top('Pentakills en una partida', x => x[11]) + serie('Mejor racha de victorias', true) + serie('Peor racha de derrotas 💀', false);
}

function campeones(ps){
  const m = new Map();
  ps.forEach(p => p.l.forEach(x => { const k = p.id + x[0], c = m.get(k) || {p, n:x[0], l:[]}; c.l.push(x); m.set(k, c); }));
  const f = [...m.values()].sort((a, b) => b.l.length - a.l.length || b.l.filter(x => x[2]).length - a.l.filter(x => x[2]).length);
  $('#champs').innerHTML = f.length ? `<table><thead><tr><th>Campeón</th><th>Jugador</th><th>Partidas</th><th>Winrate</th><th>KDA</th></tr></thead><tbody data-tandas="10">${f.map(c =>
    `<tr><td class="t-champs">${champ(c.n)}${esc(nombreChamp(c.n))}</td><td>${esc(c.p.name)}</td><td>${c.l.length}</td><td>${pct(c.l.filter(x => x[2]).length, c.l.length)}</td><td>${kda(c.l)}</td></tr>`).join('')}</tbody></table>` : vacio;
}

function cara(ps){
  const a = $('#a'), b = $('#b');
  a.innerHTML = b.innerHTML = ps.map(p => `<option value="${p.id}">${esc(p.name)}</option>`).join('');
  b.selectedIndex = 1;
  const ver = () => {
    const [p, q] = [a, b].map(s => ps.find(x => x.id == s.value));
    if (p === q) return $('#vs').innerHTML = '<p class="t-nota">Elige dos jugadores distintos.</p>';
    const otras = new Map(q.g.map(f => [f.id, f.x])), j = p.g.filter(f => otras.has(f.id));
    const contra = j.filter(f => otras.get(f.id)[3] !== f.x[3]), juntos = j.filter(f => otras.get(f.id)[3] === f.x[3]);
    const gp = contra.filter(f => f.x[2]).length, gj = juntos.filter(f => f.x[2]).length;
    $('#vs').innerHTML = j.length ? `<div class="t-grid"><article><small>Como rivales</small><b>${gp} – ${contra.length - gp}</b>${esc(p.name)} vs ${esc(q.name)}</article>
      <article><small>En el mismo equipo</small><b>${juntos.length}</b>${gj} victorias · ${juntos.length - gj} derrotas</article></div>` : '<p class="t-nota">Todavía no coincidieron en una partida.</p>';
  };
  a.onchange = b.onchange = ver; ver();
}

function partidas(ps){
  const f = ps.flatMap(p => p.l.map(x => ({p, x}))).sort((a, b) => b.x[12] - a.x[12]).slice(0, 60);
  $('#lista').innerHTML = f.length ? `<div data-tandas="10">${f.map(({p, x}) => `<div class="t-p"><span class="t-champs">${champ(x[0])}</span><span><b>${esc(p.name)}</b><small>${esc(nombreChamp(x[0]))} · ${x[4]}/${x[5]}/${x[6]} · ${fecha(x[12] * 1000)}</small></span><b class="${x[2] ? 'up' : 'down'}">${x[2] ? 'Victoria' : 'Derrota'}</b></div>`).join('')}</div>` : vacio;
}

const json = u => fetch(u, {cache:'no-store'}).then(r => { if (!r.ok) throw new Error(u); return r.json(); });
(async () => {
  try {
    const [players, season, v] = await Promise.all([json('players.json?' + Date.now()), json('season.json?' + Date.now()),
      json('https://ddragon.leagueoflegends.com/api/versions.json').catch(() => null)]);
    if (v) version = v[0];
    const ps = preparar(players, season);
    tabla(ps); records(ps); campeones(ps); cara(ps); partidas(ps);
    const ultima = Math.max(0, ...players.map(p => Date.parse(p.lastSync) || 0));
    $('#estado').textContent = (prueba ? 'VISTA DE PRUEBA · ' : '') + (ultima ? 'Actualizado: ' + fecha(ultima) : 'SoloQ entre amigos · LAS');
  } catch (e) {
    $('#estado').textContent = 'No se pudieron cargar los datos. Recarga la página.';
    console.error(e);
  }
})();
})();
