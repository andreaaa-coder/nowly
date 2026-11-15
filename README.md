# Nowly

Planificador diario para personas autistas y con TDAH. Sin cuentas, sin anuncios y sin
seguimiento. Los datos viven **solo en el teléfono**.

Ahora mismo es una app de uso personal (dos personas, Android).

---

## Instalar en el móvil

1. En el móvil, abre **github.com/andreaaa-coder/nowly/releases** (con tu sesión de GitHub iniciada).
2. En la versión más reciente, toca el archivo `nowly-0.5.N.apk`.
3. Android pedirá permiso para «instalar aplicaciones de origen desconocido»: acéptalo para el navegador.
4. Abre Nowly → Ajustes → Recordatorios y concede el permiso de notificaciones.

### Actualizar

Cada vez que se sube un cambio, GitHub Actions compila un APK nuevo y lo publica en
*Releases*. Para actualizar, **instala el APK nuevo encima**: no hace falta desinstalar.

> ⚠️ **No desinstales la app.** Desinstalar borra todos los datos. Antes de cualquier
> cosa rara (cambiar de móvil, reinstalar), haz **Ajustes → Datos → Exportar** y guarda el
> archivo JSON en un sitio seguro.

Todas las versiones se firman con la misma clave (`android/keystore/`). Por eso Android
acepta la actualización y conserva los datos. **No borres esa carpeta**: sin ella, la
siguiente versión no se podría instalar encima.

---

## Desarrollo

```bash
npm install
npm run dev               # http://localhost:3000
npm run typecheck && npm run lint
```

| Comando | Qué hace |
|---|---|
| `npm run build:web-android` | Exporta la web estática a `dist/` (sin rutas de servidor) |
| `npx cap sync android` | Copia `dist/` y los plugins al proyecto Android |
| `npm run apk` | Todo lo anterior + compila el APK en local (necesita JDK 21 y SDK de Android 36) |
| `npm run icons` | Regenera los iconos PNG (web y Android) a partir del diseño |

En desarrollo, `GET /api/selftest` ejecuta ~100 comprobaciones de la lógica (plantillas,
recordatorios, i18n, PWA…).

### Compilación del APK (GitHub Actions)

`.github/workflows/android.yml` se ejecuta en cada push y también a mano (pestaña
*Actions* → *APK de Android* → *Run workflow*):

1. `npm ci`, typecheck y lint.
2. Exporta la web y sincroniza Capacitor.
3. `./gradlew assembleRelease` firmado con la clave propia.
4. Sube el APK como artefacto y crea una *Release* `v0.5.N`.

`versionCode` = número de ejecución de Actions, así cada APK es una actualización válida.

---

## Cómo está hecho

- **Next.js 16 + React 19 + Tailwind 4**, todo en el cliente. En el APK se usa la
  exportación estática.
- **Capacitor 8** (Android, `targetSdk 36`). ID de la app: `app.nowly.planner`.
- **Datos**: `localStorage` detrás de `src/lib/store.ts` (sustituible por otro almacenamiento).
- **Recordatorios**: `src/lib/reminders.ts`. En el APK usa `@capacitor/local-notifications`
  con alarmas exactas (`USE_EXACT_ALARM`, concedido automáticamente en Android 13+).
  Plugin nativo propio `SystemSettingsPlugin` para abrir los ajustes de batería y notificaciones.
- **Asistente**: `src/lib/ai-service.ts`. Por defecto usa plantillas locales (sin red);
  la conexión de IA con clave propia es opcional y está desactivada.
- **Fuente** Atkinson Hyperlegible incluida en la app (no se descarga de internet).

```
src/
  app/(app)/     pantallas: now, today, capture, routines, library, history, task,
                 checkin, focus, review, tone, help, privacy, about, support,
                 onboarding, settings
  components/    componentes de interfaz y el proveedor de estado (planner-provider)
  data/          50 plantillas en JSON, ayuda y recursos
  lib/           modelo, datos, i18n, asistente, plantillas, recordatorios
public/          manifiesto, service worker, iconos
android/         proyecto Android (Capacitor), clave de firma en android/keystore/
scripts/         export-web, build-apk, make-icons
docs/            historial del proyecto generado
```

---

## Limitaciones conocidas

- **Los avisos se programan solo para el día de hoy.** Si un día no se abre la app, ese día
  no hay avisos. *(Pendiente de decidir: programar varios días por adelantado.)*
- **Sin copia automática**: si se desinstala la app o se borra su almacenamiento, los datos
  se pierden. La copia de seguridad automática de Android (Google) puede salvarlos al
  cambiar de móvil, pero no es fiable al 100 %. Exportad de vez en cuando.
- Los textos de las plantillas y la ayuda solo están en español.
- La app no se ha probado aún en un móvil real: primera prueba pendiente.
