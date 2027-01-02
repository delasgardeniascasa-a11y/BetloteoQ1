# Reglas de diseño de BetloteoQ

## Dónde vive cada cosa
| Archivo | Qué contiene |
|---|---|
| `ui.css` | Colores, tipografías, radios, espacios y componentes comunes. |
| `ui.js` | Comportamientos comunes: teclado, listas por tandas, índice, reloj, nombres de campeón. Se carga antes de `reto.js`. |
| `temporada.js`, `temporada.css` | Cambio de temporada y apartado «Partidas». 2027 usa la misma página; 2026 queda en `index.html?temporada=2026`. |
| `reto.css`, `gala.css`, `diario.css` | La maquetación y el estilo propio de cada apartado. |

## Reglas
1. **Colores:** usar las variables (`--panel`, `--text`, `--muted`, `--gold`, `--up`, `--down`, `--blue`, `--primero`). No escribir colores sueltos en pantallas nuevas.
2. **Significado fijo:** verde = sube o gana, rojo = baja o pierde, amarillo `--primero` = primer lugar, naranja `--gold` = acción o selección.
3. **Tipografía:** `--font` para el texto, `--titulo` para títulos y cifras. Anton solo dentro del diario.
4. **Tamaños:** en pantallas nuevas, `--fs-xs` (12px) es el mínimo.
5. **Radios:** `--r-s` en botones y campos, `--r-m` en tarjetas, `--r-pill` en píldoras. El diario y la gala tienen estilo propio.
6. **Espacios:** de `--s-1` (4px) a `--s-6` (32px).
7. **Botones:** si hace algo, es un `<button>`; si lleva a otro sitio, un `<a>`. Alto mínimo de 36px.
8. **Animación:** solo cuando informa un cambio. Respetar `prefers-reduced-motion`.
9. **Teléfono:** probar a 390px; la página no debe desplazarse hacia los lados.

## Componentes
| Componente | Uso |
|---|---|
| Lista larga | `<div data-tandas="10">…</div>` muestra 10 y agrega «Ver más». |
| Elemento tocable que no es botón | Con `onclick` basta: `ui.js` le pone foco y Enter/Espacio. |
| Píldora de navegación | `<button class="ui-chip">` dentro de `<nav class="ui-subnav">`. |
| Nombre de campeón visible | `nombreChamp(clave)`, nunca la clave interna (`MonkeyKing`). |

## Antes de sumar una biblioteca
El sitio es HTML y JavaScript sin compilación. Solo conviene lo que funcione así, resuelva algo que CSS no resuelve y siga andando si el CDN falla.
Hoy se usa únicamente [NumberFlow](https://number-flow.barvian.me/vanilla) 0.6.2 (MIT), en la cuenta regresiva de la portada.
