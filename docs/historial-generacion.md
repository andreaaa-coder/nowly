> Documento original que venía con el zip (versión B). Se conserva como referencia histórica: algunas rutas y versiones ya no coinciden (ahora es Capacitor 8, Android 36, sin base de datos y el APK se compila en GitHub Actions).

# Nowly

Planificador diario con apoyo para personas autistas y con TDAH. Sin cuentas, sin pagos, sin anuncios y sin seguimiento. Los datos se guardan en el dispositivo (localStorage), detrás de una capa de acceso a datos (`src/lib/store.ts`) que se puede sustituir por un backend sin cambiar la interfaz.

## Funciones

- **Ahora**: un solo bloque en pantalla, con "Terminado cuando", anillo de progreso y un botón principal. Opciones de bloqueo: versión de 2 minutos, dividir en pasos, mover a Más tarde. En modo de baja demanda muestra además una opción de descanso.
- **Hoy**: línea de tiempo vertical con bloques, marcador de "ahora", arrastre para reordenar, hasta 3 prioridades y explicación de cada cambio con Deshacer.
- **Capturar**: botón flotante fijo, dictado por voz (Web Speech), bandeja de entrada y compilado en candidatas con confirmación individual.
- **Ficha de tarea**: "Terminado cuando…", estimación editable con margen del 25 %, nivel de detalle 1-5, "Simplificar este paso", origen de los pasos, marca de esencial y "Empezar 2 minutos".
- **Rutinas** con vista previa y hora elegida, y **biblioteca de plantillas** con 50 plantillas en 14 categorías.
- **Registro diario**, **modo de baja demanda**, **revisión del día**, **qué ha cambiado**, **revisar el tono** (opcional) y **temporizador** sin penalizaciones vinculado al bloque actual.
- **Ajustes**: cuatro paletas, tres niveles de movimiento, tamaño y espaciado de texto, idioma, avisos por minuto, recordatorios, IA opcional, novedad, modo ambiente e instalación.
- **Centro de ayuda**, **privacidad**, **acerca de**, **visita guiada** y **apoyo y recursos** (opcional, lista vacía por defecto).

## Desarrollo

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # compilación de producción
npm start        # servidor de producción
```

## Interfaz AIService

Todas las funciones de apoyo pasan por una sola interfaz en `src/lib/ai-service.ts`:

```ts
type AIService = {
  name: string;
  remote: boolean;
  breakSteps(input: { title: string; doneWhen: string; detail: StepDetail }): Promise<AIServiceResult<StepBreakdown>>;
  compileBrainDump(texts: string[]): Promise<AIServiceResult<TaskCandidate[]>>;
  estimateTime(title: string): Promise<AIServiceResult<TimeEstimate>>;
  readTone(message: string): Promise<AIServiceResult<ToneReading> | null>;
};
```

Hay **dos implementaciones** y la interfaz de usuario nunca llama a ninguna directamente:

1. `localAIService` (`local-plantillas`): plantillas en JSON, coincidencia difusa por palabras clave y patrones de verbos. Sin red.
2. `createRemoteAIService` (`remoto-con-vuelta-a-plantillas`): llama al proveedor elegido desde el navegador. El proveedor se registra al arrancar solo cuando hay conexión activada y una clave guardada; en cualquier otro caso `getAIService()` devuelve la implementación local y no aparece ningún aviso.

Orden de resolución de "Dividir en pasos": plantilla coincidente → patrón genérico de verbos (limpiar, escribir, llamar, comprar, preparar, enviar, estudiar, ordenar) → conexión remota si está activada. El primer paso dura menos de 2 minutos y empieza con una acción física. La pantalla muestra el origen: "De la plantilla: X", "Patrón genérico de verbos" o el resultado remoto.

## Conexión de IA opcional (clave propia)

Desactivada por defecto. Ajustes → Conexión de IA: proveedor (Anthropic, Google, OpenRouter o un servidor compatible con OpenAI, con nota literal de que algunos proveedores bloquean las peticiones del navegador por su política CORS), nombre de modelo editable con valor por defecto, clave enmascarada, "Probar conexión" y "Quitar clave".

- Las llamadas salen directamente del navegador con `fetch`, sin servidor. Para Anthropic se envía `anthropic-dangerous-direct-browser-access: true`.
- La clave se guarda solo en este dispositivo. Nunca se registra, nunca va en una URL y **no se incluye en la exportación salvo que el usuario marque la casilla**.
- Avisos literales antes de activar: el coste lo factura el proveedor al usuario; hay que poner un límite de gasto en el panel del proveedor; la clave vive en este navegador, así que no debe usarse en dispositivos compartidos.
- Activación por función (pasos, compilado, estimaciones, tono) e interruptor "Previsualizar antes de enviar", que muestra el texto exacto que se envía.
- Fiabilidad: temporizador de espera de 30 s, dos reintentos con espera progresiva, validación estricta del JSON y vuelta automática a la implementación local con un mensaje claro (clave inválida, límite de peticiones, sin conexión, bloqueado por el navegador, respuesta mal formada, tiempo agotado, límite diario alcanzado).
- Contador local opcional con un límite diario voluntario que marca el usuario.

## Revisar el tono

Desactivada por defecto y **requiere conexión de IA activada**. Sin conexión, la pantalla muestra una explicación corta y no inventa ningún resultado. Con conexión, la lectura se etiqueta siempre con el aviso literal "Esto es una estimación y puede estar equivocada." Ante un fallo del proveedor no se muestra ninguna lectura.

## Registro diario y modo de baja demanda

**Registro**: energía (baja/media/alta), carga sensorial (baja/media/alta) y ánimo opcional. Dos toques obligatorios; el ánimo es un tercer toque opcional que guarda por sí solo. Máximo 3 toques y un registro por día. Si la energía es baja o la carga sensorial es alta, se sugiere un día más ligero y se ofrece el modo de baja demanda, siempre con confirmación del usuario.

**Modo de baja demanda**: un toque para activarlo y desactivarlo. Ahora muestra el bloque actual más "Descansar 10 minutos"; Hoy muestra solo los 2 bloques siguientes; los avisos se limitan a los bloques marcados como esenciales; la densidad visual baja (`--s-4`, `--s-5`, `--s-6` se reducen). Cada tarea y bloque tienen una marca de "esencial".

## Revisión del día

Opcional y se puede saltar. Muestra lo que se ha hecho, mueve lo pendiente a Más tarde sin penalización y permite anotar **una cosa que ha ido bien**, que se guarda por día y no cuenta para nada.

## Novedad y modo ambiente

- **Novedad** (desactivada por defecto): rota solo contenido cosmético — el color de acento y los mensajes de recompensa — según la programación que el usuario elija (semanal o mensual). La estructura, la navegación y la posición de los controles nunca cambian.
- **Modo ambiente** (desactivado por defecto): el tinte de fondo cambia muy despacio según la franja horaria (mañana, tarde, noche), con contraste bajo y sin animación en bucle.
- **Aviso de hiperfoco** (desactivado por defecto): en el temporizador, tras las horas que el usuario fija, pregunta "¿Necesitas comida, agua o un descanso?".

## Visita guiada

Tres pasos cortos y saltables: idioma y perfil de ajustes (con una línea literal de explicación por perfil), tema y nivel de movimiento con vista previa en vivo, y añadir una rutina de plantilla de forma opcional. Se abre **una sola vez** la primera vez que se usa la aplicación y no vuelve a aparecer; se puede saltar con un toque y volver a verla desde la cabecera.

## Instalación

Tarjeta de ayuda en Ajustes con instrucciones cortas para Android (Chrome) y iOS (Safari). Nunca insiste. El service worker avisa de forma literal y no insistente: "Hay una versión nueva disponible" con "Actualizar ahora" y "Seguir con esta versión".

## Aplicación para Android (APK)

El proyecto Android está en `android/` (Capacitor 6). El APK de depuración ya compilado está en `public/downloads/nowly-debug.apk` y se descarga desde la web en `/downloads/nowly-debug.apk` (también hay un enlace en Ajustes → Instalar la aplicación).

**Instalarlo en el teléfono:** abre el enlace de descarga en el navegador del teléfono, toca el archivo descargado y acepta el permiso de "instalar aplicaciones de origen desconocido" que pide Android. Es una compilación de depuración, firmada con la clave de depuración de Android: sirve para instalarla a mano, no para publicarla en una tienda.

### Requisitos para compilarlo

- Node 20 o superior.
- JDK 17 (`JAVA_HOME`).
- SDK de Android (`ANDROID_HOME`) con `platforms;android-34` y `build-tools;34.0.0`:

```bash
sdkmanager "platform-tools" "platforms;android-34" "build-tools;34.0.0"
```

### Comandos exactos

Todo en un paso:

```bash
export JAVA_HOME=/ruta/al/jdk-17
export ANDROID_HOME=/ruta/al/android-sdk
./scripts/build-apk.sh
```

O paso a paso (es lo que hace el script):

```bash
# 1. Exportación estática de la web, sin código de servidor (salida en out/)
CAPACITOR_BUILD=1 npm run build

# 2. Copia a dist/ (webDir de Capacitor), sin la carpeta de descargas
rm -rf dist && cp -r out dist && rm -rf dist/downloads

# 3. Sincronizar la web y los plugins con el proyecto Android
echo "sdk.dir=$ANDROID_HOME" > android/local.properties
npx cap sync android

# 4. Compilar el APK de depuración
cd android && ./gradlew assembleDebug --no-daemon && cd ..
# Resultado: android/app/build/outputs/apk/debug/app-debug.apk

# 5. Instalarlo en un teléfono conectado por USB con la depuración activada
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
```

Si el proyecto `android/` no existiera, se crea con `npx cap add android` (después hay que volver a añadir `SystemSettingsPlugin.java`, el registro en `MainActivity.java` y los permisos del manifiesto).

### Cómo funciona dentro del APK

- `CAPACITOR_BUILD=1` activa `output: "export"` en `next.config.ts`: las 19 pantallas se generan como archivos estáticos y los manejadores de servidor (`/api/*`) quedan fuera. La app no necesita red.
- Las rutas de los archivos son absolutas (`/_next/…`) a propósito: Capacitor sirve `dist/` desde la raíz de `https://localhost`. Las rutas relativas romperían las pantallas en subcarpetas.
- Capacitor devuelve el `index.html` raíz para cualquier ruta sin extensión. Por eso `src/app/page.tsx` es una página de entrada que navega en cliente a la pantalla pedida (o a Ahora), con un contador que evita bucles.
- La ficha de tarea es `/task?id=…` y no `/tasks/[id]`: las tareas viven en el dispositivo y no se pueden generar páginas estáticas por cada una.
- El service worker no se registra dentro del APK: los archivos ya están en el dispositivo.

Antes de publicar en una tienda: cambia `appId` y `appName` en `capacitor.config.ts`, firma con tu propia clave y rellena `public/.well-known/assetlinks.json`.

## Recordatorios

`src/lib/reminders.ts` define `ReminderService` con dos implementaciones elegidas al ejecutar. La interfaz solo usa `getReminderService()`, `syncReminders()` y `scheduleTestReminder()`.

| | Web | Nativa (APK) |
|---|---|---|
| Detección | por defecto | `Capacitor.isNativePlatform()` |
| Motor | temporizadores + API de Notificaciones | `@capacitor/local-notifications` |
| Con la app cerrada | no llegan | llegan (programados en el sistema) |
| Tras reiniciar el teléfono | — | el plugin los restaura (`RECEIVE_BOOT_COMPLETED`) |

- El plugin se carga con `import()` dinámico solo en nativo, así que la versión web funciona sin él.
- **Reprogramación:** al abrir la app y cada vez que un bloque se edita, se completa, se mueve, se añade o se quita (o cambia un ajuste de avisos), se cancelan los avisos pendientes y se vuelve a programar el día entero desde los datos guardados.
- **Espaciado en segundo plano:** con el teléfono en reposo se garantiza como máximo una notificación cada 9 minutos. Se recorre la lista desde el final: el último aviso siempre es notificación; uno anterior solo si dista 9 minutos o más del siguiente aceptado. El resto se muestra dentro de la app.
- **Opcionales por bloque:** en Hoy → Opciones → "Desactivar recordatorios de este bloque". Hay además un interruptor general en Ajustes. La aplicación se usa completa sin recordatorios.
- **Ajustes → Recordatorios (solo en el APK):** estado del permiso de notificaciones y del permiso de alarma exacta, con botones que abren los ajustes del sistema; lista de comprobación de batería con consejos para Samsung, Xiaomi, OnePlus/Oppo y Pixel; aviso de no instalar la app en el Espacio privado de Android; y "Enviar un recordatorio de prueba en 1 minuto".
- Texto literal en la app: "Los recordatorios pueden retrasarse si tu teléfono está ahorrando batería."
- Los botones de ajustes de notificaciones y de batería usan un plugin propio muy pequeño (`android/app/src/main/java/app/nowly/planner/SystemSettingsPlugin.java`); el de alarma exacta usa el plugin oficial.

## Calidad y accesibilidad

- Contraste verificado por cálculo en las cuatro paletas: texto principal 11.97–19.69:1, texto suave 5.59–11.07:1, texto sobre botón 7.74–13.49:1. Todas superan AA.
- Objetos de toque de 48 px como mínimo en todos los botones.
- Anillo de foco visible de 3 px en toda la aplicación.
- Diseño comprobado a 360 px: filas de formularios con `flex-wrap`, cabecera truncada y columna única centrada de 680 px como máximo.
- Tres niveles de movimiento. "Sin movimiento" se aplica de forma automática si el sistema pide menos movimiento; los esqueletos se muestran estáticos.
- Fuera de línea: el service worker guarda la cáscara de la aplicación y los datos viven en el dispositivo.

## Plantillas

`src/data/templates/*.json`: **50 plantillas** en las 14 categorías. Cada una tiene `id`, `title`, `category`, `tags` (energía y carga sensorial), `estimateMin`, `doneWhen` y pasos en tres niveles (`broad`, `medium`, `tiny`). Reglas de escritura: español literal, frases cortas en imperativo, primer paso de menos de 2 minutos y con acción física, sin lenguaje de juicio y sin consejos médicos. Los usuarios pueden crear, duplicar, importar y exportar plantillas como JSON.

## Estructura

```
src/
  app/(app)/        now, today, capture, routines, library, history, task, checkin, focus, review, tone, help, privacy, about, support, onboarding, settings
  components/       biblioteca de componentes sobre los tokens de diseño
  data/             plantillas (7 archivos JSON), ayuda, recursos
  lib/              modelo, capa de datos, i18n, ai-service, ai-remote, plantillas, recordatorios, movimiento
public/             manifest, service worker, iconos, .well-known, downloads/nowly-debug.apk
android/            proyecto Android de Capacitor (plugin propio, permisos, iconos)
scripts/            build-apk.sh
```

---

## Fase 4: recordatorios nativos y APK

**Implementado**
- APK de depuración compilado en este entorno (Capacitor 6, JDK 17, SDK 34): `public/downloads/nowly-debug.apk`, 6,4 MB, paquete `app.nowly.planner`, Android 5.1 o superior.
- `ReminderService` con implementación web y nativa elegidas con `Capacitor.isNativePlatform()`, plugin cargado de forma dinámica.
- Ajustes → Recordatorios con los controles nativos: permiso de notificaciones, permiso de alarma exacta, ajustes de batería, consejos por marca, aviso del Espacio privado y recordatorio de prueba en 1 minuto.
- Reprogramación desde los datos guardados al abrir la app y al cambiar cualquier bloque.
- Regla de una notificación garantizada cada 9 minutos; el resto pasa a avisos dentro de la app.
- Recordatorios opcionales por bloque e interruptor general.
- Script `scripts/build-apk.sh` y comandos exactos en este README.
- Iconos de la aplicación (normal, redondo y adaptable) y fondo de arranque con los colores de Nowly.

**Corregido durante esta fase**
- Los recordatorios no se programaban nunca: el efecto calculaba los avisos pero entregaba al servicio un plan vacío.
- El plugin de Capacitor se devolvía desde una función `async`; la promesa le pedía `.then()` y Capacitor lo trataba como un método nativo inexistente. Habría roto todos los recordatorios en el teléfono. Lo detectó la prueba con navegador.
- La página de ayuda montaba un segundo proveedor de datos y una segunda cáscara dentro de los del layout.
- El permiso de notificaciones se comparaba con `"GRANTED"` y el plugin devuelve `"granted"`.

**Probado**
- Navegador real (Chromium sin interfaz, 360 × 740) sobre la misma exportación que va dentro del APK, servida imitando a Capacitor: primer arranque y visita guiada, las 4 pestañas, mover bloques y deshacer, ficha de tarea, captura y compilado, rutinas, paletas, registro diario, baja demanda, revisión, las 16 pantallas sin desbordamiento horizontal, y el modo nativo simulado.
- Contenido del APK inspeccionado con `aapt2` y `apksigner`: permisos, receptores, archivos web, clases nativas y firma.

**No implementado o no probado**
- El APK **no se ha instalado en un teléfono ni en un emulador**: aquí no hay ninguno. No se ha visto llegar una notificación real, ni abrirse las pantallas de ajustes del sistema, ni el comportamiento con el ahorro de batería de cada marca.
- No hay versión para iOS.
- El APK es de depuración: no está firmado para publicar ni optimizado (sin minificación de código nativo).
- Los avisos solo se programan para el día de hoy. Si no se abre la app en todo un día, ese día no tiene avisos.
- Tras reiniciar el teléfono, quien restaura los avisos es el plugin; la app solo los reconstruye cuando se vuelve a abrir.
- No hay acciones dentro de la notificación (por ejemplo, "Hecho"): tocarla abre la app.

## Fase 3: qué se implementó

**Registro diario y modo de baja demanda**
- Registro con máximo 3 toques y un registro por día; el ánimo es opcional y guarda solo.
- Sugerencia de día más ligero con energía baja o carga sensorial alta, con confirmación del usuario.
- Modo de baja demanda: un toque para activarlo y desactivarlo; Ahora con bloque actual y descanso; Hoy con los 2 bloques siguientes; avisos limitados a lo esencial (forzado por el modo); densidad visual reducida.
- Marca de "esencial" en tareas y bloques, editable desde Opciones en Hoy y desde la ficha de tarea.

**Revisión del día**
- Opcional y saltable, con lo que se ha hecho, movimiento de lo pendiente a Más tarde sin penalización y campo nuevo para anotar **una cosa que ha ido bien**, guardado por día.

**Visita guiada**
- Tres pasos saltables con selector de idioma en el primer paso, perfil de ajustes con explicación literal, tema y movimiento con vista previa en vivo, y rutina opcional de plantilla.
- Se abre una sola vez y no se repite (`onboardingDone`); se puede saltar y volver a ver desde la cabecera.

**Novedad y modo ambiente**
- Novedad desactivada por defecto: rota el color de acento y los mensajes de recompensa según la programación semanal o mensual elegida, sin cambiar nunca la estructura.
- Modo ambiente desactivado por defecto, con tinte por franja horaria y sin animación en bucle.
- Aviso de hiperfoco desactivado por defecto con horas configurables.

**Conexión de IA (clave propia)**
- Segunda implementación de `AIService` en `src/lib/ai-remote.ts` con temporizador de espera de 30 s, dos reintentos con espera progresiva, validación estricta del JSON y vuelta automática a la implementación local con mensajes literales por motivo.
- El proveedor se registra solo cuando hay conexión activada y clave guardada; sin conexión no aparece ningún aviso y todo funciona con plantillas.
- Ajustes con proveedor, modelo editable, clave enmascarada, "Probar conexión" y "Quitar clave"; avisos literales antes de activar; activación por función; "Previsualizar antes de enviar"; contador local con límite diario voluntario.
- La clave no se incluye en la exportación salvo que se marque la casilla.

**Revisar el tono**
- Requiere conexión de IA activada. Sin conexión muestra una explicación corta y no inventa resultados; ante un fallo del proveedor tampoco.
- Resultado etiquetado siempre con "Esto es una estimación y puede estar equivocada."

**Plantillas**
- Biblioteca ampliada de 12 a **50 plantillas** en las 14 categorías, todas con pasos amplios, medios y muy pequeños, estimación, "Terminado cuando…" y etiquetas de energía y carga sensorial.
- Validación automática de las reglas de escritura (primer paso físico y de menos de 2 minutos, sin lenguaje de juicio).

**Apoyo y recursos**
- Página estática dirigida por `resources.json` (país, nombre, descripción, enlace o teléfono, fecha de verificación), desactivada por defecto, con estructura completa y estado vacío; sin números ni organizaciones inventados. Enlazada solo desde el registro diario cuando se activa en Ajustes.

**Instalación y calidad**
- Tarjeta de instalación en Ajustes con instrucciones cortas y sin insistir; flujo de actualización seguro con aviso literal.
- Pasada de calidad: contraste calculado por paleta, foco visible, objetos de 48 px, filas con `flex-wrap` a 360 px, cabecera truncada, esqueletos estáticos con movimiento reducido y soporte fuera de línea.

## Pendiente de fases anteriores

- **Recordatorios nativos**: hechos en la fase 4 (ver arriba); el APK está compilado pero no probado en un dispositivo real.
- **Prueba Lighthouse formal**: no se ha ejecutado. El contraste se comprobó por cálculo y el ancho de 360 px con un navegador real.
- **Traducciones del contenido**: el catálogo de interfaz cubre es-ES y en, pero el contenido de las 50 plantillas, el centro de ayuda y los recursos sigue solo en español.
- **Conexión de IA probada en vivo**: la implementación remota está escrita y validada por tipos, pero no se ha llamado a ningún proveedor real porque no hay clave de prueba.
- **Recordatorios por bloque con marca**: la marca de "esencial" existe y filtra los avisos, pero falta una pantalla dedicada para revisar qué bloques la llevan.

## Limitaciones conocidas

- Los recordatorios web pueden no llegar si la aplicación está cerrada o si el teléfono ahorra batería. El aviso se muestra literalmente en Ajustes.
- El dictado por voz depende del soporte de Web Speech del navegador; si no está disponible se avisa y se puede escribir el texto.
- El arrastre de bloques usa eventos de puntero y táctiles propios, no una biblioteca de arrastre; en pantallas muy pequeñas puede ser más cómodo usar Subir y Bajar en Opciones.
- El compilado de la bandeja divide por líneas, viñetas, comas y "y"/"and"; los textos con puntuación poco habitual pueden producir candidatas imprecisas que el usuario edita o descarta.
- La coincidencia de plantillas es por palabras clave normalizadas; títulos muy distintos a las plantillas caen en el patrón genérico de verbos.
- El modo ambiente no anima el color: cambia de un tinte fijo a otro según la franja horaria, para evitar cualquier animación en bucle.
- La exportación de datos incluye todo salvo la clave de IA, que se excluye salvo que se marque la casilla; la exportación no cifra el archivo.
