/* ============ Gala de cierre (bloqueada hasta FIN) y Recta final ============
   Ensayo privado: abrir la web con ?ensayo al final de la dirección, antes de #gala. */
(function(){
const caja = document.querySelector('#gala'), recta = document.querySelector('#recta');
const ensayo = new URLSearchParams(location.search).has('ensayo');
const abierta = () => ensayo || Date.now() >= Date.parse(FIN);
const foto = p => `<img src="${icon(p.profileIconId)}" alt="">`;
const miles = v => v.toLocaleString('es-PE');
const validas = p => juegos(p.id).filter(x => x.length >= 13 && x[10] >= 600).sort((a, b) => a[12] - b[12]);
const porElo = () => players.map(p => ({p, v:p._elo})).sort((a, b) => b.v - a.v);
const porPuntos = () => { const b = bonosSemanales().total;
  return players.map(p => ({p, v:puntosReto(p) + b.get(p.id) + puntosPorRendimiento(p)})).sort((a, b) => b.v - a.v); };

function pintarRecta(){
  const falta = Date.parse(FIN) - Date.now();
  if (falta <= 0 || !players.length) { recta.innerHTML = ''; recta.classList.add('vacia'); return; }
  recta.classList.remove('vacia');
  const columna = (titulo, l, unidad, pelea) => `<div><h3>${titulo}</h3><ol>${l.map((x, i) => {
    const d = i ? Math.round(l[i - 1].v - x.v) : 0;
    return `<li class="${i && d <= pelea ? 'pelea' : ''}" onclick="openPlayer(${x.p.id})"><em>${i + 1}</em>${foto(x.p)}<span><b>${esc(x.p.name)}</b><small>${i ? `a ${miles(d)} ${unidad} de ${esc(l[i - 1].p.name)}` : l[1] ? `${miles(Math.round(x.v - l[1].v))} ${unidad} de ventaja` : 'líder'}</small></span>${i && d <= pelea ? '<i>🔥 En pelea</i>' : ''}</li>`; }).join('')}</ol></div>`;
  recta.innerHTML = `<div class="card-h"><div><h2>Recta final</h2><p>Quedan ${Math.floor(falta / 864e5)} días y ${Math.floor(falta / 36e5) % 24} horas. Cuánto le falta a cada uno para alcanzar al de arriba.</p></div></div>
    <div class="recta-cols">${columna('Torneo por elo', porElo(), 'LP', 100)}${columna('Torneo por puntos', porPuntos(), 'puntos', 300)}</div>`;
}

function premios(){
  const datos = players.map(p => {
    const g = validas(p); let v = 0, d = 0, mv = 0, md = 0;
    g.forEach(x => { if (x[2]) { v++; d = 0; } else { d++; v = 0; } mv = Math.max(mv, v); md = Math.max(md, d); });
    const s = resumen(g), suma = i => g.reduce((t, x) => t + x[i], 0);
    return {p, n:g.length, mv, md, kills:suma(4), muertes:suma(5), pentas:suma(11), kda:s.kda, vis:g.length ? suma(9) / (suma(10) / 60) : 0};
  });
  const gana = (icono, titulo, f, texto, min = 1) => {
    const x = datos.filter(d => d.n >= min && f(d) > 0).sort((a, b) => f(b) - f(a))[0];
    return x && {icono, titulo, p:x.p, v:texto(x)};
  };
  const champ = rankingCampeones()[0];
  const sube = [...players].sort((a, b) => b._gain - a._gain)[0];
  return [
    sube && {icono:'🚀', titulo:'El cohete', p:sube, v:`${fmtSigned(sube._gain)} LP en el reto`},
    champ && {icono:'🎯', titulo:'Maestro de su campeón', p:champ.p, v:`${champ.n} · ${wr(champ.s)} en ${champ.s.g} partidas`},
    gana('🎮', 'El más vicioso', d => d.n, d => `${d.n} partidas`),
    gana('🔥', 'Racha de fuego', d => d.mv, d => `${d.mv} victorias seguidas`),
    gana('🧊', 'La noche más larga', d => d.md, d => `${d.md} derrotas seguidas`),
    gana('💥', 'Rey de las pentakills', d => d.pentas, d => `${d.pentas} ${d.pentas === 1 ? 'pentakill' : 'pentakills'}`),
    gana('⚔️', 'El carnicero', d => d.kills, d => `${miles(d.kills)} asesinatos`),
    gana('💀', 'El donador oficial', d => d.muertes, d => `${miles(d.muertes)} muertes`),
    gana('🛡️', 'El intocable', d => d.kda, d => `KDA ${num(d.kda, 2)}`, 20),
    gana('👁️', 'Ojo de halcón', d => d.vis, d => `${num(d.vis, 2)} de visión por minuto`, 20),
  ].filter(Boolean);
}

function podio(titulo, l, texto){
  return `<article class="gala-podio"><h3>${titulo}</h3><div>${[1, 0, 2].filter(i => l[i]).map(i =>
    `<button class="p${i + 1}" onclick="openPlayer(${l[i].p.id})">${i ? '' : '<span class="corona">👑</span>'}${foto(l[i].p)}<b>${esc(l[i].p.name)}</b><small>${texto(l[i].v)}</small><em>${i + 1}.º</em></button>`).join('')}</div></article>`;
}

function reloj(){
  const falta = Math.max(0, Date.parse(FIN) - Date.now());
  const partes = [[Math.floor(falta / 864e5), 'Días'], [Math.floor(falta / 36e5) % 24, 'Horas'], [Math.floor(falta / 6e4) % 60, 'Minutos'], [Math.floor(falta / 1e3) % 60, 'Segundos']];
  const r = caja.querySelector('.gala-reloj');
  if (r) r.innerHTML = partes.map(([v, t]) => `<div><b>${String(v).padStart(2, '0')}</b><span>${t}</span></div>`).join('');
}

function pintar(){
  pintarRecta();
  if (!abierta()) {
    caja.innerHTML = `<div class="gala-sala cerrada"><div class="candado">🔒</div><p class="sobre">BetloteoQ presenta</p><h2>Gala de Cierre</h2>
      <p>La ceremonia de premios se revelará en</p><div class="gala-reloj" role="timer"></div>
      <p class="cuando">Miércoles 6 de enero de 2027 · 9:59 p. m. (hora de Lima)</p></div>`;
    reloj(); return;
  }
  if (!players.length || !Object.keys(SEASON.matches).length) { caja.innerHTML = '<div class="gala-sala"><p>Abriendo los sobres…</p></div>'; return; }
  const provisional = Math.max(...players.map(p => Date.parse(p.lastSync) || 0)) < Date.parse(FIN);
  caja.innerHTML = `<div class="gala-sala"><p class="sobre">BetloteoQ presenta</p><h2>Gala de Cierre</h2>
    ${ensayo ? '<p class="aviso">Ensayo: cifras de hoy, todavía no son las finales.</p>' : provisional ? '<p class="aviso">Resultados provisionales: falta la última actualización del bot.</p>' : ''}
    <div class="gala-podios">${podio('Campeón por elo', porElo(), eloTexto)}${podio('Campeón por puntos', porPuntos(), v => `${miles(v)} puntos`)}</div>
    <h3 class="gala-sub">Premios de la noche</h3><div class="gala-premios">${premios().map((x, i) =>
      `<button style="animation-delay:${i * .12}s" onclick="openPlayer(${x.p.id})"><i>${x.icono}</i><small>${x.titulo}</small>${foto(x.p)}<b>${esc(x.p.name)}</b><span>${esc(x.v)}</span></button>`).join('')}</div></div>`;
}

window.pintarGala = pintar;
let estaba = abierta();
setInterval(() => { if (!estaba && abierta()) { estaba = true; location.reload(); } else if (!estaba) reloj(); }, 1000);
pintar();
})();
