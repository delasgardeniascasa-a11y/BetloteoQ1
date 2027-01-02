/* ============ Temporadas: la misma página sirve para 2026 y 2027. Se carga en el <head> ============
   index.html?temporada=2026  → el reto 2026, guardado tal como quedó
   index.html?temporada=2027  → la temporada nueva (portada automática desde el 8 de enero)
   index.html?prueba=2026-12-20 → vista de prueba de 2027 usando partidas ya jugadas desde esa fecha */
const TEMP = (() => {
  const q = new URLSearchParams(location.search), prueba = q.get('prueba'), pedida = q.get('temporada');
  const nueva = !!prueba || pedida === '2027' || (pedida !== '2026' && !q.has('ensayo') && Date.now() >= Date.parse('2027-01-08T00:00:00-05:00'));
  const cierre = '2027-01-06T21:59:00-05:00';
  const corte = Date.parse(prueba ? prueba + 'T00:00:00-05:00' : cierre);
  const d = new Date((prueba ? corte : Date.parse('2027-01-07T00:00:00-05:00')) - 5 * 36e5);
  const dia = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) + 5 * 36e5;   // primer día, 00:00 en Lima
  return {nueva, prueba, corte, dia, cierre, lunes:dia - (d.getUTCDay() + 6) % 7 * 864e5,
    inicio:nueva ? corte / 1000 : 1791360780, fin:nueva ? '2027-12-31T23:59:00-05:00' : cierre};
})();

/* En la temporada nueva cada jugador arranca en Hierro IV y solo cuentan las partidas nuevas */
TEMP.preparar = async function(players){
  const s = await fetch('season.json?' + Date.now(), {cache:'no-store'}).then(r => r.ok ? r.json() : null).catch(() => null);
  const partidas = Object.values(s?.matches || {});
  players.forEach(p => {
    const l = partidas.map(m => m[p.id]).filter(x => x && x[12] * 1000 >= TEMP.corte).sort((a, b) => a[12] - b[12]);
    const h = (p.history || []).filter(e => e.tier && e.wins != null).sort((a, b) => Date.parse(a.run) - Date.parse(b.run));
    const desde = l.length ? (l[0][12] + l[0][10]) * 1000 : Infinity;
    if (TEMP.prueba) {   // la prueba usa los rangos reales de esa fecha
      const antes = h.filter(e => Date.parse(e.run) <= TEMP.corte).pop() || h[0];
      p.baseline = antes; p.history = h.filter(e => e.run >= (antes?.run || ''));
    } else {
      p.baseline = {run:new Date(TEMP.corte).toISOString(), tier:'IRON', division:'IV', lp:0, wins:0, losses:0};
      p.history = h.filter(e => Date.parse(e.run) >= desde);
      const u = p.history[p.history.length - 1] || p.baseline;
      Object.assign(p, {tier:u.tier, division:u.division, lp:u.lp, wins:u.wins, losses:u.losses});
    }
    if (p.recent) p.recent = p.recent.filter(r => r.ts >= TEMP.corte);
    let n = 0; while (p.recent && n < p.recent.length && p.recent[n].win === p.recent[0].win) n++;
    p.streak = p.recent?.[0]?.win ? n : -n;
  });
};

/* Rótulos y botón para pasar de una temporada a otra */
addEventListener('DOMContentLoaded', () => {
  const ir = document.querySelector('#irTemporada');
  if (ir && (TEMP.nueva || Date.now() >= Date.parse(TEMP.cierre))) {
    ir.hidden = false;
    ir.href = 'index.html?temporada=' + (TEMP.nueva ? '2026' : '2027');
    ir.textContent = TEMP.nueva ? '🏆 2026' : '2027 →';
  }
  if (!TEMP.nueva) return;
  document.title = 'BetloteoQ · Temporada 2027';
  const sub = document.querySelector('.sub');
  if (sub) sub.textContent = (TEMP.prueba ? 'VISTA DE PRUEBA. ' : '') + 'Temporada 2027 de SoloQ entre los 10 amigos: rango, LP, winrate y evolución del Elo.';
});

/* ============ Apartado «Partidas»: los 10 jugadores y los LP de cada una ============ */
/* La API de Riot no da los LP por partida: salen de comparar dos lecturas del bot */
function lpDePartidas(p){
  const out = new Map(), estimado = lpPorPartida(p);
  if (!p._base) return out;
  const m = [p._base, ...realHistory(p).filter(e => e.t > p._base.t)], g = juegos(p.id);
  g.forEach(x => {
    const fin = (x[12] + x[10]) * 1000, i = m.findIndex(e => e.t >= fin);
    if (i < 1) return;
    const a = m[i - 1], b = m[i], solo = g.filter(y => { const f = (y[12] + y[10]) * 1000; return f > a.t && f <= b.t; }).length === 1;
    if (solo && b.wins + b.losses - a.wins - a.losses === 1) out.set(x, {v:Math.round(b.elo - a.elo), exacto:true});
    else if (estimado.has(x)) out.set(x, {v:Math.round(estimado.get(x).lp), exacto:false});
  });
  return out;
}
window.pintarPartidas = function(){
  const caja = document.querySelector('#partidas');
  if (!caja || !players.length) return;
  const lp = new Map(players.map(p => [p.id, lpDePartidas(p)]));
  const lista = Object.entries(SEASON.matches).filter(([, m]) => Object.values(m).some(x => x[12] >= TEMP.inicio))
    .sort((a, b) => Object.values(b[1])[0][12] - Object.values(a[1])[0][12]);
  const objeto = i => i ? `<img src="${champImg('Ahri').replace(/champion\/.*$/, `item/${i}.png`)}" alt="" loading="lazy">` : '<i></i>';
  const textoLp = v => !v ? '<em class="pt-lp">LP pendiente</em>'
    : `<em class="pt-lp ${v.v >= 0 ? 'sube' : 'baja'}">${v.exacto ? '' : '≈ '}${v.v >= 0 ? '+' : ''}${v.v} LP</em>`;
  const partida = ([id, m]) => {
    const d = SEASON.duelos?.[id], uno = Object.values(m)[0];
    const nuestros = Object.entries(m).map(([pid, x]) => { const p = byId(+pid); return p ? `<span class="pt-j">${miniCampeon(x[0])}<span><b>${esc(p.name)}</b>
      <small><strong class="${x[2] ? 'sube' : 'baja'}">${x[2] ? 'Victoria' : 'Derrota'}</strong> · ${x[4]}/${x[5]}/${x[6]}</small>${textoLp(lp.get(p.id).get(x))}</span></span>` : ''; }).join('');
    const equipo = t => { const l = d.p.filter(q => q[2] === t);
      return `<h4 class="${l[0]?.[3] ? 'gano' : 'perdio'}">${l[0]?.[3] ? 'Victoria' : 'Derrota'} · equipo ${t === 100 ? 'azul' : 'rojo'}</h4>${l.map(q =>
        `<div class="jug ${q[11] ? 'yo' : ''}">${miniCampeon(q[1])}<span><b>${esc(q[0])}</b><small>${q[7]} CS · ${q[8].toLocaleString('es-PE')} daño · ${(q[9] / 1000).toFixed(1)}k oro</small></span><strong>${q[4]}/${q[5]}/${q[6]}</strong><div class="objs">${q[10].map(objeto).join('')}</div></div>`).join('')}`; };
    return `<details class="pt"><summary><small>${new Date(uno[12] * 1000).toLocaleString('es-PE', {day:'numeric', month:'short', hour:'numeric', minute:'2-digit', timeZone:'America/Lima'})} · ${reloj(uno[10])}</small><div class="pt-nuestros">${nuestros}</div><u>Ver los 10 jugadores</u></summary>
      ${d ? equipo(100) + equipo(200) : '<p class="note">Los 10 jugadores aparecerán cuando el bot descargue esta partida.</p>'}</details>`;
  };
  const abiertas = new Set([...caja.querySelectorAll('details[open]')].map(x => x.dataset.id));
  caja.innerHTML = `<div class="card-h"><div><h2>Partidas</h2><p>Todas las SoloQ de la temporada. «≈» significa LP estimados.</p></div></div>
    ${lista.length ? `<div data-tandas="10">${lista.map(partida).join('')}</div>` : '<p class="note">Todavía no hay partidas en esta temporada.</p>'}`;
};
