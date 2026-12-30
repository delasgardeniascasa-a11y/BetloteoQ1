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

/* arte del campeón (si no carga el centrado, queda el splash normal) */
const splash = n => n ? `style="background-image:url('https://cdn.communitydragon.org/latest/champion/${champId(n) === 'Fiddlesticks' ? 9 : champId(n)}/splash-art/centered'),${fondos(n)}"` : '';
const favorito = (p, i = 0) => { const l = champsDe(p.id); return l[i]?.n || l[0]?.n || (p.champions || [])[0]; };
function premios(){
  const datos = players.map(p => {
    const g = validas(p); let v = 0, d = 0, mv = 0, md = 0, cv, cd;
    g.forEach(x => { if (x[2]) { v++; d = 0; } else { d++; v = 0; } if (v > mv) { mv = v; cv = x[0]; } if (d > md) { md = d; cd = x[0]; } });
    const s = resumen(g), suma = i => g.reduce((t, x) => t + x[i], 0), top = f => [...g].sort((a, b) => f(b) - f(a))[0]?.[0];
    return {p, n:g.length, mv, md, cv, cd, kills:suma(4), muertes:suma(5), pentas:suma(11), kda:s.kda, vis:g.length ? suma(9) / (suma(10) / 60) : 0,
      cp:g.find(x => x[11] > 0)?.[0], ck:top(x => x[4]), cm:top(x => x[5]), ci:top(x => (x[4] + x[6]) / Math.max(1, x[5])), co:top(x => x[9])};
  });
  const fila = (p, v) => ({p, v});
  const gana = (titulo, emoji, color, f, champ, texto, min = 1) => {
    const l = datos.filter(d => d.n >= min && f(d) > 0).sort((a, b) => f(b) - f(a)).slice(0, 5);
    return l.length && {titulo, emoji, color, champ:champ(l[0]) || favorito(l[0].p), top:l.map(d => fila(d.p, texto(d)))};
  };
  const c = rankingCampeones().slice(0, 5), sube = [...players].sort((a, b) => b._gain - a._gain).slice(0, 5);
  const tabla = (titulo, emoji, color, l, texto) => ({titulo, emoji, color, champ:favorito(l[0].p), top:l.slice(0, 5).map(x => fila(x.p, texto(x.v)))});
  return [
    gana('El donador oficial', '💀', '#ff4d6d', d => d.muertes, d => d.cm, d => `${miles(d.muertes)} muertes`),
    gana('La noche más larga', '🌧️', '#6c8cff', d => d.md, d => d.cd, d => `${d.md} derrotas seguidas`),
    gana('El más vicioso', '🎮', '#b06cff', d => d.n, d => favorito(d.p), d => `${d.n} partidas`),
    gana('El carnicero', '⚔️', '#ff7a2f', d => d.kills, d => d.ck, d => `${miles(d.kills)} asesinatos`),
    gana('Rey de las pentakills', '💥', '#ff3fa4', d => d.pentas, d => d.cp, d => `${d.pentas} ${d.pentas === 1 ? 'pentakill' : 'pentakills'}`),
    gana('Ojo de halcón', '👁️', '#22d3ee', d => d.vis, d => d.co, d => `${num(d.vis, 2)} de visión por minuto`, 20),
    gana('El intocable', '🛡️', '#2dd4a0', d => d.kda, d => d.ci, d => `KDA de ${num(d.kda, 2)}`, 20),
    gana('Racha de fuego', '🔥', '#ff5a36', d => d.mv, d => d.cv, d => `${d.mv} victorias seguidas`),
    c.length && {titulo:'Maestro de su campeón', emoji:'🎯', color:'#a3e635', champ:c[0].n, top:c.map(x => fila(x.p, `${x.n} · ${wr(x.s)} en ${x.s.g}`))},
    sube.length && {titulo:'El cohete', emoji:'🚀', color:'#38bdf8', champ:favorito(sube[0], 1), top:sube.map(p => fila(p, `${fmtSigned(p._gain)} LP`))},
    tabla('Campeón por puntos', '🏅', '#ffa366', porPuntos(), v => `${miles(v)} puntos`),
    tabla('Campeón por elo', '👑', '#ffe100', porElo(), eloTexto),
  ].filter(Boolean);
}

/* recorrido: -1 = portada sellada, 0..n-1 = premios, n = resumen */
let paso = -1, visto = false;
function escena(){
  const l = premios(), n = l.length, x = l[paso];
  const boton = (accion, texto, clase = '') => `<button class="gbtn ${clase}" data-ir="${accion}">${texto}</button>`;
  if (paso < 0) return `<div class="escena" style="--c:#ffe100"><div class="emoji">🎁</div><h3>La gala está por empezar</h3><p>${n} premios sellados. Los campeones se revelan al final.</p>${boton(0, 'Abrir la gala', 'principal')}</div>`;
  if (paso >= n) return `<div class="escena" style="--c:#ffe100"><h3>Todos los ganadores</h3><div class="resumen">${l.map(y => `<button style="--c:${y.color}" onclick="openPlayer(${y.top[0].p.id})"><i>${y.emoji}</i><small>${y.titulo}</small>${foto(y.top[0].p)}<b>${esc(y.top[0].p.name)}</b></button>`).join('')}</div>${boton(-1, 'Ver otra vez')}</div>`;
  const barra = `<div class="puntos" aria-label="Premio ${paso + 1} de ${n}">${l.map((y, i) => `<span class="${i <= paso ? 'on' : ''}"></span>`).join('')}</div>`;
  const cuerpo = visto ? `<ol class="top">${x.top.map((t, i) => `<li class="p${i + 1}" style="animation-delay:${(x.top.length - 1 - i) * .55}s" onclick="openPlayer(${t.p.id})"><em>${i + 1}</em>${foto(t.p)}<b>${esc(t.p.name)}</b><span>${esc(t.v)}</span></li>`).join('')}</ol>`
    : `<button class="sobre" data-ir="ver"><span>❓</span>Toca para revelar</button>`;
  return `<div class="escena" style="--c:${x.color}">${barra}<div class="banner" ${splash(visto ? x.champ : '')}><span class="emoji">${x.emoji}</span></div><h3>${x.titulo}</h3>${cuerpo}
    <nav>${paso ? boton(paso - 1, '← Anterior') : ''}${visto ? boton(paso + 1, paso === n - 1 ? 'Ver resumen' : 'Siguiente →', 'principal') : ''}</nav></div>`;
}
caja.addEventListener('click', e => {
  const ir = e.target.closest('[data-ir]')?.dataset.ir;
  if (ir === undefined) return;
  if (ir === 'ver') visto = true; else { paso = +ir; visto = false; }
  pintar();
  caja.scrollIntoView({block:'start'});
});

function reloj(){
  const falta = Math.max(0, Date.parse(FIN) - Date.now());
  const partes = [[Math.floor(falta / 864e5), 'días'], [Math.floor(falta / 36e5) % 24, 'horas'], [Math.floor(falta / 6e4) % 60, 'minutos'], [Math.floor(falta / 1e3) % 60, 'segundos']];
  const r = caja.querySelector('.gala-reloj');
  if (r) r.innerHTML = partes.map(([v, t]) => `<div><b>${String(v).padStart(2, '0')}</b><span>${t}</span></div>`).join('');
}

function pintar(){
  pintarRecta();
  const marco = (nota, cuerpo) => { caja.innerHTML = `<div class="card-h"><div><h2>Gala de cierre</h2><p>${nota}</p></div></div>${cuerpo}`; };
  if (!abierta()) {
    marco('Los premios del reto se revelan cuando termine la cuenta regresiva.', `<div class="gala-espera"><p>🔒 Faltan</p><div class="gala-reloj" role="timer"></div><p>Miércoles 6 de enero de 2027, 9:59 p. m. (hora de Lima)</p></div>`);
    reloj(); return;
  }
  if (!players.length || !Object.keys(SEASON.matches).length) return marco('Abriendo los sobres…', '');
  const provisional = Math.max(...players.map(p => Date.parse(p.lastSync) || 0)) < Date.parse(FIN);
  marco(ensayo ? 'Ensayo con las cifras de hoy. Todavía no son las finales.' : provisional ? 'Resultados provisionales: falta la última actualización del bot.' : 'Resultados finales, del 7 de octubre al 6 de enero.', escena());
}

window.pintarGala = pintar;
let estaba = abierta();
setInterval(() => { if (!estaba && abierta()) { estaba = true; location.reload(); } else if (!estaba) reloj(); }, 1000);
pintar();
})();
