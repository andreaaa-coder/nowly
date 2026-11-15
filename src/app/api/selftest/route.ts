import { getAIService, localAIService } from "@/lib/ai-service";
import { getBundledTemplates, TEMPLATE_CATEGORIES, searchTemplates, buildLocalSteps, matchTemplate } from "@/lib/templates";
import { translate, LOCALES } from "@/lib/i18n";
import { applyBackgroundSpacing, buildReminders, getReminderService, toNativeId } from "@/lib/reminders";
import { createSeedData, hhmmToMinutes, minutesToHHMM, durationText, secondsText, todayKey, parseImportedData, ALL_THEMES, type Theme } from "@/lib/model";
import { PALETTES, PALETTE_GROUPS } from "@/lib/palettes";
import { normalizePlannerData, presetSettings } from "@/lib/model";
import { PROVIDER_DEFAULTS, detectProvider, openAiBaseUrl } from "@/lib/ai";
import { INTRO_SCRIPT } from "@/lib/intro-script";
import { LOCKUP_WIDTH, WORDMARK } from "@/lib/brand";
import { applyDataAction, buildContext, describeAction, parseReply, quickPrompts, systemPrompt, validateActions } from "@/lib/assistant";
import {
  SUPPORT_DEFAULTS,
  activeSteps,
  behindMinutes,
  buildRoutineReminders,
  isRelevant,
  isScheduledOn,
  scheduleText,
  supportFor,
  totalMinutes,
} from "@/lib/routine-support";

export const dynamic = "force-dynamic";

type Check = { name: string; pass: boolean; detail?: string };
const checks: Check[] = [];
function check(name: string, pass: boolean, detail?: string) {
  checks.push({ name, pass, detail });
}

export async function GET() {
  // La lista es del módulo: se vacía en cada llamada para no acumular resultados.
  checks.length = 0;
  /* ---------------- 1. AIService (implementación local) ---------------- */
  try {
    const svc = getAIService();
    check("AIService activo es la implementación local", svc === localAIService, svc.name);
    check("AIService declara remote:false", svc.remote === false);

    for (const detail of [1, 2, 3, 4, 5] as const) {
      const result = await svc.breakSteps({ title: "Hacer la colada", doneWhen: "La ropa está colgada", detail });
      const first = result.value.steps[0];
      check(
        `breakSteps nivel ${detail} devuelve pasos`,
        result.value.steps.length >= 3 && result.value.steps.length <= 12,
        `${result.value.steps.length} pasos`,
      );
      check(
        `breakSteps nivel ${detail}: primer paso < 2 min`,
        first.estimateMin < 2,
        `${first.estimateMin} min`,
      );
      check(
        `breakSteps nivel ${detail}: origen válido`,
        ["template", "pattern", "remote"].includes(result.source),
        result.source,
      );
    }

    // Plantilla coincidente por palabras clave
    const tpl = await svc.breakSteps({ title: "Ir al supermercado", doneWhen: "", detail: 3 });
    check(
      "breakSteps reconoce plantilla por palabras clave",
      tpl.source === "template" && Boolean(tpl.templateTitle),
      `${tpl.source} · ${tpl.templateTitle ?? "ninguna"}`,
    );

    // Patrón genérico de verbos
    const generic = await svc.breakSteps({ title: "Reorganizar el archivo de notas sueltas", doneWhen: "", detail: 3 });
    check("breakSteps usa patrón genérico cuando no hay plantilla", generic.source === "pattern", generic.source);

    // Compilado de la bandeja: líneas, viñetas, comas y "y"/"and"
    const compiled = await svc.compileBrainDump([
      "Pedir cita en el dentista\nComprar detergente y bolsas de basura",
      "- Preguntar a Sam por la factura\n- Devolver el jersey azul antes del viernes",
    ]);
    check("compileBrainDump separa por líneas", compiled.value.length >= 5, `${compiled.value.length} candidatas`);
    check(
      "compileBrainDump separa por 'y'",
      compiled.value.some((item) => item.title.toLowerCase().includes("bolsas")) &&
        !compiled.value.some((item) => item.title.toLowerCase().includes("detergente y bolsas")),
      compiled.value.map((item) => item.title).join(" | "),
    );
    check(
      "compileBrainDump quita viñetas",
      compiled.value.every((item) => !/^[-–—*•·]/.test(item.title)),
      "",
    );
    check(
      "compileBrainDump da estimación y doneWhen a cada candidata",
      compiled.value.every((item) => item.estimateMin >= 5 && item.doneWhen.length > 5),
      "",
    );
    check(
      "compileBrainDump no duplica",
      new Set(compiled.value.map((item) => item.title.toLowerCase())).size === compiled.value.length,
      "",
    );

    // Estimaciones: plantilla primero, tabla después
    const estTemplate = await svc.estimateTime("Hacer la colada");
    check("estimateTime usa la plantilla cuando coincide", estTemplate.value.matchedTemplateTitle !== undefined, `${estTemplate.value.estimateMin} min`);
    const estTable = await svc.estimateTime("Llamar a la farmacia");
    check("estimateTime cae a la tabla de palabras clave", estTable.value.estimateMin === 10, `${estTable.value.estimateMin} min`);
    const estDefault = await svc.estimateTime("Reorganizar el archivo de notas sueltas");
    check("estimateTime tiene valor por defecto", estTable.value.estimateMin >= 5 && estDefault.value.estimateMin >= 5, `${estDefault.value.estimateMin} min`);

    // La lectura de tono local devuelve null (no inventa resultados)
    const tone = await svc.readTone("Hola, gracias por el informe.");
    check("readTone local no inventa resultados", tone === null, String(tone));
  } catch (error) {
    check("AIService se ejecuta sin excepciones", false, String(error));
  }

  /* ---------------- 2. Biblioteca de plantillas ---------------- */
  try {
    const all = getBundledTemplates();
    check("Biblioteca con 40 o más plantillas", all.length >= 40, `${all.length} plantillas`);

    const categories = new Set(TEMPLATE_CATEGORIES.map((item) => item.id).filter((item) => item !== "all"));
    const covered = new Set(all.map((item) => item.category));
    const missing = [...categories].filter((item) => !covered.has(item));
    check("Las 14 categorías están cubiertas", missing.length === 0, `faltan: ${missing.join(", ") || "ninguna"}`);

    const badIds = all.filter((item) => !/^[a-z0-9-]+$/.test(item.id) || item.id.length < 8);
    check("Identificadores de plantilla válidos y únicos", badIds.length === 0 && new Set(all.map((i) => i.id)).size === all.length, `${badIds.length} incorrectos`);

    const badSteps = all.filter(
      (item) =>
        !item.steps.broad.length ||
        !item.steps.medium.length ||
        !item.steps.tiny.length ||
        item.steps.broad.length > item.steps.medium.length ||
        item.steps.medium.length > item.steps.tiny.length,
    );
    check(
      "Cada plantilla tiene 3 niveles de detalle y crecen en granularidad",
      badSteps.length === 0,
      badSteps.map((item) => item.id).join(", ") || "ok",
    );

    const badFirst = all.filter((item) => item.steps.tiny[0] === undefined || item.steps.tiny[0].length < 4);
    check("Primer paso definido en cada plantilla", badFirst.length === 0, badFirst.map((item) => item.id).join(", ") || "ok");

    const badTags = all.filter((item) => !["low", "medium", "high"].includes(item.tags.energy) || !["low", "medium", "high"].includes(item.tags.sensory));
    check("Etiquetas de energía y carga sensorial válidas", badTags.length === 0, `${badTags.length} incorrectas`);

    const badEstimate = all.filter((item) => !(5 <= item.estimateMin && item.estimateMin <= 240));
    check("Estimaciones dentro del rango 5-240 min", badEstimate.length === 0, `${badEstimate.length} fuera de rango`);

    const badDone = all.filter((item) => item.doneWhen.length < 10);
    check("Cada plantilla define 'Terminado cuando…'", badDone.length === 0, badDone.map((item) => item.id).join(", ") || "ok");

    // Búsqueda y filtros
    const byText = searchTemplates({ query: "colada" });
    check("Búsqueda por texto encuentra plantillas", byText.length >= 1, `${byText.length}`);
    const byEnergy = searchTemplates({ energy: "low" });
    check("Filtro por energía funciona", byEnergy.length > 0 && byEnergy.every((item) => item.tags.energy === "low"), `${byEnergy.length} de energía baja`);
    const byCategory = searchTemplates({ category: "morning" });
    check("Filtro por categoría funciona", byCategory.length > 0 && byCategory.every((item) => item.category === "morning"), `${byCategory.length} de mañana`);
    const combined = searchTemplates({ query: "colada", category: "home", energy: "medium" });
    check("Búsqueda y filtros combinados", combined.length >= 1, `${combined.length}`);
    const empty = searchTemplates({ query: "zzzzqwwxxx" });
    check("Búsqueda sin resultados devuelve lista vacía", empty.length === 0, "");

    // buildLocalSteps con detalle 1..5 produce recuentos crecientes o iguales
    const counts = ([1, 3, 5] as const).map((detail) => buildLocalSteps("Limpiar la cocina", detail).steps.length);
    check("Los pasos crecen con el nivel de detalle", counts[0] <= counts[1] && counts[1] <= counts[2], counts.join(" → "));
  } catch (error) {
    check("Biblioteca de plantillas se ejecuta sin excepciones", false, String(error));
  }

  /* ---------------- 3. i18n: claves usadas en la interfaz ---------------- */
  try {
    // Claves extraídas de los archivos de la interfaz.
    const fs = await import("node:fs");
    const path = await import("node:path");
    const used = new Set<string>();
    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (/\.(tsx|ts)$/.test(entry.name) && !full.includes("i18n.ts")) {
          const raw = fs.readFileSync(full, "utf8");
          // Se quitan los comentarios antes de buscar claves: si no, un comentario
          // con un ejemplo como t("clave") crearía una clave que no existe.
          const text = raw
            .replace(/\/\*[\s\S]*?\*\//g, " ")
            .replace(/(^|[^:])\/\/[^\n]*/g, "$1 ");
          for (const match of text.matchAll(/(?<![\w$.])t\(\s*["'`]([\w.]+)["'`]/g)) used.add(match[1]);
        }
      }
    };
    walk(path.join(process.cwd(), "src"));

    const missing: string[] = [];
    for (const key of used) {
      if (translate("es", key) === key) missing.push(`es:${key}`);
      if (translate("en", key) === key) missing.push(`en:${key}`);
    }
    check("Todas las claves usadas existen en es-ES y en", missing.length === 0, `${used.size} claves · faltan: ${missing.slice(0, 6).join(", ") || "ninguna"}`);

    check("Ambos idiomas declarados", Object.keys(LOCALES).length === 2, Object.keys(LOCALES).join(", "));
    check("Las claves no devuelven texto vacío", [...used].every((key) => translate("es", key).length > 0), "");
  } catch (error) {
    check("i18n se verifica sin excepciones", false, String(error));
  }

  /* ---------------- 4. Recordatorios ---------------- */
  try {
    // Hora fija de referencia (hoy a las 08:00): la prueba no depende de la hora
    // real. Antes, por la noche, los bloques «dentro de 3 horas» pasaban de medianoche.
    const reference = new Date();
    reference.setHours(8, 0, 0, 0);
    const base = todayKey(reference);
    const nowMinutes = 8 * 60;
    const slot = (offsetMin: number, lengthMin: number) => ({
      startTime: minutesToHHMM(nowMinutes + offsetMin),
      endTime: minutesToHHMM(nowMinutes + offsetMin + lengthMin),
    });
    const s1 = slot(60, 30);
    const s2 = slot(100, 15);
    const s3 = slot(160, 30);
    const blocks = [
      { id: "b1", date: base, startTime: s1.startTime, endTime: s1.endTime, type: "task" as const, essential: true, done: false },
      { id: "b2", date: base, startTime: s2.startTime, endTime: s2.endTime, type: "rest" as const, essential: false, done: false },
      { id: "b3", date: base, startTime: s3.startTime, endTime: s3.endTime, type: "task" as const, essential: false, done: true },
    ];
    const opts = {
      warning10: true,
      warning5: true,
      warning2: true,
      warning0: false,
      essentialOnly: false,
      quietHoursEnabled: false,
      quietFrom: "21:00",
      quietTo: "08:00",
      labelFor: () => "Bloque",
      now: reference.getTime(),
    };
    const built = buildReminders(blocks, opts);
    // Dos bloques pendientes con 3 avisos cada uno; el bloque hecho no genera ninguno.
    check("buildReminders crea avisos para bloques pendientes", built.length === 6, `${built.length} (el bloque hecho no genera avisos)`);
    check("Los avisos son en el futuro", built.every((item) => item.fireAt > reference.getTime()), "");
    check("Cada aviso apunta a un bloque concreto", built.every((item) => ["b1", "b2"].includes(item.blockId)), "");

    const spaced = applyBackgroundSpacing(built);
    const notifs = spaced.notifications;
    let minGap = Number.POSITIVE_INFINITY;
    for (let index = 1; index < notifs.length; index += 1) {
      minGap = Math.min(minGap, notifs[index].fireAt - notifs[index - 1].fireAt);
    }
    check(
      "La regla de 9 minutos se aplica: los avisos garantizados no se solapan",
      minGap === Number.POSITIVE_INFINITY || minGap >= 9 * 60 * 1000,
      minGap === Number.POSITIVE_INFINITY ? "un solo aviso" : `${Math.round(minGap / 60000)} min`,
    );
    check(
      "Todos los avisos quedan clasificados",
      spaced.notifications.length + spaced.inAppCues.length === built.length,
      `${spaced.notifications.length} notificaciones · ${spaced.inAppCues.length} internos`,
    );
    // Dentro de cada bloque los tres avisos están a 2-5 minutos, así que solo el
    // último de cada bloque se entrega como notificación garantizada.
    check(
      "El último aviso de cada bloque es la notificación garantizada",
      notifs.length === 2 && spaced.inAppCues.length === 4,
      `${notifs.length} notificaciones · ${spaced.inAppCues.length} internos`,
    );
    check(
      "La notificación de cada bloque es su aviso más tardío",
      [...notifs].sort((a, b) => a.fireAt - b.fireAt).every((item) => item.id.endsWith("-2")),
      notifs.map((item) => item.id).join(", ") || "ninguna",
    );

    // Dos bloques con avisos casi simultáneos: solo el último es notificación.
    const close1 = slot(200, 30);
    const close2 = slot(200, 30);
    const closeBlocks = [
      { id: "c1", date: base, startTime: close1.startTime, endTime: close1.endTime, type: "task" as const, essential: true, done: false },
      { id: "c2", date: base, startTime: close2.startTime, endTime: close2.endTime, type: "task" as const, essential: true, done: false },
    ];
    const closeBuilt = buildReminders(closeBlocks, opts);
    const closeSpaced = applyBackgroundSpacing(closeBuilt);
    check(
      "Avisos simultáneos: uno garantizado y el resto internos",
      closeBuilt.length === 6 && closeSpaced.notifications.length === 1 && closeSpaced.inAppCues.length === 5,
      `${closeSpaced.notifications.length} notificaciones · ${closeSpaced.inAppCues.length} internos`,
    );

    const essentialOnly = buildReminders(blocks, { ...opts, essentialOnly: true });
    check("essentialOnly filtra los bloques no esenciales", essentialOnly.length === 3 && essentialOnly.every((item) => item.blockId === "b1"), `${essentialOnly.length}`);

    const quiet = buildReminders(blocks, { ...opts, quietHoursEnabled: true, quietFrom: "00:00", quietTo: "23:59" });
    check("Las horas de silencio suprimen los avisos", quiet.length === 0, `${quiet.length}`);

    const optedOut = buildReminders(
      blocks.map((item) => (item.id === "b1" ? { ...item, reminders: false } : item)),
      opts,
    );
    check("Un bloque con recordatorios desactivados no genera avisos", optedOut.length === 3 && optedOut.every((item) => item.blockId === "b2"), `${optedOut.length}`);

    // Cadena de avisos cada 8 minutos: se conservan los que distan 9 minutos o más.
    const chain = [0, 8, 16, 24].map((minute) => ({ id: `x-${minute}`, blockId: "x", fireAt: Date.now() + (60 + minute) * 60000, title: "t", body: "b" }));
    const chainSpaced = applyBackgroundSpacing(chain);
    check(
      "Espaciado: se conserva el último aviso y los anteriores que distan 9 minutos o más",
      chainSpaced.notifications.map((item) => item.id).join(",") === "x-8,x-24" && chainSpaced.inAppCues.length === 2,
      chainSpaced.notifications.map((item) => item.id).join(","),
    );

    const ids = built.map((item) => toNativeId(item.id));
    check("Identificadores nativos: enteros positivos de 32 bits y sin repetir", ids.every((id) => Number.isInteger(id) && id >= 0 && id < 2147483647) && new Set(ids).size === ids.length, ids.slice(0, 2).join(", "));
    check("En el servidor (sin Capacitor) el motor elegido es el web", getReminderService().name === "web", getReminderService().name);

    const lowDemandOpts = { ...opts, essentialOnly: true };
    const lowDemand = buildReminders(closeBlocks, lowDemandOpts);
    check("En baja demanda solo avisan los bloques esenciales", lowDemand.every((item) => ["c1", "c2"].includes(item.blockId)), `${lowDemand.length}`);
  } catch (error) {
    check("Recordatorios se verifican sin excepciones", false, String(error));
  }

  /* ---------------- 5. Datos de ejemplo y capa de almacenamiento ---------------- */
  try {
    const seed = createSeedData();
    check("Datos de ejemplo con tareas", seed.tasks.length >= 3, `${seed.tasks.length} tareas`);
    check("Datos de ejemplo con rutinas", seed.routines.length === 3, `${seed.routines.length} rutinas`);
    check("Datos de ejemplo con bandeja de entrada", seed.captures.length >= 5, `${seed.captures.length} notas`);
    check("Los bloques del ejemplo son coherentes (fin > inicio)", seed.blocks.every((block) => hhmmToMinutes(block.endTime) > hhmmToMinutes(block.startTime)), `${seed.blocks.length} bloques`);
    check("Las tareas del ejemplo tienen 'Terminado cuando…'", seed.tasks.every((task) => task.doneWhen.length > 5), "");
    check("Las tareas del ejemplo tienen pasos", seed.tasks.every((task) => task.steps.length >= 4), "");

    const roundTrip = parseImportedData(JSON.stringify(seed));
    check("parseImportedData acepta una exportación válida", roundTrip !== null && roundTrip.tasks.length === seed.tasks.length, "");
    check("parseImportedData rechaza un archivo inválido", parseImportedData("no es json") === null && parseImportedData('{"x":1}') === null, "");
    check("parseImportedData rellena campos ausentes", (() => {
      const partial = parseImportedData(JSON.stringify({ tasks: seed.tasks, blocks: seed.blocks }));
      return partial !== null && Array.isArray(partial.reviews) && Array.isArray(partial.routines);
    })(), "");
  } catch (error) {
    check("Capa de almacenamiento se verifica sin excepciones", false, String(error));
  }

  /* ---------------- 6. Utilidades de tiempo ---------------- */
  try {
    check("hhmmToMinutes convierte correctamente", hhmmToMinutes("09:30") === 570, String(hhmmToMinutes("09:30")));
    check("minutesToHHMM rellena con ceros", minutesToHHMM(570) === "09:30", minutesToHHMM(570));
    check("minutesToHHMM envuelve más de 24 h", minutesToHHMM(1500) === "01:00", minutesToHHMM(1500));
    check("durationText para menos de una hora", durationText(45) === "45 min", durationText(45));
    check("durationText para horas exactas", durationText(60) === "1 h", durationText(60));
    check("durationText para horas y minutos", durationText(105) === "1 h 45 min", durationText(105));
    check("secondsText rellena con ceros", secondsText(65) === "01:05", secondsText(65));
    check("secondsText no da valores negativos", secondsText(-5) === "00:00", secondsText(-5));
    check("todayKey tiene formato YYYY-MM-DD", /^\d{4}-\d{2}-\d{2}$/.test(todayKey()), todayKey());
  } catch (error) {
    check("Utilidades de tiempo se verifican sin excepciones", false, String(error));
  }

  /* ---------------- 7. Paletas ---------------- */
  try {
    const fs = await import("node:fs");
    const css = fs.readFileSync("public/../src/app/globals.css", "utf8");
    const required = [
      "--bg", "--surface-raised", "--surface-sunken", "--text", "--text-muted", "--text-faint",
      "--line", "--accent", "--accent-strong", "--accent-soft", "--on-accent", "--success",
      "--success-soft", "--rest", "--rest-soft", "--focus", "--warning", "--warning-soft", "--glass",
    ];

    check("Hay 16 paletas en el catálogo", PALETTES.length === 16, `${PALETTES.length}`);
    check("El tipo Theme declara 16 valores", ALL_THEMES.length === 16, `${ALL_THEMES.length}`);
    check("Catálogo y tipo Theme coinciden", new Set(PALETTES.map((item) => item.id)).size === ALL_THEMES.length, "");
    check("Tres grupos de paletas", PALETTE_GROUPS.length === 3, PALETTE_GROUPS.map((g) => g.id).join(", "));

    const blocks = new Map(
      [...css.matchAll(/html\[data-theme="([^"]+)"\]\s*\{([^}]*)\}/g)].map((m) => [m[1], m[2]] as const),
    );
    check("Cada paleta del catálogo tiene sus tokens en CSS", PALETTES.every((item) => blocks.has(item.id)), `${blocks.size} bloques`);
    check("No hay temas en CSS fuera del catálogo", [...blocks.keys()].every((id) => PALETTES.some((item) => item.id === id)), "");

    const incomplete: string[] = [];
    for (const [name, body] of blocks) {
      const missing = required.filter((token) => !body.includes(token));
      if (missing.length) incomplete.push(`${name}: ${missing.join(",")}`);
    }
    check("Las 16 paletas definen los 19 tokens", incomplete.length === 0, incomplete.join(" | ") || "ok");

    // Contraste AA calculado sobre los tokens reales de cada paleta.
    const lum = (hex: string) => {
      const h = hex.replace("#", "");
      const parts = [0, 2, 4].map((index) => parseInt(h.slice(index, index + 2), 16) / 255);
      const [r, g, b] = parts.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const ratio = (a: string, b: string) => {
      const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
      return (x + 0.05) / (y + 0.05);
    };
    const token = (body: string, name: string) => {
      const match = body.match(new RegExp(`${name.replace(/-/g, "\\-")}:\\s*#([0-9a-fA-F]{6})`));
      return match ? match[1] : null;
    };
    const lowContrast: string[] = [];
    for (const [name, body] of blocks) {
      const surface = token(body, "--surface-raised");
      const text = token(body, "--text");
      const muted = token(body, "--text-muted");
      const accentStrong = token(body, "--accent-strong");
      const onAccent = token(body, "--on-accent");
      if (!surface || !text || !muted || !accentStrong || !onAccent) {
        lowContrast.push(`${name}: token ausente`);
        continue;
      }
      const pairs: Array<[string, number, string]> = [
        [`${name} texto`, ratio(text, surface), "4.5"],
        [`${name} texto suave`, ratio(muted, surface), "4.5"],
        [`${name} botón`, ratio(onAccent, accentStrong), "4.5"],
      ];
      for (const [label, value, min] of pairs) {
        if (value < Number(min)) lowContrast.push(`${label} = ${value.toFixed(2)} (mínimo ${min})`);
      }
    }
    check("Las 16 paletas cumplen AA de contraste", lowContrast.length === 0, lowContrast.join(" | ") || "ok");

    // Las muestras del catálogo coinciden con los tokens reales.
    const mismatch: string[] = [];
    for (const palette of PALETTES) {
      const body = blocks.get(palette.id);
      if (!body) continue;
      // token() devuelve el hex sin "#"; las muestras lo llevan.
      const bg = palette.swatch[0].replace("#", "");
      const accent = palette.swatch[1].replace("#", "");
      const text = palette.swatch[2].replace("#", "");
      if (token(body, "--bg") !== bg) mismatch.push(`${palette.id}: --bg`);
      if (token(body, "--accent") !== accent) mismatch.push(`${palette.id}: --accent`);
      if (token(body, "--text") !== text) mismatch.push(`${palette.id}: --text`);
    }
    check("Las muestras del catálogo coinciden con los tokens", mismatch.length === 0, mismatch.join(", ") || "ok");

    // La validación de datos acepta cualquier paleta del catálogo y rechaza otras.
    const probe = (theme: string) => {
      const seed = createSeedData();
      const parsed = parseImportedData(JSON.stringify({ ...seed, settings: { ...seed.settings, theme } }));
      return parsed?.settings.theme;
    };
    const allThemes: Theme[] = [...ALL_THEMES];
    check("normalizePlannerData acepta las 16 paletas", allThemes.every((theme) => probe(theme) === theme), "");
    check("normalizePlannerData rechaza una paleta desconocida", probe("inventado") === "light", "");
    check("normalizePlannerData acepta alto contraste oscuro", probe("contrastDark") === "contrastDark", "");
  } catch (error) {
    check("Paletas se verifican sin excepciones", false, String(error));
  }

  /* ---------------- 8. PWA y activos ---------------- */
  try {
    const fs = await import("node:fs");
    const manifest = JSON.parse(fs.readFileSync("public/manifest.webmanifest", "utf8")) as Record<string, unknown>;
    check("Manifest tiene nombre y nombre corto", Boolean(manifest.name) && Boolean(manifest.short_name), "");
    check("Manifest tiene start_url y scope", Boolean(manifest.start_url) && Boolean(manifest.scope), "");
    check("Manifest declara display standalone", manifest.display === "standalone", String(manifest.display));
    check("Manifest declara theme_color y background_color", Boolean(manifest.theme_color) && Boolean(manifest.background_color), "");
    const icons = manifest.icons as Array<Record<string, unknown>>;
    check(
      "Manifest tiene iconos 192 y 512 en ambos propósitos",
      [192, 512].every((size) =>
        ["any", "maskable"].every((purpose) => icons.some((icon) => String(icon.sizes) === `${size}x${size}` && icon.purpose === purpose)),
      ),
      `${icons.length} iconos`,
    );
    check("Manifest tiene atajos para Capturar y Ahora", ((manifest.shortcuts as unknown[]) ?? []).length >= 2, String(((manifest.shortcuts as unknown[]) ?? []).length));

    const sw = fs.readFileSync("public/sw.js", "utf8");
    check("El service worker es JavaScript válido", !/\bas\s+\{/.test(sw) && !/:\\s*string/.test(sw), "");
    const installHandler = sw.slice(sw.indexOf('addEventListener("install"'), sw.indexOf('addEventListener("activate"'));
    check("El service worker no se activa solo (decide la persona)", installHandler.length > 0 && !installHandler.includes("skipWaiting()"), "");
    check("El service worker responde a SKIP_WAITING", sw.includes("SKIP_WAITING"), "");
    check("El service worker tiene manejador de fetch", sw.includes("addEventListener(\"fetch\""), "");
    check("El service worker no consulta /api/", sw.includes("/api/"), "");
  } catch (error) {
    check("Activos PWA se verifican sin excepciones", false, String(error));
  }


  /* ---------------- Rutinas a medida, perfiles y modo guiado ---------------- */
  try {
    const seed = createSeedData();
    const morning = seed.routines[0];
    check("Semilla: datos de modo guiado vacíos", Array.isArray(seed.runs) && Array.isArray(seed.routineAutoAdded));
    check("Semilla: la rutina de mañana tiene pasos opcionales", morning.steps.some((step) => step.optional));
    check(
      "Versión mínima quita los opcionales",
      activeSteps(morning, true).length === morning.steps.filter((step) => !step.optional).length &&
        activeSteps(morning, false).length === morning.steps.length,
    );
    check("Versión mínima nunca queda vacía", activeSteps({ ...morning, steps: morning.steps.map((step) => ({ ...step, optional: true })) }, true).length === morning.steps.length);
    check("Duración con margen entre pasos", totalMinutes(morning.steps, 2) === totalMinutes(morning.steps, 0) + (morning.steps.length - 1) * 2);
    check("Apoyos por perfil: autismo enseña la secuencia", supportFor(morning, "autism").showSequence && supportFor(morning, "autism").stepTimer === "calm");
    check("Apoyos por perfil: TDAH arranque mínimo y cuenta atrás", supportFor(morning, "adhd").tinyStart && supportFor(morning, "adhd").stepTimer === "countdown");
    check("Apoyos propios de la rutina mandan sobre el perfil", supportFor({ ...morning, support: { ...SUPPORT_DEFAULTS.adhd, stepTimer: "none" } }, "autism").stepTimer === "none");
    check("Opciones relevantes por perfil", isRelevant("showSequence", "autism") && !isRelevant("showSequence", "adhd") && isRelevant("tinyStart", "adhd"));
    check("Perfil autismo oculta el temporizador de foco", presetSettings.autism.show?.focus === false && presetSettings.autism.show?.checkin === true);
    check("Perfil TDAH oculta el registro diario", presetSettings.adhd.show?.checkin === false && presetSettings.adhd.show?.capture === true);
    const normalized = normalizePlannerData({ ...seed, settings: { ...seed.settings, show: undefined, settingsView: "x" } } as never);
    check("Datos antiguos: visibilidad y vista de ajustes por defecto", normalized.settings.show.capture === true && normalized.settings.settingsView === "profile");

    const scheduled = { ...morning, schedule: { enabled: true, days: [1, 2, 3, 4, 5], time: "07:30", autoAdd: false } };
    check("Texto del horario", scheduleText(scheduled) === "De lunes a viernes a las 07:30", String(scheduleText(scheduled)));
    const monday = new Date(2026, 10, 16, 6, 0); // lunes
    const sunday = new Date(2026, 10, 15, 6, 0); // domingo
    check("Horario: lunes sí, domingo no", isScheduledOn(scheduled, monday) && !isScheduledOn(scheduled, sunday));
    const reminders = buildRoutineReminders({ routines: [scheduled], blocks: [], runs: [], preset: "autism", now: sunday.getTime() });
    check("Avisos de rutina para la semana (5 días × aviso previo + inicio)", reminders.length === 10, `${reminders.length}`);
    check("Aviso previo 10 min antes en autismo", reminders.some((item) => item.id.endsWith("-pre") && new Date(item.fireAt).getHours() === 7 && new Date(item.fireAt).getMinutes() === 20));
    check("Los avisos de rutina abren el modo guiado", reminders.every((item) => item.route?.startsWith("/routine-run")));
    const autoAdd = { ...scheduled, schedule: { ...scheduled.schedule, autoAdd: true, days: [0, 1, 2, 3, 4, 5, 6] } };
    const autoReminders = buildRoutineReminders({ routines: [autoAdd], blocks: [], runs: [], preset: "autism", now: sunday.getTime() });
    check("Rutina que entra sola: hoy avisa su bloque, no el horario", !autoReminders.some((item) => item.id.includes(todayKey(sunday))), `${autoReminders.length}`);

    const startedAt = new Date(monday.getTime());
    const run = {
      id: "r1",
      routineId: morning.id,
      date: todayKey(monday),
      startedAt: startedAt.toISOString(),
      stepIndex: 1,
      stepStartedAt: new Date(startedAt.getTime() + 8 * 60000).toISOString(),
      pausedAt: null,
      pausedMs: 0,
      done: [],
      skipped: [],
      minimal: false,
      finishedAt: null,
    };
    const steps = activeSteps(morning, false);
    // Paso 1 dura 3 min y se tardó 8: 5 min de retraso.
    check("Retraso acumulado en modo guiado", behindMinutes(run, steps, 0, startedAt.getTime() + 9 * 60000) === 5, String(behindMinutes(run, steps, 0, startedAt.getTime() + 9 * 60000)));
    const runReminders = buildRoutineReminders({ routines: [morning], blocks: [], runs: [run], preset: "adhd", now: startedAt.getTime() + 9 * 60000 });
    check("Aviso de fin de paso en modo guiado", runReminders.some((item) => item.id === "run-r1-1" && item.route === "/routine-run?run=r1"));
    const pausedReminders = buildRoutineReminders({ routines: [morning], blocks: [], runs: [{ ...run, pausedAt: new Date().toISOString() }], preset: "adhd", now: startedAt.getTime() + 9 * 60000 });
    check("En pausa no hay aviso de fin de paso", !pausedReminders.some((item) => item.id.startsWith("run-")));
  } catch (error) {
    check("Rutinas a medida se verifican sin excepciones", false, String(error));
  }


  /* ---------------- Asistente con IA ---------------- */
  try {
    const seed = createSeedData();
    const today = todayKey();
    const block = seed.blocks.find((item) => item.date === today && !item.done)!;
    const routine = seed.routines[0];
    const valid = validateActions(
      [
        { type: "move_block", blockId: block.id, startTime: "9:30", why: "Para tener margen" },
        { type: "move_block", blockId: "inventado", startTime: "10:00" },
        { type: "add_task", title: "Llamar al dentista", estimateMin: 9999, steps: ["Buscar el número", { text: "Llamar", estimateMin: 5 }] },
        { type: "start_routine", routineId: routine.id },
        { type: "set_visibility", feature: "assistant", show: false },
        { type: "borrar_todo" },
      ],
      seed,
    );
    check("Asistente: descarta ids inventados y acciones desconocidas", valid.length === 3, valid.map((a) => a.type).join(","));
    check("Asistente: normaliza la hora (9:30 → 09:30)", valid[0].type === "move_block" && valid[0].startTime === "09:30");
    check("Asistente: limita los minutos y acepta pasos como texto", valid[1].type === "add_task" && valid[1].estimateMin === 480 && valid[1].steps?.length === 2);
    check("Asistente: no puede ocultarse a sí mismo", !valid.some((a) => a.type === "set_visibility"));

    const reply = parseReply('```json\n{"reply":"Vale","actions":[{"type":"add_capture","text":"Comprar pan"}],"quickReplies":["Gracias"]}\n```', seed);
    check("Asistente: entiende JSON dentro de bloque de código", reply.reply === "Vale" && reply.actions.length === 1 && reply.quickReplies[0] === "Gracias");
    const plain = parseReply("Hola, ¿qué tal?", seed);
    check("Asistente: texto normal se muestra sin acciones", plain.reply === "Hola, ¿qué tal?" && plain.actions.length === 0);

    const moved = applyDataAction(seed, { type: "move_block", blockId: block.id, startTime: "18:00" });
    const after = moved.data.blocks.find((item) => item.id === block.id)!;
    const duration = (b: { startTime: string; endTime: string }) => hhmmToMinutes(b.endTime) - hhmmToMinutes(b.startTime);
    check("Asistente: mover un bloque mantiene la duración", after.startTime === "18:00" && duration(after) === duration(block), `${after.startTime}-${after.endTime}`);
    const added = applyDataAction(seed, { type: "add_task", title: "Prueba", estimateMin: 15, schedule: true, startTime: "20:00", steps: [{ text: "Uno", estimateMin: 2 }] });
    const newTask = added.data.tasks[added.data.tasks.length - 1];
    check("Asistente: añadir tarea a Hoy crea tarea, pasos y bloque", newTask.title === "Prueba" && newTask.steps.length === 1 && added.data.blocks.some((b) => b.taskId === newTask.id && b.startTime === "20:00"));
    const withRoutine = applyDataAction(seed, { type: "add_routine", name: "Noche", steps: [{ text: "Lavarse los dientes", durationMin: 3, optional: true }], schedule: { days: [1, 2], time: "22:00" } });
    const created = withRoutine.data.routines[withRoutine.data.routines.length - 1];
    check("Asistente: crear rutina con horario y paso opcional", created.name === "Noche" && created.schedule?.time === "22:00" && created.steps[0].optional === true);
    check("Asistente: describe cada acción con texto literal", describeAction(valid[0], seed).title.includes("a las 09:30"));

    const context = buildContext(seed, new Date(), "/now");
    check("Asistente: el contexto lleva los ids reales del día", JSON.stringify(context).includes(block.id) && Array.isArray(context.rutinas));
    const autismPrompt = systemPrompt({ ...seed, settings: { ...seed.settings, preset: "autism" } }, context);
    const adhdPrompt = systemPrompt({ ...seed, settings: { ...seed.settings, preset: "adhd", ai: { ...seed.settings.ai, aboutMe: "Trabajo de 9 a 17" } } }, context);
    check("Asistente: instrucciones distintas por perfil", autismPrompt.includes("literal") && adhdPrompt.includes("UNA próxima acción") && adhdPrompt.includes("Trabajo de 9 a 17"));
    check("Asistente: instrucciones con teléfonos de ayuda en España", autismPrompt.includes("112") && autismPrompt.includes("024"));
    check("Asistente: atajos según el perfil", quickPrompts("autism", { hasRun: false, lowDemand: false }).includes("Ha cambiado el plan") && quickPrompts("adhd", { hasRun: false, lowDemand: false }).includes("No consigo empezar"));
    const migrated = normalizePlannerData({ ...seed, settings: { ...seed.settings, ai: { ...seed.settings.ai, provider: "anthropic", model: "claude-3-5-haiku-latest", features: { breakdown: true, compile: true, estimate: false, tone: false } } } } as never);
    check("Datos antiguos: modelo retirado se actualiza y aparece el asistente", migrated.settings.ai.model === "claude-haiku-4-5" && migrated.settings.ai.features.assistant === true && migrated.settings.ai.aboutMe === "");
    check(
      "IA: reconoce el proveedor por la clave",
      detectProvider("gsk_abc") === "groq" && detectProvider("sk-ant-x") === "anthropic" && detectProvider("sk-or-v1-x") === "openrouter" && detectProvider("AIzaX") === "google" && detectProvider("sk-proj-x") === "openai" && detectProvider("hola") === null,
    );
    check("IA: Groq usa su dirección compatible con OpenAI", openAiBaseUrl({ provider: "groq", baseUrl: "" }) === "https://api.groq.com/openai/v1" && PROVIDER_DEFAULTS.groq.model.includes("gpt-oss"));
    const groqFixed = normalizePlannerData({ ...seed, settings: { ...seed.settings, ai: { ...seed.settings.ai, provider: "openai", model: "gpt-5-mini", key: "gsk_test" } } } as never);
    const groqOld = normalizePlannerData({ ...seed, settings: { ...seed.settings, ai: { ...seed.settings.ai, provider: "groq", model: "llama-3.3-70b-versatile", key: "gsk_test" } } } as never);
    check(
      "IA: clave de Groq con otro proveedor se corrige sola",
      groqFixed.settings.ai.provider === "groq" && groqFixed.settings.ai.model === "openai/gpt-oss-120b" && groqOld.settings.ai.model === "openai/gpt-oss-120b",
    );
  } catch (error) {
    check("Asistente se verifica sin excepciones", false, String(error));
  }

  /* ---------------- Animación de entrada ---------------- */
  try {
    const introMode = (settings: Record<string, unknown> | null, opts: { seen?: boolean; reduce?: boolean } = {}) => {
      const attrs: Record<string, string> = {};
      const session: Record<string, string> = opts.seen ? { "nowly.intro": "1" } : {};
      const env = {
        document: { documentElement: { setAttribute: (key: string, value: string) => (attrs[key] = value) } },
        sessionStorage: { getItem: (key: string) => session[key] ?? null, setItem: (key: string, value: string) => (session[key] = value) },
        localStorage: { getItem: () => (settings ? JSON.stringify({ settings }) : null) },
        matchMedia: () => ({ matches: Boolean(opts.reduce) }),
      };
      new Function("document", "sessionStorage", "localStorage", "matchMedia", "window", INTRO_SCRIPT)(
        env.document, env.sessionStorage, env.localStorage, env.matchMedia, { matchMedia: env.matchMedia },
      );
      return { mode: attrs["data-intro"], marked: session["nowly.intro"] === "1" };
    };
    const first = introMode(null);
    check("Entrada: primera vez, logo animado y se marca la sesión", first.mode === "animated" && first.marked);
    check("Entrada: no se repite en la misma sesión", introMode(null, { seen: true }).mode === "skip");
    check(
      "Entrada: sin movimiento (o el sistema lo pide) → logo quieto",
      introMode({ motion: "off", intro: "auto" }).mode === "static" && introMode({ motion: "subtle" }, { reduce: true }).mode === "static",
    );
    check(
      "Entrada: se respeta la elección de Ajustes",
      introMode({ motion: "off", intro: "animated" }).mode === "animated" && introMode({ intro: "none" }).mode === "skip" && introMode({ intro: "static" }).mode === "static",
    );
    check("Entrada: el logotipo vectorial tiene la palabra y la composición", WORDMARK.d.length > 1000 && !WORDMARK.d.includes("NaN") && LOCKUP_WIDTH > 1500);
    check("Entrada: ajuste desconocido vuelve a «auto»", normalizePlannerData({ ...createSeedData(), settings: { ...createSeedData().settings, intro: "raro" } } as never).settings.intro === "auto");
  } catch (error) {
    check("Animación de entrada se verifica sin excepciones", false, String(error));
  }

  const passed = checks.filter((item) => item.pass).length;
  const failed = checks.filter((item) => !item.pass);
  return Response.json(
    {
      total: checks.length,
      passed,
      failed: failed.length,
      ok: failed.length === 0,
      failures: failed,
      checks,
    },
    { status: failed.length === 0 ? 200 : 500 },
  );
}
