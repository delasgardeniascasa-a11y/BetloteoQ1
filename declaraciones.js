/* ============ El Betlotero: Sala de prensa ============
   Declaraciones INVENTADAS según la personalidad de cada jugador. Los disparadores (victorias, derrotas,
   puestos y rangos) salen de los datos reales de la edición. Para sumar frases, agrega opciones a las listas. */
window.Declaraciones = (function(){
/* ids de players.json */
const LOBO = 1, BLACK = 2, REKITO = 3, BRYNDEN = 4, ZICORDS = 5, DACHITO = 6, KAMEN = 7, POCHI = 8, L3CKER = 9, NONI = 10;
const HORAS = [0, 9, 13, 17, 21], H = 36e5;

function hilos(D, ed, ultima){
  const J = Object.fromEntries(D.l.map(j => [j.p.id, j]));
  const r = lista => lista[ed.num % lista.length];
  const jugo = id => J[id] && J[id].s.g > 0;
  const gano = id => jugo(id) && J[id].w > J[id].l;
  const perdio = id => jugo(id) && J[id].l > J[id].w;
  const marca = id => `${J[id].w}V ${J[id].l}D`;
  const plata = J[BLACK]?.despues >= 800 && J[BLACK].despues < 1200;
  /* si a la última edición le falta medir a alguien, el podio usa la tabla de ahora */
  const tabla = D.tabla.length === D.l.length ? D.tabla : ultima ? [...D.l].sort((a, b) => b.p._elo - a.p._elo) : null;
  const out = [];
  const hilo = (tema, tipo, msgs) => out.push({tema, tipo, msgs});

  /* podio: solo si la tabla de esa fecha está completa */
  if (tabla && tabla.length > 2) {
    const [uno, dos, tres] = tabla.map(j => j.p.id);
    if (uno === BRYNDEN && [dos, tres].includes(POCHI) && [dos, tres].includes(REKITO)) hilo('La guerra por el segundo puesto', 'rojo', r([
      [[BRYNDEN, '¿Ya terminaron de pelear por el segundo? Acá arriba hace frío.'], [POCHI, 'Disfruta nomás. Estoy en mi prime y voy por el primero.'], [REKITO, 'Primero asegura el segundo, causa. Aquí sigo.']],
      [[POCHI, 'Requito no me aguanta. Yo sí juego todos los días.'], [REKITO, 'Habla con la tabla. El puesto no se regala.'], [BRYNDEN, 'Sigan mirándose entre ustedes. Yo sigo primero.']],
      [[BRYNDEN, 'El segundo puesto está más peleado que mi primero.'], [REKITO, 'No te acomodes mucho, que estoy tranquilo pero cerca.'], [POCHI, 'Ustedes hablen. Yo me voy a tirar una ranked más.']]]));
    else hilo('Cambios en el podio', 'rojo', [
      [uno, r(['La tabla no miente. Si quieren mi puesto, vengan.', 'Primer lugar. No tengo más declaraciones... bueno, sí: miren desde abajo.'])],
      [dos, r(['No te encariñes con la punta.', 'Estoy a nada. A nadita.'])],
      [tres, r(['Ustedes peleen, yo entro por el costado.', 'El podio todavía no se ha cerrado.'])]]);
  }

  /* Black Marvel contra Lobo: la rivalidad principal */
  if (J[BLACK] && J[LOBO]) hilo('Lobo y Black Marvel, otra vez', 'azul',
    perdio(BLACK) ? r([
      [[BLACK, 'Lobo, ¿vas a tirar cola o vas a seguir cuidando tu elo, pe?'], [LOBO, `Curioso que pregunte el del ${marca(BLACK)}.`], [BLACK, 'Mala racha nomás. No te achiques.'], [LOBO, 'El mismo cuento de siempre.']],
      [[BLACK, 'Lobo, eres malazo, mano. Todos lo saben.'], [LOBO, `Puede ser. ¿Y tu ${marca(BLACK)} cómo se llama?`], [BLACK, 'Se llama "el equipo no ayudó".']]])
    : gano(BLACK) ? r([
      [[BLACK, `${marca(BLACK)}, Lobo. Aprende, pe. Sigues siendo mi hijo.`], [LOBO, 'Tanto esfuerzo para eso. Buen intento.'], [BLACK, 'Te picaste.'], [LOBO, 'Si tú lo dices.']],
      [[BLACK, 'Ganando y sin miedo. Tú cuando quieras, Lobo.'], [LOBO, 'Interesante. Avísame cuando dure más de un día.']]])
    : r([
      [[BLACK, 'Puro floro, Lobo. Habla, ¿vas a jugar o no?'], [LOBO, 'Otra vez tú. Yo solo observo.'], [BLACK, 'Observa cómo arrugas.'], [LOBO, 'Qué necesidad.']],
      [[BLACK, 'Lobo, te escondes más que un Teemo.'], [LOBO, 'Y tú me extrañas más de lo que juegas.']]]));

  /* el mejor y el peor de la fecha */
  const conJuego = D.l.filter(j => j.s.g >= 2).sort((a, b) => b.w / b.s.g - a.w / a.s.g || b.w - a.w);
  const mejor = conJuego[0], peor = conJuego[conJuego.length - 1];
  if (mejor && gano(mejor.p.id)) {
    const id = mejor.p.id, v = {
      [LOBO]:'Normal. No sé por qué tanto alboroto.', [BLACK]:'¿Vieron? Y decían que puro humo. Vayan haciendo cola para pedir perdón.', [REKITO]:'No necesito hablar mucho. Ahí están los números.',
      [BRYNDEN]:'Desde arriba no los escucho.', [ZICORDS]:'Yo no dije nada... pero qué buena fecha, ¿no?', [DACHITO]:'Primero la chamba, después el LP. Hoy hubo de los dos.', [KAMEN]:'Vine a mirar y terminé ganando. Cosas que pasan.',
      [POCHI]:'Ahora sí. Ya encontré mi elo.', [L3CKER]:'Esto recién comienza. Están hablando con el futuro Maestro.', [NONI]:'Paso a paso. Que hablen los resultados.'};
    const resp = id === POCHI ? [REKITO, 'Anótenlo, que ese prime dura hasta la siguiente cola.'] : id === L3CKER ? [LOBO, 'Qué curioso. Avísanos cuando llegues.']
      : id === REKITO ? [KAMEN, '¡Eso, Requito! Yo apoyo desde la banca.'] : [ZICORDS === id ? BLACK : ZICORDS, 'Celebra rápido, antes de que se te acabe.'];
    hilo('Habla la figura de la fecha', 'verde', [[id, `${marca(id)}. ${v[id]}`], resp]);
  }
  if (peor && perdio(peor.p.id)) {
    const id = peor.p.id, excusa = {
      [LOBO]:'Ya pasará.', [BLACK]:'No fue mi culpa. Y el que opine, que tire cola.', [REKITO]:'Que digan lo que quieran. Aquí sigo.', [BRYNDEN]:'Hasta el líder descansa. Igual sigan intentando.',
      [ZICORDS]:'Ya, me regalé. Pasen de largo, por favor.', [DACHITO]:'Ando chambeando, gente. Déjenme producir.', [KAMEN]:'Yo solo vine a ver, no me metan.', [POCHI]:'Mi equipo no ayudó. La siguiente se gana.',
      [L3CKER]:'Mi elo no refleja mi nivel. Una mala racha nomás.', [NONI]:'Hoy no fue. Mañana será otro día.'};
    const pica = id === BLACK ? BRYNDEN : BLACK;
    hilo('Comunicado desde la derrota', 'negro', [[id, `${marca(id)}. ${excusa[id]}`],
      [pica, pica === BRYNDEN ? r(['Mucho hablas para tener ese récord.', 'Preocúpate por subir y después conversamos.']) : r(['Mucho floro, poca cola.', 'Qué palta contigo, mano.', 'No la haces, causa.'])],
      [ZICORDS === id ? KAMEN : ZICORDS, r(['Uy. Eso dolió.', 'Ya, pero tenía razón.', 'Qué abuso, le están haciendo cargamontón.'])]]);
  }

  /* Leker y la promesa de Maestro */
  if (J[L3CKER] && J[L3CKER].despues != null && J[L3CKER].despues < 2800) hilo('El Maestro prometido', 'magenta', r([
    [[L3CKER, 'Si me lo propongo llego a Maestro. Ustedes no entienden mi juego.'], [POCHI, '¿Y cuándo te lo vas a proponer?'], [L3CKER, 'Es cuestión de tiempo.'], [ZICORDS, 'Maestro en teoría.']],
    [[L3CKER, 'El techo de ustedes es mi piso.'], [LOBO, 'Entonces tu piso está bien alto. Sube a visitarlo.'], [L3CKER, 'Ya verán.']],
    [[L3CKER, 'No necesito demostrar nada.'], [BLACK, 'Menos mal, porque no demuestras nada, pe.'], [ZICORDS, 'JAJAJA, se prendió esto.']]]));

  /* boosteo: es pique, no un hecho comprobado */
  if (J[REKITO] && J[BRYNDEN]) hilo('Se abre el caso "elo con padrino"', 'azul', r([
    [[BLACK, 'Requito, tira solo queue sin padrino a ver qué pasa.'], [REKITO, 'Las partidas las juego yo. Preocúpate por tu elo.'], [KAMEN, 'No te dejes, Requito.'], [BRYNDEN, 'Yo solo vine a leer.']],
    [[L3CKER, 'Ese elo tiene dos autores.'], [REKITO, 'Hablan de boosteo porque no me alcanzan.'], [BRYNDEN, 'Ayuda no es regalo. De nada, igual.']],
    [[POCHI, 'El LP de algunos llega con servicio incluido.'], [REKITO, 'Si tan fácil es, súbanme pues.'], [KAMEN, '¡Qué buena novela!']]]));

  /* los que no aparecieron */
  if (J[DACHITO] && !jugo(DACHITO)) hilo('Parte de inasistencia', 'negro', r([
    [[DACHITO, 'Yo sí tengo chamba. Ustedes juegan todo el día.'], [BLACK, 'Excusas. Te da miedo perder LP.'], [DACHITO, 'Hablan mucho para gente que no trabaja.']],
    [[DACHITO, 'Tranquilos, gente. Ya tendrán noticias mías.'], [ZICORDS, '¿Este año o el otro?']]]));
  else if (J[KAMEN] && !jugo(KAMEN)) hilo('Desde la tribuna', 'verde', [
    [KAMEN, r(['Yo apoyo desde la banca. Que hable la ranked.', 'Sigan, sigan. Esto se puso bueno.'])], [REKITO, 'Tú quédate ahí, que la barra también juega.']]);

  if (J[NONI]) hilo('Mensaje de Lanoni al reto', 'magenta', [[NONI,
    gano(NONI) ? r(['A lo mío nomás, y hoy salió bien.', 'Poco a poco. Todavía falta.']) : perdio(NONI) ? r(['Vamos de nuevo. No me descarten todavía.', 'No todos los días salen. Seguimos.']) : r(['Sin apuro. Sigo en la mía.', 'No todos los avances hacen ruido.'])]]);

  if (plata && tabla?.[0].p.id === BRYNDEN) hilo('Cruce entre la cima y Plata', 'rojo', r([
    [[BLACK, 'Mucho primer puesto, pero no te veo tan seguro.'], [BRYNDEN, 'Es difícil verme desde Plata, causa.'], [ZICORDS, 'Qué tal papeada.']],
    [[BRYNDEN, 'El Plata volvió a opinar.'], [BLACK, 'Y el agrandado volvió a responder. Te piqué.'], [LOBO, 'Cada uno celebra lo que puede.']]]));
  return out;
}

function pintar({D, ed, ultima, quien, cara, eloTexto, esc}){
  const J = Object.fromEntries(D.l.map(j => [j.p.id, j]));
  /* en la edición más reciente los comunicados van saliendo durante el día */
  const todos = hilos(D, ed, ultima).map((h, i) => ({...h, sale:ultima ? ed.fin + HORAS[Math.min(i, HORAS.length - 1)] * H : 0}));
  const salidos = todos.filter(h => h.sale <= Date.now());
  const proximo = todos.filter(h => h.sale > Date.now()).sort((a, b) => a.sale - b.sale)[0];
  const lista = salidos.filter(h => !quien || h.msgs.some(m => m[0] === quien));
  const hora = t => new Date(t).toLocaleString('es-PE', {timeZone:'America/Lima', weekday:'long', hour:'2-digit', minute:'2-digit'});
  const mensaje = ([id, texto], i) => { const j = J[id]; return j ? `<li class="${i % 2 ? 'der' : ''}">${cara(j)}<div><b>${esc(j.p.name)}</b><small>${j.despues == null ? '' : eloTexto(j.despues)}</small><p>${esc(texto)}</p></div></li>` : ''; };
  return `<div class="bl-hoja">
    <header class="bl-prensa"><b>SALA DE PRENSA</b><span>Edición N.º ${ed.num}: unos declaran y otros no se aguantan</span></header>
    <div class="bl-filtro" role="group" aria-label="Filtrar por jugador"><button data-quien="0" aria-pressed="${!quien}">Todos</button>${D.l.map(j => `<button data-quien="${j.p.id}" aria-pressed="${quien === j.p.id}">${cara(j)}<span>${esc(j.p.name)}</span></button>`).join('')}</div>
    <div class="bl-hilos">${lista.map(h => `<article class="bl-hilo ${h.tipo}"><h3 class="bl-cinta">${h.tema}</h3><ul>${h.msgs.map(mensaje).join('')}</ul></article>`).join('') || '<p class="bl-nada">Este jugador no tiene declaraciones publicadas en esta edición.</p>'}</div>
    ${proximo ? `<p class="bl-proximo">Próximo comunicado: ${hora(proximo.sale)}</p>` : ''}
    <p class="bl-pie">Las declaraciones son inventadas, de puro pique entre amigos. Nadie dijo esto de verdad.</p></div>`;
}
return {pintar, hilos};
})();
