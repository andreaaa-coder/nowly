# Marca de Nowly

**Idea:** calma y orden. Un sol tranquilo (el «ahora») sobre tres pasos en orden, cada uno algo más corto que el anterior: lo que toca ahora y lo que viene después, sin sorpresas.

## Archivos

| Archivo | Uso |
|---|---|
| `nowly-icon.svg` | Icono de la app (vector, fondo azul tinta y esquinas redondeadas). Es la versión oficial. |
| `nowly-mark.svg` | Solo el dibujo, sin fondo, para poner sobre fondos oscuros. |
| `nowly-icon.png` | Imagen original del icono (generada con IA, referencia). |
| `nowly-logo.png` | Logo horizontal con el nombre «Nowly» (generado con IA). |

Los iconos de Android y de la web se generan a partir del vector con `npm run icons` (`scripts/make-icons.mjs`).

## Colores

| Nombre | Hex | Dónde |
|---|---|---|
| Tinta | `#24414D` | Fondo del icono, texto del logo |
| Arena | `#F4D5A8` | Sol |
| Coral | `#EE8A6E` | Primer paso |
| Salvia | `#A7C29E` | Segundo paso |
| Crema | `#F6F1E7` | Tercer paso, fondo de la pantalla de arranque |

## Reglas sencillas

- Deja aire alrededor del icono: como mínimo, el ancho del primer paso dividido entre cuatro.
- No cambies el orden de los colores ni el tamaño relativo de los pasos.
- Sobre fondos claros, usa el icono con su fondo tinta; sobre fondos oscuros, puedes usar `nowly-mark.svg`.
