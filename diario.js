/* ============ El Betlotero: diario chicha del reto ============
   Ediciones semanales desde el 7 de octubre hasta el 27 de diciembre y diarias desde el 28.
   Todo sale de los datos del bot; no hay que escribir nada cada día.
   Fotos propias (opcional): sube fotos/1.jpg … fotos/10.jpg (el número es el "id" de players.json). */
(function(){
const DIA = 864e5, LIMA = 5 * 36e5;
const lima = (a, m, d) => Date.UTC(a, m - 1, d) + LIMA;           // 00:00 en Lima
const PRIMERA = TEMP.nueva ? TEMP.dia : lima(2026, 10, 5), DIARIAS = TEMP.nueva ? TEMP.dia : lima(2026, 12, 28), ULTIMA = TEMP.nueva ? lima(2027, 12, 31) : lima(2027, 1, 6);
let modo = 'dia', sel = null, hoja = 'portada', quien = 0;

function ediciones(){
  const semanas = [], dias = [];
  for (let t = PRIMERA; t < DIARIAS; t += 7 * DIA) semanas.push({ini:t, fin:t + 7 * DIA});
  const corte = Math.max(0, ...players.map(p => Date.parse(p.lastSync) || 0));   // última pasada del bot
  for (let t = DIARIAS; t <= ULTIMA && t + DIA <= corte; t += DIA) dias.push({ini:t, fin:t + DIA});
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

/* para las tablas nadie se queda fuera: si falta la medición exacta, se usa la más cercana a esa fecha */
function eloCercano(p, t){
  const m = realHistory(p).map(e => ({t:e.t, elo:e.elo}));
  if (p._base) m.push({t:p._base.t, elo:p._base.elo});
  m.push({t:Date.parse(p.lastSync) || Date.now(), elo:p._elo});
  return m.sort((a, b) => Math.abs(a.t - t) - Math.abs(b.t - t))[0].elo;
}

function datos(ed){
  const hasta = Math.min(ed.fin, Date.now(), Date.parse(FIN));   // nada cuenta después del cierre
  const l = players.map(p => {
    const todas = juegos(p.id).filter(x => x.length >= 13 && x[10] >= 600).sort((a, b) => a[12] - b[12]);
    const g = todas.filter(x => x[12] * 1000 >= ed.ini && x[12] * 1000 < Math.min(ed.fin, Date.parse(FIN))), s = resumen(g);
    let v = 0, d = 0, rv = 0, rd = 0;
    g.forEach(x => { if (x[2]) { v++; d = 0; } else { d++; v = 0; } rv = Math.max(rv, v); rd = Math.max(rd, d); });
    const antes = eloEn(p, Math.max(ed.ini, p._base?.t || ed.ini), todas);
    const despues = hasta >= Date.parse(FIN) ? p._elo : eloEn(p, hasta, todas);   // tras el cierre, igual que la web
    return {p, g, s, w:s.w, l:s.g - s.w, rv, rd, antes, despues:despues ?? eloCercano(p, hasta), aprox:despues == null,
      previo:antes ?? eloCercano(p, Math.min(Math.max(ed.ini, p._base?.t || ed.ini), hasta)),   // para comparar líderes, con todos incluidos dif:antes == null || despues == null ? null : despues - antes,
      champ:g.length ? masUsado(g.map(x => x[0]))[0] : p.champions?.[0] || 'Teemo'};
  });
  const tabla = l.filter(j => j.despues != null).sort((a, b) => b.despues - a.despues);
  tabla.forEach((j, i) => j.puesto = i + 1);
  /* segundo torneo: la tabla por puntos, con las mismas fórmulas de la web, al inicio y al cierre de la edición */
  const puntosAl = (p, elo, t) => elo == null ? null : puntosReto({...p, _elo:elo}, t) + (bonosSemanales(t).total.get(p.id) || 0) + puntosPorRendimiento(p, t);
  l.forEach(j => { j.pts = puntosAl(j.p, j.despues, hasta); j.ptsAntes = puntosAl(j.p, j.previo, Math.min(ed.ini, hasta)); });
  const puntos = l.filter(j => j.pts != null).sort((a, b) => b.pts - a.pts);
  puntos.forEach((j, i) => j.puestoPts = i + 1);
  return {l, tabla, puntos, partidas:l.reduce((n, j) => n + j.s.g, 0)};
}

/* ---- imágenes ---- */
/* recorte sin fondo (opcional): fotos/ID.png */
const recorte = j => `<img class="recorte" src="fotos/${j.p.id}.png" alt="" onerror="this.remove()">`;
/* arte centrado en el campeón; si no carga, queda el splash normal */
const arte = n => `style="background-image:url('https://cdn.communitydragon.org/latest/champion/${champId(n) === 'Fiddlesticks' ? 9 : champId(n)}/splash-art/centered'),${fondos(n)}"`;
const vertical = n => `https://ddragon.leagueoflegends.com/cdn/img/champion/loading/${champId(n)}_0.jpg`;
const cara = (j, clase = '') => `<img class="cara ${clase}" src="fotos/${j.p.id}.jpg" alt="${esc(j.p.name)}" onerror="this.onerror=null;this.src='${icon(j.p.profileIconId)}'">`;
const liga = e => e == null ? '' : ['IRON','BRONZE','SILVER','GOLD','PLATINUM','EMERALD','DIAMOND','MASTER'][e >= 2800 ? 7 : Math.max(0, Math.floor(e / 400))];
const medalla = e => e == null ? '' : cresta(liga(e));
const kda = x => `${x[4]}/${x[5]}/${x[6]}`;
const nom = j => `<mark>${esc(j.p.name)}</mark>`;
const veces = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

/* ============ Redacción ============
   Reglas de la casa: un modismo por titular como máximo, nada inventado sobre jugadas, ánimos o declaraciones,
   y picardía sin insultos. Cada frase rota con el número de edición para no repetirse seguido. */
/* juegos de palabras por campeón: [cuando le va bien, cuando le va mal] */
const PUNS = {
  FiddleSticks:['EL SUSTO DE LA FECHA','EL ESPANTAPÁJAROS SE ASUSTÓ SOLO'], Briar:['CON HAMBRE DE VICTORIA','SE QUEDÓ CON HAMBRE'], Ekko:['EL TIEMPO ESTUVO DE SU LADO','NI RETROCEDIENDO EL TIEMPO'],
  Sett:['EL JEFE PUSO ORDEN','AL JEFE LE PARARON EL CARRO'], Garen:['GIRÓ Y SENTENCIÓ','DEMACIA PIDE EXPLICACIONES'], Graves:['CARGÓ LA ESCOPETA Y LA ROMPIÓ','LA ESCOPETA DISPARÓ POR LAS PURAS'],
  Milio:['PRENDIÓ LA MECHA','SE LE APAGÓ LA FOGATA'], Sylas:['ROMPIÓ LAS CADENAS','SE ENREDÓ EN SUS CADENAS'], XinZhao:['LA LANZA ABRIÓ EL CAMINO','LA LANZA SE QUEDÓ CORTA'],
  LeeSin:['UNA PATADA A LA GLORIA','PATEÓ AL AIRE'], Ambessa:['LA GENERALA MARCÓ LA CANCHA','LA GENERALA PERDIÓ LA BATALLA'], Warwick:['SALIÓ DE CACERÍA','LA CACERÍA SALIÓ AL REVÉS'],
  Viego:['EL REY RECLAMÓ SU CORONA','AL REY SE LE CAYÓ LA CORONA'], Neeko:['NADA ERA LO QUE PARECÍA','EL DISFRAZ NO ENGAÑÓ A NADIE'], Kled:['CARGÓ SIN MIRAR ATRÁS','SE FUE DE CARA'],
  Mordekaiser:['EL REINO TIENE DUEÑO','BIENVENIDO AL OTRO LADO... DE LA TABLA'], Blitzcrank:['ENGANCHÓ LA VICTORIA','SU GANCHO NO PESCÓ NADA'], Nami:['LA MAREA CAMBIÓ LA HISTORIA','SE LO LLEVÓ LA CORRIENTE'],
  Jax:['EL MAESTRO DIO CÁTEDRA','SE LE FUNDIÓ LA LÁMPARA'], MonkeyKing:['EL MONO HIZO DE LAS SUYAS','AL MONO SE LE CAYÓ EL BASTÓN'], Olaf:['NI EL MIEDO LO FRENÓ','EL VIKINGO SE QUEDÓ SIN HACHAS'],
  Karthus:['CANTÓ LA ÚLTIMA NOTA','EL CONCIERTO SALIÓ DESAFINADO'], Pantheon:['LA VICTORIA CAYÓ DEL CIELO','CAYÓ DEL CIELO Y SIN PARACAÍDAS'], Rakan:['BAILÓ HASTA LA VICTORIA','SE LE ACABÓ EL BAILE'],
  JarvanIV:['EL PRÍNCIPE PLANTÓ BANDERA','AL PRÍNCIPE LE BAJARON LOS HUMOS'], Yasuo:['NI EL VIENTO LO PARA','EL VIENTO SOPLÓ EN CONTRA'], Urgot:['LA MÁQUINA PUSO ORDEN','LA MÁQUINA PIDE MANTENIMIENTO'],
  TwistedFate:['SACÓ LA CARTA GANADORA','LE SALIERON PURAS CARTAS MALAS'], Yone:['DOS ESPADAS Y UNA VICTORIA','REGRESÓ CON LAS MANOS VACÍAS'], Kayn:['LAS SOMBRAS TUVIERON PROTAGONISTA','SE PERDIÓ EN LA SOMBRA'],
  Veigar:['PEQUEÑO PERO MATÓN','LA MALDAD LE QUEDÓ GRANDE'], Kayle:['SUBIÓ AL CIELO','SE QUEDÓ SIN ALAS'], Malphite:['LA ROCA PUSO ORDEN','CAYÓ COMO PIEDRA'], Ashe:['UNA FLECHA CAMBIÓ LA HISTORIA','LA FLECHA PASÓ DE LARGO'] };

const APERTURAS = ['La Grieta fue testigo de una historia difícil de olvidar.','Nadie podía darse el lujo de regalar oportunidades, y la jornada lo confirmó.','La clasificación volvió a ponerse interesante.','La jornada dejó un protagonista que se ganó los reflectores.','Los números hablan, y esta vez hablan fuerte.','Una nueva jornada dejó movimiento en la competencia.'];
const CIERRES = {bien:['El golpe de autoridad ya está dado.','El próximo objetivo será mantener el ritmo.','El perseguidor de turno queda avisado.','El ascenso continúa.','Una actuación que no pasó piola.','La victoria no garantiza nada a futuro, pero sabe rica.'],
  mal:['Ahora toca levantar cabeza.','La derrota no significa el final.','La caída obliga a reaccionar.','La revancha quedará pendiente.','El siguiente capítulo está por escribirse.','Una jornada que demuestra que todos tropiezan.']};

const nombreChamp = c => ({FiddleSticks:'Fiddlesticks', MonkeyKing:'Wukong', XinZhao:'Xin Zhao', LeeSin:'Lee Sin', JarvanIV:'Jarvan IV', TwistedFate:'Twisted Fate', MasterYi:'Master Yi'}[c] || c);

function noticiasDe(D, ed){
  const out = [], periodo = modo === 'dia' ? 'en el día' : 'en la semana';
  const rota = (lista, extra = 0) => lista[(ed.num + extra) % lista.length];
  const nueva = (tipo, peso, j, champ, bien, etiqueta, titulos, bajadas, extra = {}) => {
    const k = azar(j.p.id + tipo) % 97;
    out.push({tipo, peso, j, champ, bien, etiqueta, titulo:rota(titulos, k), bajada:rota(bajadas, k + 1), ...extra});
  };
  const lider = D.tabla[0], antes = D.l.filter(j => j.previo != null).sort((a, b) => b.previo - a.previo);
  D.l.filter(j => j.s.g).forEach(j => {
    const n = esc(j.p.name), c = esc(nombreChamp(j.champ)), marca = `${j.w}V ${j.l}D`;
    const mejor = [...j.g].sort((a, b) => (b[4] + b[6]) / Math.max(1, b[5]) - (a[4] + a[6]) / Math.max(1, a[5]) || b[4] - a[4])[0];
    const penta = j.g.find(x => x[11] > 0);
    if (penta) nueva('penta', 1000, j, penta[0], true, '¡BOMBAZO!',
      [`¡PENTAKILL! ${n} LIMPIÓ LA GRIETA`, `¡CINCO DE CINCO! ${n} SE ROBÓ EL SHOW`, `¡NO QUEDÓ NADIE! ${n} FIRMÓ PENTAKILL`],
      [`Con ${esc(nombreChamp(penta[0]))} consiguió cinco bajas seguidas y cerró la partida ${kda(penta)}.`], {elo:j.despues});
    if (ed.ini > PRIMERA && lider === j && antes.length === D.l.length && antes[0] !== j) nueva('lider', 600, j, j.champ, true, 'NUEVO MANDAMÁS',
      [`¡LA CIMA TIENE NUEVO DUEÑO: ${n}!`, `¡${n} LE ARREBATÓ EL TRONO A ${esc(antes[0].p.name)}!`, `¡HAY NUEVO MANDAMÁS Y ES ${n}!`],
      [`Pasó al primer puesto con ${eloTexto(j.despues)}. ${esc(antes[0].p.name)} cedió la punta.`], {elo:j.despues});
    if (j.s.g >= 3 && j.w / j.s.g >= .75 && j.s.kda >= 3.5) nueva('domina', 420 + j.w * 10, j, j.champ, true, 'LA ROMPIÓ',
      [`¡${n} SE DIO UN PASEO!`, `¡TREMENDA CÁTEDRA DE ${n}!`, `¡${n} MARCÓ LA CANCHA!`, `¡NO HUBO PIEDAD: ${n} ARRASÓ!`],
      [`Cerró ${periodo} con ${marca} y un KDA de ${num(j.s.kda, 2)}. ${c} fue su campeón de confianza.`], {elo:j.despues});
    // remontada: termina ganando 3 o más justo después de 3 o más derrotas seguidas
    let al = j.g.length, gan = 0, per = 0;
    while (al && j.g[al - 1][2]) { al--; gan++; }
    while (al && !j.g[al - 1][2]) { al--; per++; }
    if (gan >= 3 && per >= 3) nueva('remonta', 500, j, j.champ, true, 'RESUCITÓ',
      [`¡${n} VOLVIÓ DE ENTRE LOS MUERTOS!`, `¡${n} LE VOLTEÓ LA TORTILLA A LA MALA RACHA!`, `¡LEVANTÓ CABEZA! ${n} SE SACUDIÓ`],
      [`Venía de ${per} derrotas seguidas y respondió con ${gan} victorias al hilo.`], {elo:j.despues});
    if (j.dif >= 60) nueva('sube', 200 + j.dif, j, j.champ, true, 'EL COHETE',
      [`¡${n} METIÓ QUINTA Y SUBE SIN FRENOS!`, `¡AGÁRRENSE! ${n} VIENE CON TODO`, `¡${n} PISÓ EL ACELERADOR!`, `¡${n} AGARRÓ VUELO!`, `¡ARDE LA TABLA! ${n} TREPÓ FUERTE`],
      [`Sumó ${j.dif} LP ${periodo} (${marca}), con ${c} como carta principal.`, `Ganó ${j.dif} puntos ${periodo} y acorta distancias con los de arriba.`], {elo:j.despues});
    if (j.dif <= -60) nueva('baja', 190 - j.dif, j, j.champ, false, 'DURO GOLPE',
      [`¡${n} SE QUEDÓ SIN PISO!`, `¡QUÉ PALTA! ${n} CEDIÓ TERRENO`, `¡${n} FRENÓ EN SECO!`, `¡SE LE ESCAPARON LOS LP A ${n}!`, `¡${n} SE DESINFLÓ EN LA TABLA!`],
      [`Perdió ${-j.dif} LP ${periodo} (${marca}). Toca ponerse las pilas.`, `El marcador dice ${marca} y ${-j.dif} puntos menos ${periodo}.`], {elo:j.despues});
    if (j.rd >= 4) nueva('rd', 150 + j.rd * 25, j, j.champ, false, 'MALA RACHA',
      [`¡${n} NO LEVANTA CABEZA: ${j.rd} AL HILO!`, `¡QUÉ PIÑA! ${n} ENCADENÓ ${j.rd} DERROTAS`, `¡${j.rd} SEGUIDAS! ${n} BUSCA LA SALIDA`],
      [`La mala racha llegó a ${j.rd} partidas seguidas ${periodo}. La revancha está a un clic.`]);
    if (j.rv >= 4) nueva('rv', 140 + j.rv * 25, j, j.champ, true, 'INTRATABLE',
      [`¡NO HAY QUIEN LO PARE! ${n} LLEVA ${j.rv}`, `¡${n} CON LA MECHA PRENDIDA!`, `¡${j.rv} AL HILO! ${n} ESTÁ ON FIRE`],
      [`Enlazó ${j.rv} victorias consecutivas ${periodo} y puso a temblar la tabla.`]);
    const k = mejor[4], m = mejor[5];
    if (PUNS[mejor[0]] && (mejor[4] + mejor[6]) / Math.max(1, m) >= 6 && mejor[2]) nueva('joya', 160 + k * 4, j, mejor[0], true, 'PARTIDAZO',
      [`¡${PUNS[mejor[0]][0]}!`], [`${n} firmó un ${kda(mejor)} con ${esc(nombreChamp(mejor[0]))}: números para enmarcar.`]);
    const peor = [...j.g].filter(x => !x[2]).sort((a, b) => b[5] - a[5])[0];
    if (peor && PUNS[peor[0]] && peor[5] >= 11) nueva('tropiezo', 120 + peor[5] * 3, j, peor[0], false, 'NO FUE SU DÍA',
      [`¡${PUNS[peor[0]][1]}!`], [`${n} terminó ${kda(peor)} con ${esc(nombreChamp(peor[0]))}. Una partida para pasar la página.`]);
    if (j.s.g >= (modo === 'dia' ? 8 : 35)) nueva('vicio', 100 + j.s.g * (modo === 'dia' ? 8 : 2), j, j.champ, j.w >= j.l, 'NO AFLOJA',
      [`¡${n} NO CONOCE EL DESCANSO!`, `¡${j.s.g} PARTIDAS! ${n} METIÓ SU CHAMBA`, `¡${n} VIVE EN LA GRIETA!`],
      [`Disputó ${j.s.g} partidas ${periodo}: ${marca}.`]);
  });
  if (lider) nueva('trono', 90, lider, lider.champ, true, 'EL TRONO',
    [`¡${esc(lider.p.name)} NO SUELTA LA PUNTA!`, `¡${esc(lider.p.name)} MIRA A TODOS DESDE ARRIBA!`, `¡EL PUNTERO NO AFLOJA: ${esc(lider.p.name)}!`],
    [`Cierra la edición como líder con ${eloTexto(lider.despues)}. Los demás le tienen la mira puesta.`], {elo:lider.despues});
  const rey = D.puntos[0], reyAntes = D.l.filter(j => j.ptsAntes != null).sort((a, b) => b.ptsAntes - a.ptsAntes)[0];
  if (rey && D.puntos.length === D.l.length) {
    const nuevo = ed.ini > PRIMERA && reyAntes && reyAntes !== rey;
    nueva(nuevo ? 'liderPts' : 'tronoPts', nuevo ? 600 : 90, rey, rey.champ, true, nuevo ? 'NUEVO REY DE PUNTOS' : 'CORONA DE PUNTOS',
      nuevo ? [`¡${esc(rey.p.name)} SE SUBE AL TRONO DE LOS PUNTOS!`] : [`¡${esc(rey.p.name)} MANDA EN LOS PUNTOS!`, `¡${esc(rey.p.name)} NO SUELTA LA CORONA DE PUNTOS!`],
      [`Cierra la edición primero en el torneo por puntos con ${rey.pts.toLocaleString('es-PE')}.`], {elo:rey.despues});
  }
  return out.sort((a, b) => b.peso - a.peso);
}
/* cuerpo de la nota principal: apertura, cifras confirmadas y remate */
function cronica(n, ed){
  const j = n.j, g = j.g, t = g.reduce((s, x) => [s[0] + (x[13]?.[6] || 0), s[1] + (x[13]?.[7] || 0)], [0, 0]);
  const cifras = !g.length ? `${esc(j.p.name)} no jugó en esta fecha y se mantiene en la punta.`
    : `${esc(j.p.name)} disputó ${veces(j.s.g, 'partida', 'partidas')} (${j.w}V ${j.l}D) con un promedio de ${num(j.s.k)} / ${num(j.s.d)} / ${num(j.s.a)}. Su campeón más usado fue ${esc(nombreChamp(masUsado(g.map(x => x[0]))[0]))}.${t[1] ? ` Además firmó ${veces(t[1], 'cuadrakill', 'cuadrakills')}.` : t[0] ? ` De yapa, ${veces(t[0], 'triple kill', 'triple kills')}.` : ''}`;
  return `<div class="bl-cuerpo"><p>${APERTURAS[ed.num % APERTURAS.length]}</p><p>${cifras}</p><p class="remate">${CIERRES[n.bien ? 'bien' : 'mal'][ed.num % 6]}</p></div>`;
}

/* ---- secciones interiores ---- */
function policiales(D){
  const todas = D.l.flatMap(j => j.g.map(x => ({j, x})));
  if (!todas.length) return '';
  const {j, x} = todas.sort((a, b) => b.x[5] - a.x[5] || a.x[4] - b.x[4])[0];
  const items = (x[13]?.[8] || []).filter(Boolean).map(i => `<img src="${champImg('Ahri').replace(/champion\/.*$/, `item/${i}.png`)}" alt="">`).join('');
  const pun = PUNS[x[0]]?.[x[2] ? 0 : 1] || `${nombreChamp(x[0]).toUpperCase()} VOLVIÓ A LA BASE ${x[5]} VECES`;
  return `<article class="bl-caja policial"><h3 class="bl-cinta">NOCHE PARA EL OLVIDO</h3><div class="bl-saliente"><div class="fondo" ${arte(x[0])}></div>${cara(j, 'redonda')}</div><span class="sello">${x[5]} MUERTES</span>
    <h4>¡${esc(pun)}!</h4><p>${nom(j)} terminó ${kda(x)} con ${esc(nombreChamp(x[0]))} en ${reloj(x[10])}${x[2] ? ', y aun así su equipo ganó' : ''}. Esto llevaba en el inventario:</p><div class="bl-items">${items || '<i>sin objetos</i>'}</div></article>`;
}
function crackYTronco(D, ed){
  const l = D.l.filter(j => j.s.g >= (modo === 'dia' ? 2 : 8));
  if (l.length < 2) return '';
  const nota = j => j.w / j.s.g * 3 + Math.min(6, j.s.kda);
  l.sort((a, b) => nota(b) - nota(a));
  const ficha = (j, titulo, clase, frase) => `<div class="ficha ${clase}">${cara(j, 'redonda')}<h4>${titulo}</h4><b>${esc(j.p.name)}</b><span>${j.w}V ${j.l}D · KDA ${num(j.s.kda, 2)}</span><p>${frase}</p></div>`;
  return `<article class="bl-caja"><h3 class="bl-cinta azul">DEPORTES</h3><div class="duelo">
    ${ficha(l[0], '👑 EL TROME', 'crack', ['Se puso el equipo al hombro.', 'Estuvo fino de principio a fin.', 'Metió su buena chamba.', 'Se ganó los aplausos.'][ed.num % 4])}
    ${ficha(l[l.length - 1], '🔧 EN EL TALLER', 'tronco', ['Toca ponerse las pilas.', 'La revancha espera.', 'No fue su mejor fecha.', 'A levantar cabeza.'][ed.num % 4])}</div></article>`;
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
    <h4>${bien ? `¡AMPAY EN LA GRIETA! ${esc(a.p.name)} Y ${esc(b.p.name)}` : `¡QUÉ PIÑA LA DUPLA ${esc(a.p.name)} Y ${esc(b.p.name)}!`}</h4>
    <p>Fueron vistos juntos en ${n} partidas: ${veces(w, 'ganada', 'ganadas')} y ${veces(n - w, 'perdida', 'perdidas')}. ${bien ? 'La dupla salió redondita.' : 'Esta vez la química no alcanzó.'}</p></article>`;
}
function tablaEd(D, porPuntos){
  const orden = porPuntos ? D.puntos : D.tabla;
  if (orden.length < 3) return '';
  const antes = D.l.filter(j => (porPuntos ? j.ptsAntes : j.previo) != null).sort((a, b) => porPuntos ? b.ptsAntes - a.ptsAntes : b.previo - a.previo);
  return `<article class="bl-caja"><h3 class="bl-cinta ${porPuntos ? 'azul' : 'verde'}">${porPuntos ? 'Torneo por puntos' : 'Torneo por elo'}</h3><ol class="bl-tabla">${orden.map((j, pos) => {
    const i = antes.indexOf(j), m = i < 0 || antes.length !== orden.length ? 0 : i - pos;
    return `<li onclick="openPlayer(${j.p.id})"><em>${pos + 1}</em>${cara(j)}<span><b>${esc(j.p.name)}</b><small>${porPuntos ? `${j.pts.toLocaleString('es-PE')} puntos` : eloTexto(j.despues)}${j.aprox ? ' *' : ''}</small></span>${porPuntos ? '' : medalla(j.despues)}<i class="${m > 0 ? 'up' : m < 0 ? 'down' : ''}">${m > 0 ? '▲' + m : m < 0 ? '▼' + -m : '='}</i></li>`; }).join('')}</ol>
    ${orden.some(j => j.aprox) ? '<p class="mini-nota">* Calculado con la medición del bot más cercana al cierre.</p>' : ''}</article>`;
}
function obituario(D){
  const j = D.l.filter(j => j.dif < 0).sort((a, b) => a.dif - b.dif)[0];
  if (!j) return '';
  return `<article class="bl-caja luto"><h3>✝ OBITUARIO</h3>${cara(j)}<h4>${-j.dif} LP de ${esc(j.p.name)}</h4><p>Se despidieron tras ${veces(j.l, 'derrota', 'derrotas')}. La familia confía en su pronto regreso.</p></article>`;
}
function horoscopo(D, ed){
  const frases = ['Los astros ven un jungla que no gankea.', 'Hoy ganas línea y pierdes la partida.', 'Evita el chat: Saturno está toxiquísimo.', 'Un desconocido te pedirá mid.', 'Buen día para dodgear.', 'Tu suerte llega al minuto 15. La rendición también.',
    'Alguien usará tu campeón mejor que tú.', 'Amor: nulo. LP: peor.', 'Respira antes de la siguiente cola.', 'Mercurio retrógrado afecta tus skillshots.', 'Compra guardianes. No preguntes.', 'Tu dúo oculta algo.'];
  const nums = azar(ed.ini);
  return `<article class="bl-caja horo"><h3 class="bl-cinta morado">HORÓSCOPO DEL INVOCADOR <small>(puro floro)</small></h3><ul>${D.l.map((j, i) => `<li><img src="${champImg(j.champ)}" alt=""><span><b>${esc(j.p.name)}</b>${frases[(nums + i * 5) % frases.length]}</span></li>`).join('')}</ul></article>`;
}
function clasificados(ed){
  const avisos = ['VENDO mouse. Solo falló en los momentos importantes.', 'SE BUSCA support que ponga guardianes. Se paga con gratitud.', 'ALQUILO excusas nuevas: lag, gato, visita.', 'PERDÍ mi dignidad en bot lane. Se gratificará.',
    'CLASES de last hit. Profesor con 4 CS por minuto.', 'CAMBIO racha de derrotas por lo que sea.', 'SE REGALAN Destellos usados contra la pared.', 'ASESORÍA para víctimas de Yasuo aliado.', 'TRASPASO cuenta de excusas por no uso.'];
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
  const faltan = Math.max(0, Math.ceil((Date.parse(FIN) - Math.min(ed.fin, Date.now())) / DIA));
  const mast = `<header class="bl-mast"><div class="bl-logo"><small>EL DIARIO CHICHA DEL RETO</small><b>EL BETLOTERO</b></div>
      <div class="bl-precio"><span>N.º ${ed.num}</span><b>S/ 0.00</b><span>${cuando}</span></div><div class="bl-burbuja">${TEMP.nueva ? 'TEMPORADA<b>27</b>' : `QUEDAN<b>${faltan}</b>DÍAS`}</div></header>
    <div class="bl-cupon">✂ HOY ${elegir(['8 CUPONES DE REMAKE GRATIS', 'REGALAMOS MILES DE EXCUSAS', 'GRATIS: PÓSTER DE TU DERROTA', 'SORTEAMOS UN JUNGLA QUE SÍ AYUDA', 'VALE POR UN /ff A LOS 15'], ed.ini + 'k')} ✂</div>`;
  if (!a) return `<div class="bl-hoja">${mast}<div class="bl-vacio" ${arte('Teemo')}><h2>¡NADIE JUGÓ!</h2><p>${dia && Date.now() < ed.fin ? 'Por ahora. La edición se actualiza sola apenas alguien entre a la Grieta.' : 'La Grieta amaneció desierta. Se sospecha que salieron a tocar pasto.'}</p></div>${clasificados(ed)}</div>`;
  const foto = (n, extra = '') => `<div class="bl-marco"><div class="bl-foto" ${arte(n.champ)}></div>${extra}</div>`;
  const firma = (n, clase = '') => `<div class="bl-firma ${clase}">${cara(n.j)}<span><b>${esc(n.j.p.name)}</b><small>${n.j.s.g ? `${n.j.w}V ${n.j.l}D` : 'Sin partidas'}${n.j.despues == null ? '' : ' | ' + eloTexto(n.j.despues)}</small></span>${medalla(n.elo ?? n.j.despues)}</div>`;
  const lado = (n, clase) => n ? `<article class="bl-lado ${clase}" onclick="openPlayer(${n.j.p.id})"><h3 class="bl-cinta">${n.etiqueta}</h3>${foto(n)}${firma(n)}<h4>${n.titulo}</h4><p>${n.bajada}</p></article>` : '';
  return `<div class="bl-hoja">${mast}
    <div class="bl-portada">
      <article class="bl-principal" onclick="openPlayer(${a.j.p.id})">
        <h3 class="bl-cinta">${a.etiqueta}</h3>
        ${foto(a, recorte(a.j))}${firma(a, 'grande')}
        <h2>${a.titulo}</h2><p class="bl-bajada">${a.bajada}</p>${cronica(a, ed)}
        ${a.j.g.length ? `<div class="bl-tira">${a.j.g.slice(-10).map(x => `<span class="${x[2] ? 'v' : 'd'}"><img src="${champImg(x[0])}" alt="${esc(x[0])}"><small>${kda(x)}</small></span>`).join('')}</div>` : ''}
      </article>
      <aside>${lado(b, 'amarillo')}${lado(c, 'azul')}</aside>
    </div>
    ${resto.length ? `<div class="bl-breves">${resto.slice(0, 3).map(n => `<article onclick="openPlayer(${n.j.p.id})">${foto(n)}${firma(n)}<h4>${n.titulo}</h4></article>`).join('')}</div>` : ''}
    <div class="bl-franja">${veces(D.partidas, 'PARTIDA', 'PARTIDAS')} · ${D.l.reduce((s, j) => s + j.g.reduce((t, x) => t + x[5], 0), 0).toLocaleString('es-PE')} MUERTES · ${D.l.filter(j => !j.s.g).length ? 'NO APARECIERON: ' + D.l.filter(j => !j.s.g).map(j => esc(j.p.name)).join(', ') : 'NADIE FALTÓ AL VICIO'}</div>
    <h3 class="bl-dos">Dos torneos, dos coronas</h3><div class="bl-interior">${tablaEd(D)}${tablaEd(D, true)}</div>
    <div class="bl-interior"><div>${crackYTronco(D, ed)}${policiales(D)}</div><div>${espectaculos(D, ed)}${obituario(D)}${clasificados(ed)}</div></div>
    ${horoscopo(D, ed)}
    <p class="bl-pie">Diario de humor entre amigos. Las cifras y jugadas salen del reto; el horóscopo y los clasificados son puro floro.</p></div>`;
}

window.pintarDiario = function(){
  const caja = document.querySelector('#diario');
  if (!caja || !players.length) return;
  if (!Object.keys(SEASON.matches).length) { caja.innerHTML = '<p class="note">Imprimiendo el diario…</p>'; return; }
  const E = ediciones();
  if (!E.dia.length && !E.sem.length) { caja.innerHTML = '<p class="note">La primera edición sale cuando termine el primer día de la temporada.</p>'; return; }
  if (!E[modo].length) modo = E.dia.length ? 'dia' : 'sem';   // antes de la primera diaria se muestran las semanales
  const l = E[modo], i = l.findIndex(e => e.ini === sel), k = i < 0 ? l.length - 1 : i;
  const nombre = e => modo === 'dia' ? fecha(e.ini, {weekday:'short', day:'numeric', month:'short'}) : `Semana ${l.indexOf(e) + 1}: ${fecha(e.ini, {day:'numeric', month:'short'})} – ${fecha(e.fin - DIA, {day:'numeric', month:'short'})}`;
  const ed = l[k], D = datos(ed);
  const cuerpo = hoja === 'portada' ? pagina(ed)
    : Declaraciones.pintar({D, ed, ultima:k === l.length - 1, quien, cara, eloTexto, esc});
  caja.innerHTML = `<div class="bl-hojas" role="group" aria-label="Páginas del diario"><button data-hoja="portada" aria-pressed="${hoja === 'portada'}">Portada</button><button data-hoja="prensa" aria-pressed="${hoja === 'prensa'}">Declaraciones</button></div>${E.dia.length ? '' : '<p class="note bl-aviso">La primera edición diaria sale hoy a la medianoche.</p>'}<nav class="bl-barra" aria-label="Ediciones">
      <button data-modo="dia" class="${modo === 'dia' ? 'activa' : ''}" ${E.dia.length ? '' : 'disabled title="La primera sale a medianoche"'}>Diarias</button><button data-modo="sem" class="${modo === 'sem' ? 'activa' : ''}" ${E.sem.length ? '' : 'disabled'}>Semanales</button>
      <button data-ir="${k - 1}" ${k ? '' : 'disabled'} aria-label="Edición anterior">◀</button>
      <select aria-label="Elegir edición">${l.map((e, n) => `<option value="${n}" ${n === k ? 'selected' : ''}>${nombre(e)}</option>`).reverse().join('')}</select>
      <button data-ir="${k + 1}" ${k < l.length - 1 ? '' : 'disabled'} aria-label="Edición siguiente">▶</button></nav>${cuerpo}`;
  caja.querySelectorAll('[data-hoja]').forEach(b => b.onclick = () => { hoja = b.dataset.hoja; pintarDiario(); });
  caja.querySelectorAll('[data-quien]').forEach(b => b.onclick = () => { quien = +b.dataset.quien; pintarDiario(); });
  caja.querySelectorAll('[data-modo]').forEach(b => b.onclick = () => { modo = b.dataset.modo; sel = null; pintarDiario(); });
  caja.querySelectorAll('[data-ir]').forEach(b => b.onclick = () => { sel = l[+b.dataset.ir].ini; pintarDiario(); });
  caja.querySelector('select').onchange = e => { sel = l[+e.target.value].ini; pintarDiario(); };
};
document.head.insertAdjacentHTML('beforeend', '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Anton&display=swap">');
pintarDiario();
/* si la página quedó abierta, al cambiar el día en Lima se recarga sola y trae la edición nueva */
const hoy = () => fecha(Date.now() - 10 * 6e4);   // 10 min de margen para que pase el bot
const abierto = hoy();
setInterval(() => { if (hoy() !== abierto && !document.hidden) location.reload(); }, 5 * 6e4);
})();
