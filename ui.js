/* ============ Componentes comunes (ver DISENO.md). Cargar antes de reto.js ============ */
const NOMBRES_CHAMP = {FiddleSticks:'Fiddlesticks', Fiddlesticks:'Fiddlesticks', MonkeyKing:'Wukong', XinZhao:'Xin Zhao', LeeSin:'Lee Sin', JarvanIV:'Jarvan IV',
  TwistedFate:'Twisted Fate', MasterYi:'Master Yi', MissFortune:'Miss Fortune', TahmKench:'Tahm Kench', AurelionSol:'Aurelion Sol', DrMundo:'Dr. Mundo',
  KogMaw:"Kog'Maw", RekSai:"Rek'Sai", KSante:"K'Sante", Kaisa:"Kai'Sa", Khazix:"Kha'Zix", Chogath:"Cho'Gath", Velkoz:"Vel'Koz", Belveth:"Bel'Veth", Leblanc:'LeBlanc', Renata:'Renata Glasc'};
/* nombre visible de un campeón (la API usa claves internas) */
function nombreChamp(n){ return NOMBRES_CHAMP[n] || n; }

(function(){
  /* 1. Todo lo que se puede tocar también se usa con teclado */
  function accesibles(){
    document.querySelectorAll('[onclick]:not(button,a,input,select,summary,dialog,[data-ui-key])').forEach(e => {
      e.dataset.uiKey = 1;
      if (!e.hasAttribute('tabindex')) e.tabIndex = 0;
      if (e.tagName !== 'TR' && !e.querySelector('button,a')) e.setAttribute('role', 'button');
    });
  }
  document.addEventListener('keydown', e => {
    const t = e.target;
    if ((e.key !== 'Enter' && e.key !== ' ') || !t.dataset?.uiKey) return;
    e.preventDefault();   // si no, el mismo Enter cierra la ventana que acaba de abrir
    if (!t.hasAttribute('onkeydown')) t.click();
  }, true);

  /* 2. Listas largas por tandas: <div data-tandas="10"> */
  function tandas(){
    document.querySelectorAll('[data-tandas]:not([data-listo])').forEach(c => {
      c.dataset.listo = 1;
      const paso = +c.dataset.tandas || 10, hijos = [...c.children];
      if (hijos.length <= paso) return;
      let n = paso;
      const b = Object.assign(document.createElement('button'), {type:'button', className:'ui-mas'});
      const pintar = () => { hijos.forEach((h, i) => h.hidden = i >= n); b.textContent = `Ver ${Math.min(paso, hijos.length - n)} más (${hijos.length - n} restantes)`; b.hidden = n >= hijos.length; };
      b.onclick = () => { n += paso; pintar(); };
      c.after(b); pintar();
    });
  }

  /* 3. Índice del apartado Logros */
  function subnav(){
    const r = document.querySelector('#records');
    if (!r || document.querySelector('.ui-subnav')) return;
    const caja = r.closest('article, section'), nav = document.createElement('nav');
    nav.className = 'ui-subnav'; nav.setAttribute('aria-label', 'Secciones de logros');
    [['#highlights', 'Destacados'], ['#records', 'Récords'], ['#verguenza', 'Vergüenza'], ['#duos', 'Dúos']].forEach(([id, t]) => {
      const b = Object.assign(document.createElement('button'), {type:'button', className:'ui-chip', textContent:t});
      b.onclick = () => document.querySelector(id)?.scrollIntoView({block:'start'});
      nav.append(b);
    });
    caja.prepend(nav);
  }

  /* 4. Cuenta regresiva viva */
  function reloj(){
    const b = document.querySelectorAll('.reloj div b');
    if (b.length < 2 || typeof FIN === 'undefined') return;
    const ms = Math.max(0, Date.parse(FIN) - Date.now());
    [Math.floor(ms / 864e5), Math.floor(ms / 36e5) % 24].forEach((v, i) => {
      const nf = b[i].querySelector('number-flow');
      if (nf) nf.update(v);
      else if (b[i].textContent !== String(v)) b[i].textContent = v;
      const unidad = ['día', 'hora'][i] + (v === 1 ? '' : 's');   // «1 hora», no «1 horas»
      if (b[i].nextElementSibling.textContent !== unidad) b[i].nextElementSibling.textContent = unidad;
    });
  }
  /* NumberFlow (MIT): anima los dígitos. Si el CDN falla, queda el texto normal. */
  import('https://cdn.jsdelivr.net/npm/number-flow@0.6.2/+esm').then(() => {
    document.querySelectorAll('.reloj div b').forEach(b => {
      const v = +b.textContent, nf = document.createElement('number-flow');
      b.textContent = ''; b.append(nf); nf.update(v);
    });
  }).catch(() => {});
  reloj();
  setInterval(reloj, 30000);

  /* 5. Barra superior y pestaña activa */
  function medir(){ const t = document.querySelector('.topbar'); if (t) document.documentElement.style.setProperty('--topbar', t.offsetHeight + 'px'); }
  function centrarPestana(){
    const a = document.querySelector('.pestanas a.activa'), n = a?.parentElement;
    if (n) n.scrollTo({left:a.offsetLeft - n.clientWidth / 2 + a.offsetWidth / 2});
  }
  addEventListener('resize', medir);
  addEventListener('hashchange', () => setTimeout(centrarPestana));

  let pendiente = false;
  const repasar = () => { pendiente = false; accesibles(); tandas(); subnav(); };
  addEventListener('DOMContentLoaded', () => {
    new MutationObserver(() => { if (!pendiente) { pendiente = true; requestAnimationFrame(repasar); } }).observe(document.body, {childList:true, subtree:true});
    medir(); repasar(); centrarPestana(); reloj();
  });
})();
