/* ============ Gala de cierre (bloqueada hasta FIN) y Recta final ============
   Ensayo privado: abrir la web con ?ensayo al final de la dirección, antes de #gala. */
(function(){
const caja = document.querySelector('#gala'), recta = document.querySelector('#recta');
document.head.insertAdjacentHTML('beforeend', '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Marcellus&family=Barlow:wght@400;500;700&display=swap">');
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

/* arte del campeón (si no carga el centrado, queda el splash normal) */
const splash = n => n ? `style="background-image:url('https://cdn.communitydragon.org/latest/champion/${champId(n) === 'Fiddlesticks' ? 9 : champId(n)}/splash-art/centered'),${fondos(n)}"` : '';
const favorito = (p, i = 0) => { const l = champsDe(p.id); return l[i]?.n || l[0]?.n || (p.champions || [])[0]; };
const ICONOS = {
  cohete:'M12 2c4 3 5 8 3 13H9C7 10 8 5 12 2Zm-3 10-4 4 1 4 3-3m8-5 4 4-1 4-3-3M10 19l2 3 2-3M12 7v3',
  diana:'M12 3a9 9 0 1 0 9 9M12 7a5 5 0 1 0 5 5M12 12l8-8m0 0h-4m4 0v4',
  mando:'M7 7h10c4 0 6 11 3 11-2 0-3-3-4-3H8c-1 0-2 3-4 3-3 0-1-11 3-11Zm1 3v4m-2-2h4m6-1h.1m2 2h.1',
  llama:'M12 2c1 5 7 7 7 13a7 7 0 0 1-14 0c0-3 2-5 3-6 0 2 1 3 2 3 2-3 0-6 2-10Z',
  luna:'M20 15A9 9 0 1 1 10 3a7 7 0 0 0 10 12Z',
  estrella:'M12 2l3 7 7 .5-5.500 4.500 2 7.500-6.500-4-6.500 4 2-7.500L2 9.500 9 9Z',
  espadas:'M4 4l11 11m-2 3 5-5m-2 2 5 5M20 4 9 15m2 3-5-5m2 2-5 5M4 4v3m0-3h3m13 0v3m0-3h-3',
  calavera:'M12 3c-5 0-8 3-8 8 0 3 2 4 3 5v4h10v-4c1-1 3-2 3-5 0-5-3-8-8-8ZM9 11h.1m6 0h.1M10 20v-3m4 3v-3',
  escudo:'M12 2 4 5v7c0 5 4 8 8 10 4-2 8-5 8-10V5Zm-3 10 2 2 4-4',
  ojo:'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Zm10-3a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z'};

function premios(){
  const datos = players.map(p => {
    const g = validas(p); let v = 0, d = 0, mv = 0, md = 0, cv, cd;
    g.forEach(x => { if (x[2]) { v++; d = 0; } else { d++; v = 0; } if (v > mv) { mv = v; cv = x[0]; } if (d > md) { md = d; cd = x[0]; } });
    const s = resumen(g), suma = i => g.reduce((t, x) => t + x[i], 0), top = f => [...g].sort((a, b) => f(b) - f(a))[0]?.[0];
    return {p, n:g.length, mv, md, cv, cd, kills:suma(4), muertes:suma(5), pentas:suma(11), kda:s.kda, vis:g.length ? suma(9) / (suma(10) / 60) : 0,
      cp:g.find(x => x[11] > 0)?.[0], ck:top(x => x[4]), cm:top(x => x[5]), ci:top(x => (x[4] + x[6]) / Math.max(1, x[5])), co:top(x => x[9])};
  });
  const gana = (icono, titulo, f, champ, texto, min = 1) => {
    const x = datos.filter(d => d.n >= min && f(d) > 0).sort((a, b) => f(b) - f(a))[0];
    return x && {icono, titulo, p:x.p, champ:champ(x) || favorito(x.p), v:texto(x)};
  };
  const c = rankingCampeones()[0], sube = [...players].sort((a, b) => b._gain - a._gain)[0];
  return [
    sube && {icono:'cohete', titulo:'El cohete', p:sube, champ:favorito(sube, 1), v:`${fmtSigned(sube._gain)} LP en el reto`},
    c && {icono:'diana', titulo:'Maestro de su campeón', p:c.p, champ:c.n, v:`${wr(c.s)} de victorias en ${c.s.g} partidas`},
    gana('mando', 'El más vicioso', d => d.n, d => favorito(d.p), d => `${d.n} partidas`),
    gana('llama', 'Racha de fuego', d => d.mv, d => d.cv, d => `${d.mv} victorias seguidas`),
    gana('luna', 'La noche más larga', d => d.md, d => d.cd, d => `${d.md} derrotas seguidas`),
    gana('estrella', 'Rey de las pentakills', d => d.pentas, d => d.cp, d => `${d.pentas} ${d.pentas === 1 ? 'pentakill' : 'pentakills'}`),
    gana('espadas', 'El carnicero', d => d.kills, d => d.ck, d => `${miles(d.kills)} asesinatos`),
    gana('calavera', 'El donador oficial', d => d.muertes, d => d.cm, d => `${miles(d.muertes)} muertes`),
    gana('escudo', 'El intocable', d => d.kda, d => d.ci, d => `KDA de ${num(d.kda, 2)}`, 20),
    gana('ojo', 'Ojo de halcón', d => d.vis, d => d.co, d => `${num(d.vis, 2)} de visión por minuto`, 20),
  ].filter(Boolean);
}

/* copa con laureles, dibujada en SVG */
function trofeo(){
  const hojas = [-1, 1].map(s => Array.from({length:9}, (_, i) => {
    const a = (25 + i * 15) * Math.PI / 180, x = 120 + s * 96 * Math.sin(a), y = 92 + 80 * Math.cos(a), giro = s * (90 - 25 - i * 15);
    return [-1, 1].map(l => `<ellipse cx="${x}" cy="${y + l * 6}" rx="13" ry="4.500" transform="rotate(${giro + l * 28} ${x} ${y + l * 6})"/>`).join('');
  }).join('')).join('');
  return `<svg class="copa" viewBox="0 0 240 190" aria-hidden="true"><defs><linearGradient id="oro" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff3c4"/><stop offset=".35" stop-color="#e3b650"/><stop offset=".6" stop-color="#8d6420"/><stop offset=".8" stop-color="#f6d98a"/><stop offset="1" stop-color="#a9782a"/></linearGradient></defs>
    <g fill="url(#oro)">${hojas}<path d="M76 26h88c0 50-14 76-36 84v26c0 8 8 12 20 14v10H92v-10c12-2 20-6 20-14v-26C90 102 76 76 76 26Z"/><rect x="80" y="164" width="80" height="18" rx="2"/></g>
    <path d="M78 40H56c0 28 14 44 36 48M162 40h22c0 28-14 44-36 48" fill="none" stroke="url(#oro)" stroke-width="8" stroke-linecap="round"/>
    <path d="M120 42l7 15 16 2-12 11 3 16-14-8-14 8 3-16-12-11 16-2Z" fill="#0a1428"/><path d="M86 32c2 34 8 52 18 62" fill="none" stroke="#fff8dc" stroke-width="3" opacity=".7"/></svg>`;
}

function podio(titulo, l, texto){
  return `<h3>${titulo}</h3><div class="gala-podio">${l.slice(0, 3).map((x, i) =>
    `<button class="p${i + 1}" onclick="openPlayer(${x.p.id})"><span class="arte" ${splash(favorito(x.p))}></span><span class="pie">${foto(x.p)}<small>${['Campeón', 'Segundo lugar', 'Tercer lugar'][i]}</small><b>${esc(x.p.name)}</b><span>${texto(x.v)}</span></span></button>`).join('')}</div>`;
}

function reloj(){
  const falta = Math.max(0, Date.parse(FIN) - Date.now());
  const partes = [[Math.floor(falta / 864e5), 'días'], [Math.floor(falta / 36e5) % 24, 'horas'], [Math.floor(falta / 6e4) % 60, 'minutos'], [Math.floor(falta / 1e3) % 60, 'segundos']];
  const r = caja.querySelector('.gala-reloj');
  if (r) r.innerHTML = partes.map(([v, t]) => `<div><b>${String(v).padStart(2, '0')}</b><span>${t}</span></div>`).join('');
}

function pintar(){
  pintarRecta();
  const portada = extra => `<header class="gala-portada" ${splash('Leona')}><div>${trofeo()}<h2>Gala de cierre</h2>${extra}</div></header>`;
  if (!abierta()) {
    caja.innerHTML = `<div class="gala">${portada(`<p>Los sobres siguen sellados. Se abren en</p><div class="gala-reloj" role="timer"></div><p class="cuando">Miércoles 6 de enero de 2027, 9:59 p. m. (hora de Lima)</p>`)}</div>`;
    reloj(); return;
  }
  if (!players.length || !Object.keys(SEASON.matches).length) { caja.innerHTML = `<div class="gala">${portada('<p>Abriendo los sobres…</p>')}</div>`; return; }
  const provisional = Math.max(...players.map(p => Date.parse(p.lastSync) || 0)) < Date.parse(FIN);
  caja.innerHTML = `<div class="gala">${portada(`<p>${ensayo ? 'Ensayo con las cifras de hoy. Todavía no son las finales.' : provisional ? 'Resultados provisionales: falta la última actualización del bot.' : 'BetloteoQ, del 7 de octubre al 6 de enero'}</p>`)}
    ${podio('Torneo por elo', porElo(), eloTexto)}${podio('Torneo por puntos', porPuntos(), v => `${miles(v)} puntos`)}
    <h3>Premios de la noche</h3><div class="gala-premios">${premios().map(x =>
      `<button onclick="openPlayer(${x.p.id})"><span class="arte" ${splash(x.champ)}></span><i><svg viewBox="0 0 24 24"><path d="${ICONOS[x.icono]}"/></svg></i><small>${x.titulo}</small><b>${esc(x.p.name)}</b><span>${esc(x.v)}</span></button>`).join('')}</div></div>`;
}

window.pintarGala = pintar;
let estaba = abierta();
setInterval(() => { if (!estaba && abierta()) { estaba = true; location.reload(); } else if (!estaba) reloj(); }, 1000);
pintar();
})();
