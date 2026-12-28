/* ============ El Betlotero: diario chicha del reto ============
   Ediciones semanales desde el 7 de octubre hasta el 27 de diciembre y diarias desde el 28.
   Todo sale de los datos del bot; no hay que escribir nada cada día.
   Fotos propias (opcional): sube fotos/1.jpg … fotos/10.jpg (el número es el "id" de players.json). */
(function(){
const DIA = 864e5, LIMA = 5 * 36e5;
const lima = (a, m, d) => Date.UTC(a, m - 1, d) + LIMA;           // 00:00 en Lima
const PRIMERA = lima(2026, 10, 5), DIARIAS = lima(2026, 12, 28), ULTIMA = lima(2027, 1, 6);
let modo = 'dia', sel = null;

function ediciones(){
  const semanas = [], dias = [];
  for (let t = PRIMERA; t < DIARIAS; t += 7 * DIA) semanas.push({ini:t, fin:t + 7 * DIA});
  for (let t = DIARIAS; t <= Math.min(Date.now(), ULTIMA); t += DIA) dias.push({ini:t, fin:t + DIA});
  [...semanas, ...dias].forEach((e, i) => e.num = i + 1);
  return {sem:semanas, dia:dias};
}
const fecha = (t, o) => new Date(t).toLocaleDateString('es-PE', {timeZone:'America/Lima', ...o});

/* azar fijo: la misma edición siempre sale igual */
const azar = semilla => { let h = 2166136261; for (const c of String(semilla)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
const elegir = (lista, semilla) => lista[azar(semilla) % lista.length];

/* elo de un jugador en un momento; null si el bot no lo midió y hubo partidas en medio */
function eloEn(p, t, partidas){
  const m = realHistory(p).map(e => ({t:e.t, elo:e.elo}));
  if (p._base) m.push({t:p._base.t, elo:p._base.elo});
  m.push({t:Date.parse(p.lastSync) || Date.now(), elo:p._elo});
  const u = m.filter(e => e.t <= t + 36e5).sort((a, b) => a.t - b.t).pop();
  if (!u) return null;
  return partidas.some(x => { const f = (x[12] + x[10]) * 1000; return f > u.t + 9e5 && f <= t; }) ? null : u.elo;
}

function datos(ed){
  const hasta = Math.min(ed.fin, Date.now());
  const l = players.map(p => {
    const todas = juegos(p.id).filter(x => x.length >= 13 && x[10] >= 600).sort((a, b) => a[12] - b[12]);
    const g = todas.filter(x => x[12] * 1000 >= ed.ini && x[12] * 1000 < ed.fin), s = resumen(g);
    let v = 0, d = 0, rv = 0, rd = 0;
    g.forEach(x => { if (x[2]) { v++; d = 0; } else { d++; v = 0; } rv = Math.max(rv, v); rd = Math.max(rd, d); });
    const antes = eloEn(p, Math.max(ed.ini, p._base?.t || ed.ini), todas), despues = eloEn(p, hasta, todas);
    return {p, g, s, w:s.w, l:s.g - s.w, rv, rd, antes, despues, dif:antes == null || despues == null ? null : despues - antes,
      champ:g.length ? masUsado(g.map(x => x[0]))[0] : p.champions?.[0] || 'Teemo'};
  });
  const tabla = l.filter(j => j.despues != null).sort((a, b) => b.despues - a.despues);
  tabla.forEach((j, i) => j.puesto = i + 1);
  return {l, tabla, partidas:l.reduce((n, j) => n + j.s.g, 0)};
}

/* ---- imágenes ---- */
const arte = n => `style="background-image:${fondos(n)}"`;
const vertical = n => `https://ddragon.leagueoflegends.com/cdn/img/champion/loading/${champId(n)}_0.jpg`;
const cara = (j, clase = '') => `<img class="cara ${clase}" src="fotos/${j.p.id}.jpg" alt="${esc(j.p.name)}" onerror="this.onerror=null;this.src='${icon(j.p.profileIconId)}'">`;
const liga = e => e == null ? '' : ['IRON','BRONZE','SILVER','GOLD','PLATINUM','EMERALD','DIAMOND','MASTER'][e >= 2800 ? 7 : Math.max(0, Math.floor(e / 400))];
const medalla = e => e == null ? '' : cresta(liga(e));
const kda = x => `${x[4]}/${x[5]}/${x[6]}`;
const nom = j => `<mark>${esc(j.p.name)}</mark>`;
const veces = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

/* ---- titulares: cada noticia posible tiene un peso; la más fuerte va en portada ---- */
function noticiasDe(D, ed){
  const out = [], periodo = modo === 'dia' ? 'en el día' : 'en la semana';
  const nueva = (tipo, peso, j, champ, etiqueta, titulos, bajadas, extra = {}) => {
    const k = `${ed.ini}${tipo}${j.p.id}`;
    out.push({tipo, peso, j, champ, etiqueta, titulo:elegir(titulos, k), bajada:elegir(bajadas, k + 'b'), ...extra});
  };
  D.l.filter(j => j.s.g).forEach(j => {
    const n = esc(j.p.name), c = esc(j.champ), marca = `${j.w}V ${j.l}D`;
    const penta = j.g.find(x => x[11] > 0);
    if (penta) nueva('penta', 1000, j, penta[0], '¡BOMBAZO!',
      [`¡PENTAKILL DE ${n}!`, `¡${n} SE BAJÓ A LOS CINCO!`, `¡${n} NO DEJÓ NI UNO!`],
      [`Con ${esc(penta[0])} limpió la Grieta y terminó ${kda(penta)}. Testigos aseguran que todavía no lo cree.`]);
    if (j.dif >= 60) nueva('sube', 200 + j.dif, j, j.champ, 'EL COHETE',
      [`¡${n} ESTÁ QUE VUELA!`, `¡ASU! ${n} NO PARA DE SUBIR`, `${n} SE COMPRÓ EL ASCENSOR`, `¡AGÁRRENSE! VIENE ${n}`],
      [`Ganó ${j.dif} LP ${periodo} (${marca}). Su arma favorita: ${c}.`, `Sumó ${j.dif} LP con ${c} como cómplice. Sus rivales exigen antidoping.`], {elo:j.despues});
    if (j.dif <= -60) nueva('baja', 190 - j.dif, j, j.champ, 'TRAGEDIA',
      [`¡${n} SE VA EN CAÍDA LIBRE!`, `¡QUÉ ROCHE, ${n}!`, `${n}: DE CRACK A CRAC`, `SE BUSCAN LOS LP DE ${n}`],
      [`Perdió ${-j.dif} LP ${periodo} (${marca}). Los vecinos dicen que se escuchaban gritos.`, `${-j.dif} LP menos y ${c} ya pidió cambio de dueño.`], {elo:j.despues});
    if (j.rd >= 4) nueva('rd', 150 + j.rd * 25, j, j.champ, 'PIÑA TOTAL',
      [`¡${j.rd} AL HILO! ${n} NO GANA NI EN SUEÑOS`, `${n} ALQUILA LA PANTALLA DE DERROTA`, `¡LLAMEN AL CHAMÁN PARA ${n}!`],
      [`Encadenó ${j.rd} derrotas seguidas. Él jura que la culpa fue del jungla.`, `${j.rd} derrotas sin respirar. El botón de "Buscar partida" presentó su renuncia.`]);
    if (j.rv >= 4) nueva('rv', 140 + j.rv * 25, j, j.champ, 'IMPARABLE',
      [`¡${j.rv} SEGUIDAS! ¿QUIÉN PARA A ${n}?`, `${n} ESTÁ ENDEMONIADO`, `¡${n} ANDA DULCE!`],
      [`${j.rv} victorias consecutivas con la mano caliente. Fuentes cercanas sospechan de un primo diamante.`]);
    if (j.s.g >= (modo === 'dia' ? 8 : 35)) nueva('vicio', 100 + j.s.g * (modo === 'dia' ? 8 : 2), j, j.champ, 'VICIO EXTREMO',
      [`¡${n} NO CONOCE LA CAMA!`, `${j.s.g} PARTIDAS: ¿Y LA CHAMBA, ${n}?`, `FAMILIA DE ${n} PIDE QUE VUELVA A CASA`],
      [`Jugó ${j.s.g} partidas ${periodo} (${marca}). Su silla ya tiene su forma.`]);
  });
  const lider = D.tabla[0];
  if (lider) nueva('lider', 90, lider, lider.champ, 'EL TRONO',
    [`¡${esc(lider.p.name)} SIGUE ARRIBA Y SE CREE!`, `${esc(lider.p.name)} MIRA A TODOS DESDE EL BALCÓN`, `EL REY SE LLAMA ${esc(lider.p.name)}`],
    [`Cierra la edición puntero con ${eloTexto(lider.despues)}. Los otros nueve piden auditoría.`], {elo:lider.despues});
  return out.sort((a, b) => b.peso - a.peso);
}

/* ---- secciones interiores ---- */
function policiales(D){
  const todas = D.l.flatMap(j => j.g.map(x => ({j, x})));
  if (!todas.length) return '';
  const {j, x} = todas.sort((a, b) => b.x[5] - a.x[5] || a.x[4] - b.x[4])[0];
  const items = (x[13]?.[8] || []).filter(Boolean).map(i => `<img src="${champImg('Ahri').replace(/champion\/.*$/, `item/${i}.png`)}" alt="">`).join('');
  return `<article class="bl-caja policial"><h3 class="bl-cinta">POLICIALES</h3><div class="foto-v" style="background-image:url('${vertical(x[0])}')">${cara(j, 'redonda')}<span class="sello">ARCHIVADO</span></div>
    <h4>¡MASACRE! ${esc(x[0]).toUpperCase()} MURIÓ ${x[5]} VECES</h4><p>El responsable, identificado como ${nom(j)}, terminó ${kda(x)} en ${reloj(x[10])}${x[2] ? ' y aun así ganó, lo que investiga la fiscalía de la Grieta' : ''}. Arma(s) halladas en la escena:</p><div class="bl-items">${items || '<i>ni un objeto</i>'}</div></article>`;
}
function crackYTronco(D, ed){
  const l = D.l.filter(j => j.s.g >= (modo === 'dia' ? 2 : 8));
  if (l.length < 2) return '';
  const nota = j => j.w / j.s.g * 3 + Math.min(6, j.s.kda);
  l.sort((a, b) => nota(b) - nota(a));
  const ficha = (j, titulo, clase, frase) => `<div class="ficha ${clase}"><h4>${titulo}</h4><div class="foto-h" ${arte(j.champ)}>${cara(j, 'redonda')}</div><b>${esc(j.p.name)}</b><span>${j.w}V ${j.l}D · KDA ${num(j.s.kda, 2)}</span><p>${frase}</p></div>`;
  return `<article class="bl-caja"><h3 class="bl-cinta azul">DEPORTES</h3><div class="duelo">
    ${ficha(l[0], '👑 EL CRACK', 'crack', elegir(['Ya pide que le digan "profe".', 'Firmará autógrafos en la bodega.', 'Su mamá ya lo contó a las vecinas.'], ed.ini + 'c'))}
    ${ficha(l[l.length - 1], '🪵 EL TRONCO', 'tronco', elegir(['Promete que mañana sí.', 'Culpó al ping, al parche y a Mercurio.', 'Se le vio viendo tutoriales a escondidas.'], ed.ini + 't'))}</div></article>`;
}
function espectaculos(D, ed){
  let mejor;
  D.l.forEach((a, i) => D.l.slice(i + 1).forEach(b => {
    const t = new Map(b.g.map(x => [x[12], x])), j = a.g.filter(x => t.has(x[12]) && t.get(x[12])[3] === x[3]);
    if (j.length >= 3 && (!mejor || j.length > mejor.n)) mejor = {a, b, n:j.length, w:j.filter(x => x[2]).length};
  }));
  if (!mejor) return '';
  const {a, b, n, w} = mejor, bien = w * 2 >= n;
  return `<article class="bl-caja chisme"><h3 class="bl-cinta rosa">ESPECTÁCULOS</h3><div class="pareja">${cara(a)}<span>${bien ? '💘' : '💔'}</span>${cara(b)}</div>
    <h4>${bien ? `¡AMPAY! ${esc(a.p.name)} Y ${esc(b.p.name)}, INSEPARABLES` : `¡SE ROMPIÓ EL AMOR ENTRE ${esc(a.p.name)} Y ${esc(b.p.name)}!`}</h4>
    <p>Fueron vistos juntos en ${n} partidas: ${veces(w, 'ganada', 'ganadas')} y ${veces(n - w, 'perdida', 'perdidas')}. ${bien ? 'Sus allegados confirman que la cosa va en serio.' : 'Ambos aseguran que el problema fue el otro.'}</p></article>`;
}
function tablaEd(D){
  if (D.tabla.length < 3) return '';
  const antes = D.l.filter(j => j.antes != null).sort((a, b) => b.antes - a.antes);
  return `<article class="bl-caja"><h3 class="bl-cinta verde">LA TABLA DE LA VERGÜENZA Y LA GLORIA</h3><ol class="bl-tabla">${D.tabla.map(j => {
    const i = antes.indexOf(j), m = i < 0 || antes.length !== D.tabla.length ? 0 : i + 1 - j.puesto;
    return `<li onclick="openPlayer(${j.p.id})"><em>${j.puesto}</em>${cara(j)}<span><b>${esc(j.p.name)}</b><small>${eloTexto(j.despues)}</small></span>${medalla(j.despues)}<i class="${m > 0 ? 'up' : m < 0 ? 'down' : ''}">${m > 0 ? '▲' + m : m < 0 ? '▼' + -m : '='}</i></li>`; }).join('')}</ol>
    ${D.tabla.length < D.l.length ? '<p class="mini-nota">Faltan jugadores: el bot no midió su rango en esas fechas.</p>' : ''}</article>`;
}
function obituario(D){
  const j = D.l.filter(j => j.dif < 0).sort((a, b) => a.dif - b.dif)[0];
  if (!j) return '';
  return `<article class="bl-caja luto"><h3>✝ OBITUARIO</h3>${cara(j)}<h4>${-j.dif} LP de ${esc(j.p.name)}</h4><p>Partieron de este mundo tras ${veces(j.l, 'derrota', 'derrotas')}. Se ruega no mencionarlos en la mesa.</p></article>`;
}
function horoscopo(D, ed){
  const frases = ['Los astros ven un jungla que no gankea.', 'Hoy ganas línea y pierdes la partida.', 'Evita el chat: Saturno está toxiquísimo.', 'Un desconocido te pedirá mid.', 'Buen día para dodgear.', 'Tu suerte llega al minuto 15. La rendición también.',
    'Alguien usará tu campeón mejor que tú.', 'Amor: nulo. LP: peor.', 'Se acerca un 0/3. Respira.', 'Mercurio retrógrado afecta tus skillshots.', 'Compra guardianes. No preguntes.', 'Tu dúo oculta algo.'];
  const nums = azar(ed.ini);
  return `<article class="bl-caja horo"><h3 class="bl-cinta morado">HORÓSCOPO DEL INVOCADOR</h3><ul>${D.l.map((j, i) => `<li><img src="${champImg(j.champ)}" alt=""><span><b>${esc(j.p.name)}</b>${frases[(nums + i * 5) % frases.length]}</span></li>`).join('')}</ul></article>`;
}
function clasificados(ed){
  const avisos = ['VENDO mouse. Solo falló en los momentos importantes.', 'SE BUSCA support que ponga guardianes. Se paga con gratitud.', 'ALQUILO excusas nuevas: lag, gato, visita.', 'PERDÍ mi dignidad en bot lane. Se gratificará.',
    'CLASES de last hit. Profesor con 4 CS por minuto.', 'CAMBIO racha de derrotas por lo que sea.', 'SE REGALAN Destellos usados contra la pared.', 'PSICÓLOGO atiende a víctimas de Yasuo aliado.', 'TRASPASO cuenta de excusas por no uso.'];
  const n = azar('a' + ed.ini);
  return `<article class="bl-caja clasif"><h3>CLASIFICADOS <small>(avisos de broma)</small></h3>${[0, 1, 2, 3].map(i => `<p>${avisos[(n + i * 2) % avisos.length]}</p>`).join('')}</article>`;
}

function pagina(ed){
  const D = datos(ed), N = noticiasDe(D, ed), dia = modo === 'dia';
  // portada: una noticia por persona, para que salga más gente
  const vistos = new Set(), top = N.filter(n => !vistos.has(n.j.p.id) && vistos.add(n.j.p.id));
  const [a, b, c, ...resto] = top;
  const cuando = dia ? fecha(ed.ini, {weekday:'long', day:'numeric', month:'long', year:'numeric'})
    : `Semana del ${fecha(ed.ini, {day:'numeric', month:'short'})} al ${fecha(ed.fin - DIA, {day:'numeric', month:'short', year:'numeric'})}`;
  const faltan = Math.max(0, Math.ceil((Date.parse(FIN) - Math.min(ed.ini, Date.now())) / DIA));
  const mast = `<header class="bl-mast"><div class="bl-logo"><small>EL DIARIO CHICHA DEL RETO</small><b>EL BETLOTERO</b></div>
      <div class="bl-precio"><span>N.º ${ed.num}</span><b>S/ 0.00</b><span>${cuando}</span></div><div class="bl-burbuja">QUEDAN<b>${faltan}</b>DÍAS</div></header>
    <div class="bl-cupon">✂ HOY ${elegir(['8 CUPONES DE REMAKE GRATIS', 'REGALAMOS MILES DE EXCUSAS', 'GRATIS: PÓSTER DE TU DERROTA', 'SORTEAMOS UN JUNGLA QUE SÍ AYUDA', 'VALE POR UN /ff A LOS 15'], ed.ini + 'k')} ✂</div>`;
  if (!a) return `<div class="bl-hoja">${mast}<div class="bl-vacio" ${arte('Teemo')}><h2>¡NADIE JUGÓ!</h2><p>${dia && Date.now() < ed.fin ? 'Por ahora. La edición se actualiza sola apenas alguien entre a la Grieta.' : 'La Grieta amaneció desierta. Se sospecha que salieron a tocar pasto.'}</p></div>${clasificados(ed)}</div>`;
  const lado = (n, clase) => n ? `<article class="bl-lado ${clase}" onclick="openPlayer(${n.j.p.id})"><div class="foto-h" ${arte(n.champ)}>${cara(n.j, 'redonda')}${medalla(n.elo)}</div><span class="bl-etq">${n.etiqueta}</span><h3>${n.titulo}</h3><p>${n.bajada}</p></article>` : '';
  return `<div class="bl-hoja">${mast}
    <div class="bl-portada">
      <article class="bl-principal" onclick="openPlayer(${a.j.p.id})">
        <span class="bl-etq grande">${a.etiqueta}</span>
        <div class="bl-foto" ${arte(a.champ)}>${cara(a.j, 'inserto')}<img class="campeon-mini" src="${champImg(a.champ)}" alt="">${medalla(a.elo)}
          <div class="bl-estrella">${a.j.s.g ? `${a.j.w}V<br>${a.j.l}D` : '¡OJO!'}</div></div>
        <h2>${a.titulo}</h2><p>${a.bajada}</p>
        ${a.j.g.length ? `<div class="bl-tira">${a.j.g.slice(-10).map(x => `<span class="${x[2] ? 'v' : 'd'}"><img src="${champImg(x[0])}" alt="${esc(x[0])}"><small>${kda(x)}</small></span>`).join('')}</div>` : ''}
      </article>
      <aside>${lado(b, 'amarillo')}${lado(c, 'morado')}</aside>
    </div>
    ${resto.length ? `<div class="bl-breves">${resto.slice(0, 3).map(n => `<article onclick="openPlayer(${n.j.p.id})"><div class="foto-h" ${arte(n.champ)}>${cara(n.j, 'redonda')}</div><h4>${n.titulo}</h4></article>`).join('')}</div>` : ''}
    <div class="bl-franja">${veces(D.partidas, 'PARTIDA', 'PARTIDAS')} · ${D.l.reduce((s, j) => s + j.g.reduce((t, x) => t + x[5], 0), 0).toLocaleString('es-PE')} MUERTES · ${D.l.filter(j => !j.s.g).length ? 'NO APARECIERON: ' + D.l.filter(j => !j.s.g).map(j => esc(j.p.name)).join(', ') : 'NADIE FALTÓ AL VICIO'}</div>
    <div class="bl-interior"><div>${crackYTronco(D, ed)}${policiales(D)}${clasificados(ed)}</div><div>${tablaEd(D)}${espectaculos(D, ed)}${obituario(D)}</div></div>
    ${horoscopo(D, ed)}
    <p class="bl-pie">Diario de humor entre amigos. Las cifras salen del reto; los chismes, frases y avisos son inventados en broma.</p></div>`;
}

window.pintarDiario = function(){
  const caja = document.querySelector('#diario');
  if (!caja || !players.length) return;
  if (!Object.keys(SEASON.matches).length) { caja.innerHTML = '<p class="note">Imprimiendo el diario…</p>'; return; }
  const E = ediciones();
  if (!E[modo].length) modo = 'sem';
  const l = E[modo], i = l.findIndex(e => e.ini === sel), k = i < 0 ? l.length - 1 : i;
  const nombre = e => modo === 'dia' ? fecha(e.ini, {weekday:'short', day:'numeric', month:'short'}) : `Semana ${l.indexOf(e) + 1}: ${fecha(e.ini, {day:'numeric', month:'short'})} – ${fecha(e.fin - DIA, {day:'numeric', month:'short'})}`;
  caja.innerHTML = `<nav class="bl-barra" aria-label="Ediciones">
      <button data-modo="dia" class="${modo === 'dia' ? 'activa' : ''}">Diarias</button><button data-modo="sem" class="${modo === 'sem' ? 'activa' : ''}">Semanales</button>
      <button data-ir="${k - 1}" ${k ? '' : 'disabled'} aria-label="Edición anterior">◀</button>
      <select aria-label="Elegir edición">${l.map((e, n) => `<option value="${n}" ${n === k ? 'selected' : ''}>${nombre(e)}</option>`).reverse().join('')}</select>
      <button data-ir="${k + 1}" ${k < l.length - 1 ? '' : 'disabled'} aria-label="Edición siguiente">▶</button></nav>${pagina(l[k])}`;
  caja.querySelectorAll('[data-modo]').forEach(b => b.onclick = () => { modo = b.dataset.modo; sel = null; pintarDiario(); });
  caja.querySelectorAll('[data-ir]').forEach(b => b.onclick = () => { sel = l[+b.dataset.ir].ini; pintarDiario(); });
  caja.querySelector('select').onchange = e => { sel = l[+e.target.value].ini; pintarDiario(); };
};
document.head.insertAdjacentHTML('beforeend', '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Anton&display=swap">');
pintarDiario();
})();
