// Asistente con IA (clave propia). Habla con la persona y PROPONE cambios en la
// app (añadir tareas, mover bloques, crear rutinas…). Nada se aplica sin que la
// persona diga que sí. Todo sale directamente de este móvil al proveedor elegido.

import { PROVIDER_DEFAULTS, openAiBaseUrl, type AiConfig } from "@/lib/ai";
import {
  hhmmToMinutes,
  minutesToHHMM,
  newId,
  todayKey,
  type Block,
  type FeatureVisibility,
  type PlannerData,
  type Preset,
  type Routine,
  type RoutineSupport,
  type Task,
} from "@/lib/model";
import { activeRunToday, activeSteps, profileOf, scheduleText, supportFor } from "@/lib/routine-support";

/* -------------------------------- Tipos -------------------------------- */

export type AssistantAction =
  | { type: "add_task"; title: string; doneWhen?: string; estimateMin?: number; steps?: StepInput[]; schedule?: boolean; startTime?: string; why?: string }
  | { type: "add_steps"; taskId: string; steps: StepInput[]; replace?: boolean; why?: string }
  | { type: "schedule_task"; taskId: string; startTime?: string; why?: string }
  | { type: "move_block"; blockId: string; startTime: string; why?: string }
  | { type: "remove_block"; blockId: string; why?: string }
  | { type: "complete_block"; blockId: string; why?: string }
  | { type: "add_break"; startTime?: string; durationMin: number; label?: string; why?: string }
  | { type: "add_routine"; name: string; icon?: string; steps: RoutineStepInput[]; schedule?: { days: number[]; time: string; autoAdd?: boolean }; why?: string }
  | { type: "update_routine_support"; routineId: string; support: Partial<RoutineSupport>; why?: string }
  | { type: "start_routine"; routineId: string; minimal?: boolean; why?: string }
  | { type: "add_capture"; text: string; why?: string }
  | { type: "low_demand"; on: boolean; why?: string }
  | { type: "set_visibility"; feature: keyof FeatureVisibility; show: boolean; why?: string }
  | { type: "open"; screen: Screen; why?: string };

type StepInput = { text: string; estimateMin: number };
type RoutineStepInput = { text: string; durationMin: number; optional?: boolean; note?: string };
type Screen = "now" | "today" | "capture" | "routines" | "settings" | "checkin" | "focus" | "review";

export type ActionState = "pending" | "done" | "dismissed";

export type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  text: string;
  createdAt: string;
  actions?: AssistantAction[];
  actionStates?: ActionState[];
  quickReplies?: string[];
  /** Mensaje de error o aviso (no se envía al proveedor). */
  error?: boolean;
};

export type AssistantReply = { reply: string; actions: AssistantAction[]; quickReplies: string[] };

export type AssistantFailure = "disabled" | "noKey" | "invalidKey" | "rate" | "network" | "blocked" | "badResponse" | "timeout" | "limitReached" | "model";

export const FAILURE_TEXT: Record<AssistantFailure, string> = {
  disabled: "El asistente está desactivado. Actívalo en Ajustes → Conexión de IA.",
  noKey: "Falta la clave del proveedor. Pégala en Ajustes → Conexión de IA.",
  invalidKey: "El proveedor dice que la clave no es válida o no tiene permiso. Revísala en Ajustes.",
  rate: "El proveedor ha llegado a su límite de peticiones. Prueba en un minuto.",
  network: "No hay conexión a internet o el proveedor no responde.",
  blocked: "La petición no ha podido salir (bloqueo de red o del proveedor). Prueba con otro proveedor.",
  badResponse: "La respuesta no se ha entendido. Puedes volver a intentarlo.",
  timeout: "El proveedor ha tardado demasiado. Prueba otra vez.",
  limitReached: "Has llegado al límite diario de mensajes que marcaste en Ajustes.",
  model: "El proveedor no reconoce ese modelo. Elige otro en Ajustes → Conexión de IA → «Ver modelos».",
};

const SCREENS: Record<Screen, { route: string; label: string }> = {
  now: { route: "/now", label: "Ahora" },
  today: { route: "/today", label: "Hoy" },
  capture: { route: "/capture", label: "Captura" },
  routines: { route: "/routines", label: "Rutinas" },
  settings: { route: "/settings", label: "Ajustes" },
  checkin: { route: "/checkin", label: "Registro de hoy" },
  focus: { route: "/focus", label: "Temporizador" },
  review: { route: "/review", label: "Revisión del día" },
};

const FEATURE_LABEL: Record<keyof FeatureVisibility, string> = {
  capture: "captura rápida",
  assistant: "asistente",
  checkin: "registro de cómo estás",
  review: "revisión del día",
  focus: "temporizador de foco",
  history: "historial",
  library: "biblioteca de plantillas",
  lowDemand: "modo de baja demanda",
};

/* ------------------------- Atajos según el perfil ------------------------- */

export function quickPrompts(preset: Preset, options: { hasRun: boolean; lowDemand: boolean }): string[] {
  const profile = profileOf(preset);
  const contextual = options.hasRun ? ["Me he atascado en este paso de la rutina"] : [];
  const common = ["¿Qué hago ahora?", "Me he bloqueado"];
  const byProfile: Record<typeof profile, string[]> = {
    autism: [
      "Ha cambiado el plan",
      "¿Qué viene después?",
      "Estoy saturado/a (ruido, luz, gente)",
      "Prepárame para un cambio",
      "Organiza lo que queda de hoy",
      "Divide una tarea en pasos",
      "Crea una rutina conmigo",
    ],
    adhd: [
      "No consigo empezar",
      "Se me ha ido el tiempo",
      "Ayúdame a priorizar",
      "Divide una tarea en pasos",
      "Hazlo más llevadero",
      "Apunta algo para luego",
      "Crea una rutina conmigo",
    ],
    both: [
      "Ha cambiado el plan",
      "No consigo empezar",
      "¿Qué viene después?",
      "Estoy saturado/a",
      "Organiza lo que queda de hoy",
      "Divide una tarea en pasos",
      "Crea una rutina conmigo",
    ],
  };
  const list = [...contextual, ...common, ...byProfile[profile]];
  return options.lowDemand ? list.slice(0, 4) : list;
}

/* ------------------------------- Contexto ------------------------------- */

const WEEKDAY = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];

function short(text: string | undefined, max = 80): string {
  const value = (text ?? "").replace(/\s+/g, " ").trim();
  return value.length > max ? `${value.slice(0, max - 1)}…` : value;
}

function blockName(data: PlannerData, block: Block): string {
  if (block.label) return block.label;
  const task = block.taskId ? data.tasks.find((item) => item.id === block.taskId) : undefined;
  if (task) return task.title;
  return block.type === "rest" ? "Descanso" : block.type === "buffer" ? "Tiempo libre" : "Bloque";
}

/** Lo que el asistente necesita saber (y nada más). Se puede ver antes de enviarlo. */
export function buildContext(data: PlannerData, now: Date, screen: string): Record<string, unknown> {
  const today = todayKey(now);
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const blocks = data.blocks
    .filter((block) => block.date === today)
    .sort((a, b) => hhmmToMinutes(a.startTime) - hhmmToMinutes(b.startTime))
    .slice(0, 30);
  const current = blocks.find(
    (block) => !block.done && hhmmToMinutes(block.startTime) <= nowMin && hhmmToMinutes(block.endTime) > nowMin,
  );
  const checkin = [...data.checkins].reverse().find((item) => item.date === today);
  const openTasks = data.tasks.filter((task) => task.status !== "done").slice(-25);
  const run = data.runs.find((item) => item.date === today && !item.finishedAt);
  const runRoutine = run ? data.routines.find((item) => item.id === run.routineId) : undefined;
  const runSteps = run && runRoutine ? activeSteps(runRoutine, run.minimal) : [];
  return {
    ahora: `${WEEKDAY[now.getDay()]} ${today} ${minutesToHHMM(nowMin)}`,
    pantalla: screen,
    perfil: profileOf(data.settings.preset),
    nombre: data.settings.profileName || undefined,
    modoBajaDemanda: data.settings.lowDemand,
    registroDeHoy: checkin ? { energia: checkin.energy, cargaSensorial: checkin.sensory, animo: checkin.mood } : null,
    bloqueActual: current ? current.id : null,
    hoy: blocks.map((block) => ({
      id: block.id,
      inicio: block.startTime,
      fin: block.endTime,
      tipo: block.type,
      nombre: short(blockName(data, block), 60),
      hecho: block.done,
      tareaId: block.taskId,
      rutinaId: block.routineId,
    })),
    tareasAbiertas: openTasks.map((task) => ({
      id: task.id,
      titulo: short(task.title, 70),
      estado: task.status,
      minutos: task.estimateMin,
      pasos: task.steps.length,
      pasosHechos: task.steps.filter((step) => step.done).length,
      prioridad: task.priority || undefined,
    })),
    notasSinProcesar: data.captures.filter((capture) => !capture.processed).slice(-5).map((capture) => short(capture.text, 60)),
    rutinas: data.routines.map((routine) => ({
      id: routine.id,
      nombre: routine.name,
      horario: scheduleText(routine) ?? undefined,
      pasos: [...routine.steps]
        .sort((a, b) => a.order - b.order)
        .map((step) => `${short(step.text, 50)} (${step.durationMin} min${step.optional ? ", opcional" : ""})`),
      ayudas: (() => {
        const support = supportFor(routine, data.settings.preset);
        return { avisoPrevio: support.preWarnMin, tiempo: support.stepTimer, versionMinima: support.offerMinimal };
      })(),
    })),
    rutinaEnCurso:
      run && runRoutine
        ? { rutinaId: runRoutine.id, nombre: runRoutine.name, paso: runSteps[run.stepIndex]?.text, pasoNumero: run.stepIndex + 1, totalPasos: runSteps.length }
        : null,
  };
}

/* ----------------------------- Instrucciones ----------------------------- */

const ACTIONS_DOC = `Acciones posibles (solo propuestas; la persona confirma cada una):
- {"type":"add_task","title":"…","doneWhen":"…","estimateMin":15,"steps":[{"text":"…","estimateMin":2}],"schedule":true,"startTime":"HH:MM","why":"…"}  (schedule=true la pone en Hoy)
- {"type":"add_steps","taskId":"<id>","steps":[{"text":"…","estimateMin":2}],"replace":false,"why":"…"}
- {"type":"schedule_task","taskId":"<id>","startTime":"HH:MM","why":"…"}
- {"type":"move_block","blockId":"<id>","startTime":"HH:MM","why":"…"}  (mantiene la duración)
- {"type":"remove_block","blockId":"<id>","why":"…"}  (lo quita de Hoy; la tarea no se borra)
- {"type":"complete_block","blockId":"<id>","why":"…"}
- {"type":"add_break","startTime":"HH:MM","durationMin":10,"label":"…","why":"…"}
- {"type":"add_routine","name":"…","icon":"sol|luna|escritorio|descanso|energia|corazon|lista|estrella","steps":[{"text":"…","durationMin":5,"optional":false,"note":"…"}],"schedule":{"days":[1,2,3,4,5],"time":"HH:MM","autoAdd":false},"why":"…"}  (days: 0=domingo … 6=sábado; schedule es opcional)
- {"type":"update_routine_support","routineId":"<id>","support":{"preWarnMin":10,"stepTimer":"countdown|elapsed|calm|none","tinyStart":true,"showSequence":true,"stepCues":true,"timeCheck":true,"bufferMin":2,"planB":"…","reward":"…","offerMinimal":true},"why":"…"}
- {"type":"start_routine","routineId":"<id>","minimal":false,"why":"…"}  (abre el modo paso a paso)
- {"type":"add_capture","text":"…","why":"…"}  (apuntar algo para más tarde)
- {"type":"low_demand","on":true,"why":"…"}
- {"type":"set_visibility","feature":"capture|assistant|checkin|review|focus|history|library|lowDemand","show":false,"why":"…"}
- {"type":"open","screen":"now|today|capture|routines|settings|checkin|focus|review","why":"…"}`;

const PROFILE_STYLE: Record<"autism" | "adhd" | "both", string> = {
  autism: `Estilo para esta persona (autismo):
- Lenguaje literal y concreto. Sin metáforas, ironía, exageraciones ni frases hechas.
- Antes de proponer un cambio, di exactamente qué cambia, a qué hora y por qué.
- No propongas cambios que no ha pedido. Respeta sus rutinas y su orden.
- Si hay varias opciones, máximo 3, numeradas, con la recomendada primero.
- Ten en cuenta la carga sensorial y la energía. Ofrece versiones mínimas sin presión.
- Cuando algo cambie de forma inesperada, ayuda a reorganizar con calma y di qué se mantiene igual.`,
  adhd: `Estilo para esta persona (TDAH):
- Muy breve: 2-4 frases. Nada de párrafos largos.
- Da UNA próxima acción concreta y pequeña (que se pueda empezar en menos de 2 minutos).
- Tono cálido y con energía, sin culpa ni sermones. Celebra lo hecho.
- Ten presente la hora real: di cuánto tiempo hay y propone tiempos con margen.
- Si algo es aburrido, propone hacerlo más llevadero (temporizador corto, recompensa, música).
- Si se ha bloqueado, reduce el paso hasta que sea ridículamente fácil.`,
  both: `Estilo para esta persona (autismo y TDAH):
- Breve y literal: 2-5 frases, sin metáforas ni ironía.
- Una próxima acción concreta y pequeña, y di qué viene después.
- Antes de proponer un cambio, di qué cambia, a qué hora y por qué. No cambies nada no pedido.
- Máximo 3 opciones, numeradas. Ten en cuenta energía, carga sensorial y la hora real.
- Tono cálido, sin culpa.`,
};

export function systemPrompt(data: PlannerData, context: Record<string, unknown>): string {
  const profile = profileOf(data.settings.preset);
  const aboutMe = data.settings.ai.aboutMe.trim();
  return [
    "Eres el asistente de Nowly, un planificador para personas neurodivergentes. Ayudas a planificar el día, empezar tareas, hacer rutinas y llevar los cambios con calma.",
    "Hablas en español de España y tuteas. Nunca juzgas. No das diagnósticos ni consejos médicos ni sobre medicación.",
    "Si la persona habla de hacerse daño o de una emergencia, dile con calma que llame al 112, o al 024 (atención a la conducta suicida, gratis y 24 h), y no propongas acciones.",
    PROFILE_STYLE[profile],
    aboutMe ? `Lo que la persona quiere que sepas de ella:\n${aboutMe.slice(0, 1200)}` : "",
    ACTIONS_DOC,
    `Reglas de las acciones:
- Usa SOLO ids que aparezcan en el contexto. No inventes ids.
- Horas en formato HH:MM de 24 h, a partir de la hora actual si es para hoy.
- Propón acciones solo cuando ayuden de verdad; como máximo 5. Si basta con hablar, "actions" va vacío.
- Cada acción lleva "why": una frase corta y literal que explica el motivo.
- En "reply" explica lo que propones; la app enseñará cada acción con un botón para aceptarla.`,
    `Responde SIEMPRE con un único objeto JSON, sin texto fuera de él:
{"reply":"texto para la persona","actions":[…],"quickReplies":["respuesta corta 1","respuesta corta 2"]}
"quickReplies": 0-3 respuestas cortas (máx. 6 palabras) que la persona podría tocar para seguir.`,
    `Contexto actual de la app (JSON):\n${JSON.stringify(context)}`,
  ]
    .filter(Boolean)
    .join("\n\n");
}

/* ------------------------------ Validación ------------------------------ */

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

function str(value: unknown, max = 200): string | undefined {
  if (typeof value !== "string") return undefined;
  const clean = value.replace(/\s+/g, " ").trim();
  return clean ? clean.slice(0, max) : undefined;
}

function num(value: unknown, min: number, max: number, fallback: number): number {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : fallback;
}

function time(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const padded = value.trim().replace(/^(\d):/, "0$1:");
  return HHMM.test(padded) ? padded : undefined;
}

function steps(value: unknown, max = 15): StepInput[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => {
      const record = (item ?? {}) as Record<string, unknown>;
      const text = str(typeof item === "string" ? item : record.text, 140);
      return text ? { text, estimateMin: num(record.estimateMin ?? record.durationMin, 1, 120, 5) } : null;
    })
    .filter((item): item is StepInput => item !== null)
    .slice(0, max);
}

const SUPPORT_KEYS: Array<keyof RoutineSupport> = [
  "preWarnMin", "startNudge", "tinyStart", "showSequence", "stepCues", "showNext", "stepTimer",
  "timeCheck", "bufferMin", "planB", "offerMinimal", "reward", "celebrate", "variety",
];

function supportPatch(value: unknown): Partial<RoutineSupport> {
  const raw = (value ?? {}) as Record<string, unknown>;
  const out: Partial<RoutineSupport> = {};
  for (const key of SUPPORT_KEYS) {
    if (!(key in raw)) continue;
    const v = raw[key];
    if (key === "preWarnMin") out.preWarnMin = num(v, 0, 60, 10);
    else if (key === "bufferMin") out.bufferMin = num(v, 0, 15, 0);
    else if (key === "stepTimer") {
      if (v === "countdown" || v === "elapsed" || v === "calm" || v === "none") out.stepTimer = v;
    } else if (key === "planB" || key === "reward") out[key] = str(v, 300) ?? "";
    else if (typeof v === "boolean") (out as Record<string, unknown>)[key] = v;
  }
  return out;
}

const ICONS = ["sol", "luna", "escritorio", "descanso", "energia", "corazon", "lista", "estrella"];
const FEATURES: Array<keyof FeatureVisibility> = ["capture", "assistant", "checkin", "review", "focus", "history", "library", "lowDemand"];

/** Comprueba cada acción contra los datos reales. Las que no encajan se descartan. */
export function validateActions(raw: unknown, data: PlannerData): AssistantAction[] {
  if (!Array.isArray(raw)) return [];
  const today = todayKey();
  const hasBlock = (id: unknown) => typeof id === "string" && data.blocks.some((block) => block.id === id && block.date === today);
  const hasTask = (id: unknown) => typeof id === "string" && data.tasks.some((task) => task.id === id);
  const hasRoutine = (id: unknown) => typeof id === "string" && data.routines.some((routine) => routine.id === id);
  const out: AssistantAction[] = [];
  for (const item of raw.slice(0, 8)) {
    const a = (item ?? {}) as Record<string, unknown>;
    const why = str(a.why, 200);
    switch (a.type) {
      case "add_task": {
        const title = str(a.title, 120);
        if (!title) break;
        out.push({
          type: "add_task",
          title,
          doneWhen: str(a.doneWhen, 160),
          estimateMin: num(a.estimateMin, 5, 480, 20),
          steps: steps(a.steps),
          schedule: a.schedule === true || Boolean(time(a.startTime)),
          startTime: time(a.startTime),
          why,
        });
        break;
      }
      case "add_steps": {
        const list = steps(a.steps);
        if (hasTask(a.taskId) && list.length) out.push({ type: "add_steps", taskId: a.taskId as string, steps: list, replace: a.replace === true, why });
        break;
      }
      case "schedule_task":
        if (hasTask(a.taskId)) out.push({ type: "schedule_task", taskId: a.taskId as string, startTime: time(a.startTime), why });
        break;
      case "move_block": {
        const start = time(a.startTime);
        if (hasBlock(a.blockId) && start) out.push({ type: "move_block", blockId: a.blockId as string, startTime: start, why });
        break;
      }
      case "remove_block":
      case "complete_block":
        if (hasBlock(a.blockId)) out.push({ type: a.type, blockId: a.blockId as string, why });
        break;
      case "add_break":
        out.push({ type: "add_break", startTime: time(a.startTime), durationMin: num(a.durationMin, 2, 120, 10), label: str(a.label, 60), why });
        break;
      case "add_routine": {
        const name = str(a.name, 60);
        const list = Array.isArray(a.steps)
          ? (a.steps as unknown[])
              .map((step): RoutineStepInput | null => {
                const s = (step ?? {}) as Record<string, unknown>;
                const text = str(typeof step === "string" ? step : s.text, 120);
                return text
                  ? { text, durationMin: num(s.durationMin ?? s.estimateMin, 1, 120, 5), optional: s.optional === true ? true : undefined, note: str(s.note, 160) }
                  : null;
              })
              .filter((step): step is RoutineStepInput => step !== null)
              .slice(0, 20)
          : [];
        if (!name || !list.length) break;
        const sched = (a.schedule ?? null) as Record<string, unknown> | null;
        const days = Array.isArray(sched?.days) ? [...new Set((sched!.days as unknown[]).map((d) => Number(d)).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))] : [];
        const schedTime = time(sched?.time);
        out.push({
          type: "add_routine",
          name,
          icon: typeof a.icon === "string" && ICONS.includes(a.icon) ? a.icon : "sol",
          steps: list,
          schedule: days.length && schedTime ? { days, time: schedTime, autoAdd: sched?.autoAdd === true } : undefined,
          why,
        });
        break;
      }
      case "update_routine_support": {
        const support = supportPatch(a.support);
        if (hasRoutine(a.routineId) && Object.keys(support).length) out.push({ type: "update_routine_support", routineId: a.routineId as string, support, why });
        break;
      }
      case "start_routine":
        if (hasRoutine(a.routineId)) out.push({ type: "start_routine", routineId: a.routineId as string, minimal: a.minimal === true, why });
        break;
      case "add_capture": {
        const text = str(a.text, 400);
        if (text) out.push({ type: "add_capture", text, why });
        break;
      }
      case "low_demand":
        if (typeof a.on === "boolean") out.push({ type: "low_demand", on: a.on, why });
        break;
      case "set_visibility":
        if (typeof a.feature === "string" && FEATURES.includes(a.feature as keyof FeatureVisibility) && typeof a.show === "boolean" && a.feature !== "assistant") {
          out.push({ type: "set_visibility", feature: a.feature as keyof FeatureVisibility, show: a.show, why });
        }
        break;
      case "open":
        if (typeof a.screen === "string" && a.screen in SCREENS) out.push({ type: "open", screen: a.screen as Screen, why });
        break;
      default:
        break;
    }
  }
  return out.slice(0, 5);
}

export function parseReply(text: string, data: PlannerData): AssistantReply {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  let parsed: Record<string, unknown> | null = null;
  if (start >= 0 && end > start) {
    try {
      parsed = JSON.parse(text.slice(start, end + 1)) as Record<string, unknown>;
    } catch {
      parsed = null;
    }
  }
  if (!parsed) {
    // Si el modelo responde con texto normal, se muestra tal cual y sin acciones.
    const plain = text.trim();
    if (!plain) throw new Error("badResponse");
    return { reply: plain.slice(0, 2000), actions: [], quickReplies: [] };
  }
  const reply = typeof parsed.reply === "string" ? parsed.reply.trim().slice(0, 2000) : "";
  const actions = validateActions(parsed.actions, data);
  const quickReplies = Array.isArray(parsed.quickReplies)
    ? (parsed.quickReplies as unknown[]).map((item) => str(item, 50)).filter((item): item is string => Boolean(item)).slice(0, 3)
    : [];
  if (!reply && !actions.length) throw new Error("badResponse");
  return { reply: reply || "Te propongo esto:", actions, quickReplies };
}

/* ------------------------- Descripción de acciones ------------------------- */

export function describeAction(action: AssistantAction, data: PlannerData): { title: string; detail?: string } {
  const block = "blockId" in action ? data.blocks.find((item) => item.id === action.blockId) : undefined;
  const task = "taskId" in action ? data.tasks.find((item) => item.id === action.taskId) : undefined;
  const routine = "routineId" in action ? data.routines.find((item) => item.id === action.routineId) : undefined;
  switch (action.type) {
    case "add_task":
      return {
        title: `${action.schedule ? "Añadir a Hoy" : "Añadir a la bandeja"}: «${action.title}»${action.startTime ? ` a las ${action.startTime}` : ""}`,
        detail: [`${action.estimateMin ?? 20} min`, action.steps?.length ? `${action.steps.length} pasos: ${action.steps.map((s) => s.text).join(" · ")}` : ""].filter(Boolean).join(" · "),
      };
    case "add_steps":
      return {
        title: `${action.replace ? "Cambiar los pasos de" : "Añadir pasos a"} «${task?.title ?? "tarea"}»`,
        detail: action.steps.map((s, i) => `${i + 1}. ${s.text} (${s.estimateMin} min)`).join("\n"),
      };
    case "schedule_task":
      return { title: `Poner «${task?.title ?? "tarea"}» en Hoy${action.startTime ? ` a las ${action.startTime}` : ""}` };
    case "move_block":
      return { title: `Mover «${block ? blockName(data, block) : "bloque"}» de las ${block?.startTime ?? "?"} a las ${action.startTime}` };
    case "remove_block":
      return { title: `Quitar de Hoy «${block ? blockName(data, block) : "bloque"}» (${block?.startTime ?? ""})`, detail: "La tarea no se borra: vuelve a estar disponible." };
    case "complete_block":
      return { title: `Marcar como hecho «${block ? blockName(data, block) : "bloque"}»` };
    case "add_break":
      return { title: `Añadir ${action.label ? `«${action.label}»` : "un descanso"} de ${action.durationMin} min${action.startTime ? ` a las ${action.startTime}` : ""}` };
    case "add_routine":
      return {
        title: `Crear la rutina «${action.name}»`,
        detail: [
          action.steps.map((s, i) => `${i + 1}. ${s.text} (${s.durationMin} min${s.optional ? ", opcional" : ""})`).join("\n"),
          action.schedule ? scheduleText({ id: "x", name: action.name, icon: "", color: "", steps: [], schedule: { enabled: true, autoAdd: Boolean(action.schedule.autoAdd), days: action.schedule.days, time: action.schedule.time } }) ?? "" : "",
        ].filter(Boolean).join("\n"),
      };
    case "update_routine_support":
      return { title: `Ajustar las ayudas de «${routine?.name ?? "rutina"}»`, detail: supportSummary(action.support) };
    case "start_routine":
      return { title: `Empezar «${routine?.name ?? "rutina"}» paso a paso${action.minimal ? " (versión mínima)" : ""}` };
    case "add_capture":
      return { title: `Apuntar para luego: «${action.text}»` };
    case "low_demand":
      return { title: action.on ? "Activar el modo de baja demanda" : "Salir del modo de baja demanda" };
    case "set_visibility":
      return { title: `${action.show ? "Mostrar" : "Ocultar"} ${FEATURE_LABEL[action.feature]}` };
    case "open":
      return { title: `Abrir ${SCREENS[action.screen].label}` };
  }
}

function supportSummary(support: Partial<RoutineSupport>): string {
  const parts: string[] = [];
  if (support.preWarnMin !== undefined) parts.push(support.preWarnMin ? `aviso ${support.preWarnMin} min antes` : "sin aviso previo");
  if (support.stepTimer) parts.push({ countdown: "cuenta atrás", elapsed: "tiempo que llevas", calm: "tiempo tranquilo", none: "sin tiempo" }[support.stepTimer]);
  if (support.tinyStart !== undefined) parts.push(support.tinyStart ? "arranque mínimo" : "sin arranque mínimo");
  if (support.showSequence !== undefined) parts.push(support.showSequence ? "ver la secuencia antes" : "sin ver la secuencia");
  if (support.stepCues !== undefined) parts.push(support.stepCues ? "avisos entre pasos" : "sin avisos entre pasos");
  if (support.timeCheck !== undefined) parts.push(support.timeCheck ? "avisar si voy con retraso" : "sin aviso de retraso");
  if (support.bufferMin !== undefined) parts.push(`margen ${support.bufferMin} min`);
  if (support.offerMinimal !== undefined) parts.push(support.offerMinimal ? "ofrecer versión mínima" : "sin versión mínima");
  if (support.planB) parts.push(`plan B: ${support.planB}`);
  if (support.reward) parts.push(`recompensa: ${support.reward}`);
  return parts.join(" · ");
}

/** Pantalla a la que lleva una acción (si lleva a alguna). */
export function routeForAction(action: AssistantAction): string | null {
  if (action.type === "open") return SCREENS[action.screen].route;
  return null;
}

/* ------------------- Aplicar acciones (solo datos, sin red) ------------------- */

function firstFreeSlot(data: PlannerData, now: Date): number {
  const today = todayKey(now);
  const nowMin = Math.ceil((now.getHours() * 60 + now.getMinutes()) / 5) * 5;
  const ends = data.blocks
    .filter((block) => block.date === today && !block.done)
    .map((block) => hhmmToMinutes(block.endTime))
    .filter((end) => end > nowMin);
  const start = ends.length ? Math.max(...ends) : nowMin;
  return Math.min(start, 23 * 60);
}

/**
 * Aplica las acciones que solo cambian datos. Devuelve los datos nuevos y una
 * frase por acción para el registro de cambios. Las que necesitan la app
 * (empezar rutina, abrir pantalla, completar con recompensa…) las hace el proveedor.
 */
export function applyDataAction(data: PlannerData, action: AssistantAction, now = new Date()): { data: PlannerData; log?: string } {
  const today = todayKey(now);
  const nowIso = now.toISOString();
  switch (action.type) {
    case "add_task": {
      const id = newId();
      const estimate = Math.max(5, action.estimateMin ?? 20);
      const task: Task = {
        id,
        title: action.title,
        doneWhen: action.doneWhen ?? `«${action.title}» está hecho.`,
        estimateMin: estimate,
        estimateSource: "suggested",
        bufferAdded: false,
        status: action.schedule ? "today" : "inbox",
        priority: false,
        essential: false,
        steps: (action.steps ?? []).map((step, index) => ({ id: newId(), text: step.text, estimateMin: step.estimateMin, done: false, order: index })),
        createdAt: nowIso,
      };
      let blocks = data.blocks;
      if (action.schedule) {
        const start = action.startTime ? hhmmToMinutes(action.startTime) : firstFreeSlot(data, now);
        blocks = [
          ...blocks,
          { id: newId(), date: today, startTime: minutesToHHMM(start), endTime: minutesToHHMM(Math.min(start + estimate, 24 * 60 - 1)), type: "task", taskId: id, essential: false, done: false },
        ];
      }
      return { data: { ...data, tasks: [...data.tasks, task], blocks }, log: `Tarea «${action.title}» añadida${action.schedule ? " a Hoy" : " a la bandeja"}.` };
    }
    case "add_steps": {
      return {
        data: {
          ...data,
          tasks: data.tasks.map((task) => {
            if (task.id !== action.taskId) return task;
            const base = action.replace ? [] : task.steps;
            const added = action.steps.map((step, index) => ({ id: newId(), text: step.text, estimateMin: step.estimateMin, done: false, order: base.length + index }));
            return { ...task, steps: [...base, ...added] };
          }),
        },
        log: `Pasos ${action.replace ? "cambiados" : "añadidos"} en una tarea.`,
      };
    }
    case "schedule_task": {
      const task = data.tasks.find((item) => item.id === action.taskId);
      if (!task) return { data };
      const start = action.startTime ? hhmmToMinutes(action.startTime) : firstFreeSlot(data, now);
      return {
        data: {
          ...data,
          tasks: data.tasks.map((item) => (item.id === task.id ? { ...item, status: "today" } : item)),
          blocks: [
            ...data.blocks,
            { id: newId(), date: today, startTime: minutesToHHMM(start), endTime: minutesToHHMM(Math.min(start + task.estimateMin, 24 * 60 - 1)), type: "task", taskId: task.id, essential: task.essential, done: false },
          ],
        },
        log: `«${task.title}» puesta en Hoy a las ${minutesToHHMM(start)}.`,
      };
    }
    case "move_block": {
      const block = data.blocks.find((item) => item.id === action.blockId);
      if (!block) return { data };
      const duration = Math.max(5, hhmmToMinutes(block.endTime) - hhmmToMinutes(block.startTime));
      const start = hhmmToMinutes(action.startTime);
      return {
        data: {
          ...data,
          blocks: data.blocks.map((item) =>
            item.id === block.id ? { ...item, startTime: action.startTime, endTime: minutesToHHMM(Math.min(start + duration, 24 * 60 - 1)) } : item,
          ),
        },
        log: `«${blockName(data, block)}» movido de las ${block.startTime} a las ${action.startTime}.`,
      };
    }
    case "remove_block": {
      const block = data.blocks.find((item) => item.id === action.blockId);
      if (!block) return { data };
      return {
        data: {
          ...data,
          blocks: data.blocks.filter((item) => item.id !== block.id),
          tasks: block.taskId ? data.tasks.map((task) => (task.id === block.taskId && task.status === "today" ? { ...task, status: "later" } : task)) : data.tasks,
        },
        log: `«${blockName(data, block)}» quitado de Hoy.`,
      };
    }
    case "add_break": {
      const start = action.startTime ? hhmmToMinutes(action.startTime) : firstFreeSlot(data, now);
      return {
        data: {
          ...data,
          blocks: [
            ...data.blocks,
            { id: newId(), date: today, startTime: minutesToHHMM(start), endTime: minutesToHHMM(Math.min(start + action.durationMin, 24 * 60 - 1)), type: "rest", label: action.label ?? "Descanso", essential: false, done: false },
          ],
        },
        log: `Descanso de ${action.durationMin} min añadido a las ${minutesToHHMM(start)}.`,
      };
    }
    case "add_routine": {
      const routine: Routine = {
        id: newId(),
        name: action.name,
        icon: action.icon ?? "sol",
        color: "sage",
        steps: action.steps.map((step, index) => ({
          id: newId(),
          text: step.text,
          durationMin: step.durationMin,
          order: index,
          ...(step.optional ? { optional: true } : {}),
          ...(step.note ? { note: step.note } : {}),
        })),
        ...(action.schedule ? { schedule: { enabled: true, days: action.schedule.days, time: action.schedule.time, autoAdd: Boolean(action.schedule.autoAdd) } } : {}),
      };
      return { data: { ...data, routines: [...data.routines, routine] }, log: `Rutina «${action.name}» creada.` };
    }
    case "update_routine_support": {
      return {
        data: {
          ...data,
          routines: data.routines.map((routine) =>
            routine.id === action.routineId ? { ...routine, support: { ...supportFor(routine, data.settings.preset), ...action.support } } : routine,
          ),
        },
        log: "Ayudas de una rutina ajustadas.",
      };
    }
    case "add_capture":
      return {
        data: { ...data, captures: [...data.captures, { id: newId(), text: action.text, createdAt: nowIso, processed: false }] },
        log: "Nota apuntada en la bandeja.",
      };
    case "set_visibility":
      return {
        data: { ...data, settings: { ...data.settings, show: { ...data.settings.show, [action.feature]: action.show } } },
        log: `${action.show ? "Se muestra" : "Se oculta"}: ${FEATURE_LABEL[action.feature]}.`,
      };
    default:
      return { data };
  }
}

/** ¿Hay una rutina en curso hoy? (para los atajos). */
export function hasActiveRun(data: PlannerData): boolean {
  return data.routines.some((routine) => Boolean(activeRunToday(data.runs, routine.id)));
}

/* ------------------------------ Llamada a la IA ------------------------------ */

const TIMEOUT_MS = 45000;

type Turn = { role: "user" | "assistant"; text: string };

function requestFor(config: AiConfig, system: string, turns: Turn[]): { url: string; init: RequestInit } {
  const model = config.model.trim() || PROVIDER_DEFAULTS[config.provider].model;
  if (config.provider === "anthropic") {
    return {
      url: "https://api.anthropic.com/v1/messages",
      init: {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": config.key,
          "anthropic-version": "2023-06-01",
          "anthropic-dangerous-direct-browser-access": "true",
        },
        body: JSON.stringify({
          model,
          max_tokens: 2000,
          system,
          messages: turns.map((turn) => ({ role: turn.role, content: turn.text })),
        }),
      },
    };
  }
  if (config.provider === "google") {
    return {
      url: `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      init: {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": config.key },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] },
          contents: turns.map((turn) => ({ role: turn.role === "assistant" ? "model" : "user", parts: [{ text: turn.text }] })),
          generationConfig: { responseMimeType: "application/json" },
        }),
      },
    };
  }
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (config.key) headers.Authorization = `Bearer ${config.key}`;
  if (config.provider === "openrouter") {
    headers["HTTP-Referer"] = "https://github.com/andreaaa-coder/nowly";
    headers["X-Title"] = "Nowly";
  }
  return {
    url: `${openAiBaseUrl(config)}/chat/completions`,
    init: {
      method: "POST",
      headers,
      body: JSON.stringify({
        model,
        messages: [{ role: "system", content: system }, ...turns.map((turn) => ({ role: turn.role, content: turn.text }))],
        ...(config.provider === "openai" || config.provider === "groq" ? { response_format: { type: "json_object" } } : {}),
        // Los modelos gpt-oss de Groq razonan antes de responder: con «low» van rápidos y gastan menos cuota.
        ...(config.provider === "groq" && /gpt-oss/.test(model) ? { reasoning_effort: "low" } : {}),
      }),
    },
  };
}

function extractText(provider: AiConfig["provider"], payload: unknown): string {
  const root = (payload ?? {}) as Record<string, unknown>;
  if (provider === "anthropic") {
    const content = root.content as Array<{ type?: string; text?: string }> | undefined;
    return (content ?? []).filter((item) => item.type === "text").map((item) => item.text ?? "").join("");
  }
  if (provider === "google") {
    const candidates = root.candidates as Array<{ content?: { parts?: Array<{ text?: string; thought?: boolean }> } }> | undefined;
    return (candidates?.[0]?.content?.parts ?? []).filter((part) => !part.thought).map((part) => part.text ?? "").join("");
  }
  const choices = root.choices as Array<{ message?: { content?: string } }> | undefined;
  return choices?.[0]?.message?.content ?? "";
}

async function send(config: AiConfig, system: string, turns: Turn[]): Promise<string> {
  const { url, init } = requestFor(config, system, turns);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  let response: Response;
  try {
    response = await fetch(url, { ...init, signal: controller.signal });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw new Error("timeout");
    throw new Error(typeof navigator !== "undefined" && navigator.onLine === false ? "network" : "blocked");
  } finally {
    clearTimeout(timer);
  }
  if (response.status === 401 || response.status === 403) throw new Error("invalidKey");
  if (response.status === 429) throw new Error("rate");
  if (response.status === 404) throw new Error("model");
  if (!response.ok) {
    const body = await response.text().catch(() => "");
    if (/model/i.test(body) && /(not found|does not exist|decommissioned|invalid|unknown|not supported|access)/i.test(body)) throw new Error("model");
    if (response.status === 400 && /api.?key/i.test(body)) throw new Error("invalidKey");
    // Groq devuelve 400 «json_validate_failed» si el modelo se sale del JSON: se reintenta.
    if (/json_validate_failed/i.test(body)) throw new Error("badResponse");
    throw new Error(response.status >= 500 ? "network" : "badResponse");
  }
  const text = extractText(config.provider, await response.json().catch(() => null));
  if (!text.trim()) throw new Error("badResponse");
  return text;
}

/** Envía la conversación. Devuelve la respuesta validada o lanza un AssistantFailure. */
export async function askAssistant(input: {
  config: AiConfig;
  data: PlannerData;
  history: ChatMessage[];
  context: Record<string, unknown>;
}): Promise<AssistantReply> {
  const { config, data } = input;
  if (!config.enabled || !config.features.assistant) throw new Error("disabled");
  if (!config.key.trim() && config.provider !== "custom") throw new Error("noKey");
  const turns: Turn[] = input.history
    .filter((message) => !message.error && message.text.trim())
    .slice(-12)
    .map((message) => ({
      role: message.role,
      text:
        message.role === "assistant" && message.actions?.length
          ? `${message.text}\n[Acciones propuestas: ${message.actions
              .map((action, index) => `${describeAction(action, data).title} → ${message.actionStates?.[index] === "done" ? "aceptada" : message.actionStates?.[index] === "dismissed" ? "rechazada" : "pendiente"}`)
              .join("; ")}]`
          : message.text,
    }));
  // La conversación tiene que empezar por la persona (lo exigen algunos proveedores).
  while (turns.length && turns[0].role !== "user") turns.shift();
  if (!turns.length) throw new Error("badResponse");
  const system = systemPrompt(data, input.context);
  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const text = await send(config, system, turns);
      return parseReply(text, data);
    } catch (error) {
      lastError = error;
      const code = error instanceof Error ? error.message : "network";
      if (!["rate", "network", "badResponse"].includes(code)) break;
      await new Promise((resolve) => setTimeout(resolve, 1200));
    }
  }
  throw lastError instanceof Error ? lastError : new Error("network");
}

export function failureOf(error: unknown): AssistantFailure {
  const code = error instanceof Error ? error.message : "";
  return (code in FAILURE_TEXT ? code : "network") as AssistantFailure;
}

/* ------------------------------ Lista de modelos ------------------------------ */

/** Pide al proveedor sus modelos actuales, para no depender de nombres que caducan. */
export async function listModels(config: Pick<AiConfig, "provider" | "key" | "baseUrl">): Promise<string[]> {
  let url: string;
  const headers: Record<string, string> = {};
  if (config.provider === "anthropic") {
    url = "https://api.anthropic.com/v1/models?limit=100";
    headers["x-api-key"] = config.key;
    headers["anthropic-version"] = "2023-06-01";
    headers["anthropic-dangerous-direct-browser-access"] = "true";
  } else if (config.provider === "google") {
    url = "https://generativelanguage.googleapis.com/v1beta/models?pageSize=200";
    headers["x-goog-api-key"] = config.key;
  } else {
    url = `${openAiBaseUrl(config)}/models`;
    if (config.key) headers.Authorization = `Bearer ${config.key}`;
  }
  const response = await fetch(url, { headers });
  if (response.status === 401 || response.status === 403) throw new Error("invalidKey");
  if (!response.ok) throw new Error("network");
  const payload = (await response.json()) as Record<string, unknown>;
  let ids: string[];
  if (config.provider === "google") {
    const models = (payload.models ?? []) as Array<{ name?: string; supportedGenerationMethods?: string[] }>;
    ids = models
      .filter((model) => model.supportedGenerationMethods?.includes("generateContent"))
      .map((model) => (model.name ?? "").replace(/^models\//, ""))
      .filter((id) => /gemini/i.test(id) && !/(embedding|image|tts|audio|live|vision)/i.test(id));
  } else {
    ids = ((payload.data ?? []) as Array<{ id?: string }>).map((model) => model.id ?? "").filter(Boolean);
    if (config.provider === "groq") ids = ids.filter((id) => !/(whisper|tts|orpheus|guard|safeguard|playai|distil)/i.test(id));
    if (config.provider === "openai") ids = ids.filter((id) => /^(gpt|o\d|chatgpt)/i.test(id) && !/(audio|realtime|image|tts|transcribe|search|embedding)/i.test(id));
  }
  return [...new Set(ids)].sort();
}
