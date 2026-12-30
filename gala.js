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

function campeon(titulo, l, texto){
  if (!l.length) return '';
  const g = l[0].p;
  return `<article class="gala-card"><button class="gala-foto" ${splash(favorito(g))} onclick="openPlayer(${g.id})"><span>${titulo}</span><strong>${foto(g)}<b>${esc(g.name)}<small>${texto(l[0].v)}</small></b></strong></button>
    <ol>${l.slice(1).map((x, i) => `<li onclick="openPlayer(${x.p.id})"><em>${i + 2}</em>${foto(x.p)}<b>${esc(x.p.name)}</b><span>${texto(x.v)}</span></li>`).join('')}</ol></article>`;
}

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
  const todos = premios(), malos = ['La noche más larga', 'El donador oficial'];
  const bloque = (titulo, l) => `<h3>${titulo}</h3><div class="gala-premios">${l.map(x =>
    `<button onclick="openPlayer(${x.p.id})"><span class="arte" ${splash(x.champ)}></span><span class="quien"><small>${x.titulo}</small><b>${esc(x.p.name)}</b></span><span class="dato">${esc(x.v)}</span></button>`).join('')}</div>`;
  marco(ensayo ? 'Ensayo con las cifras de hoy. Todavía no son las finales.' : provisional ? 'Resultados provisionales: falta la última actualización del bot.' : 'Resultados finales, del 7 de octubre al 6 de enero.',
    `<h3>Campeones</h3><div class="gala-campeones">${campeon('👑 Campeón por elo', porElo(), eloTexto)}${campeon('👑 Campeón por puntos', porPuntos(), v => `${miles(v)} puntos`)}</div>
    ${bloque('Méritos', todos.filter(x => !malos.includes(x.titulo)))}${bloque('Para el recuerdo', todos.filter(x => malos.includes(x.titulo)))}`);
}

window.pintarGala = pintar;
let estaba = abierta();
setInterval(() => { if (!estaba && abierta()) { estaba = true; location.reload(); } else if (!estaba) reloj(); }, 1000);
pintar();
})();
