// Modelo de datos local. Toda la app habla con este contrato, de modo que
// se puede sustituir el almacenamiento local por un backend sin tocar la UI.

import { formatDate, formatTime, type Locale } from "@/lib/i18n";

export type Theme =
  | "light"
  | "dark"
  | "warm"
  | "contrast"
  | "mist"
  | "blush"
  | "sand"
  | "sea"
  | "moss"
  | "lilac"
  | "butter"
  | "navy"
  | "plum"
  | "forest"
  | "graphite"
  | "contrastDark";

export const ALL_THEMES: Theme[] = [
  "light",
  "mist",
  "blush",
  "sand",
  "sea",
  "moss",
  "lilac",
  "butter",
  "warm",
  "dark",
  "navy",
  "plum",
  "forest",
  "graphite",
  "contrast",
  "contrastDark",
];
export type MotionLevel = "off" | "subtle" | "vivo";
export type IntroMode = "auto" | "animated" | "static" | "none";
export type Preset = "autism" | "adhd" | "both" | "custom";
export type TaskStatus = "inbox" | "today" | "doing" | "done" | "later";
export type StepDetail = 1 | 2 | 3 | 4 | 5;
export type BlockType = "task" | "routine" | "rest" | "buffer";
export type Level = "low" | "medium" | "high";

export type Step = {
  id: string;
  text: string;
  estimateMin: number;
  done: boolean;
  order: number;
};

export type Task = {
  id: string;
  title: string;
  notes?: string;
  doneWhen: string;
  estimateMin: number;
  estimateSource: "user" | "suggested";
  bufferAdded: boolean;
  status: TaskStatus;
  priority: boolean;
  essential: boolean;
  steps: Step[];
  createdAt: string;
  completedAt?: string;
};

export type RoutineStep = {
  id: string;
  text: string;
  durationMin: number;
  order: number;
  /** Se puede saltar en la versión mínima de la rutina. */
  optional?: boolean;
  /** Nota corta: cómo hacerlo o detalle sensorial ("agua templada", "ropa sin etiquetas"). */
  note?: string;
};

/** Repetición automática. Cada persona decide si la usa. */
export type RoutineSchedule = {
  enabled: boolean;
  /** 0 = domingo … 6 = sábado (como Date.getDay()). */
  days: number[];
  /** Hora de inicio HH:MM. */
  time: string;
  /** Añadirla sola a Hoy los días que toca. */
  autoAdd: boolean;
};

/** Apoyos de una rutina. Si faltan, se usan los recomendados del perfil. */
export type RoutineSupport = {
  /** Minutos de aviso antes de empezar (0 = sin aviso). Transiciones anticipadas. */
  preWarnMin: number;
  /** Notificación a la hora de empezar. */
  startNudge: boolean;
  /** Presentar solo el primer paso como "2 minutos y ya veremos". */
  tinyStart: boolean;
  /** Mostrar la secuencia completa antes de empezar ("primero…, luego…"). */
  showSequence: boolean;
  /** Aviso al terminar el tiempo de cada paso (si te distraes, te recoge). */
  stepCues: boolean;
  /** "Después: …" siempre visible. */
  showNext: boolean;
  /** Cómo se ve el tiempo de cada paso. */
  stepTimer: "countdown" | "elapsed" | "calm" | "none";
  /** Avisar con calma si vas por detrás del plan. */
  timeCheck: boolean;
  /** Minutos de margen entre pasos. */
  bufferMin: number;
  /** Qué hacer si algo se tuerce. */
  planB: string;
  /** Ofrecer la versión mínima (sin pasos opcionales) en días de energía baja o carga sensorial alta. */
  offerMinimal: boolean;
  /** Algo agradable al terminar. */
  reward: string;
  /** Pequeña celebración al terminar. */
  celebrate: boolean;
  /** Frase de ánimo distinta cada día (novedad). Si está apagado, siempre la misma. */
  variety: boolean;
};

export type Routine = {
  id: string;
  name: string;
  icon: string;
  color: string;
  steps: RoutineStep[];
  schedule?: RoutineSchedule;
  /** Apoyos personalizados. Si no existe, se aplican los recomendados del perfil. */
  support?: RoutineSupport;
};

/** Progreso del modo guiado. Se guarda: si cierras la app, sigues donde ibas. */
export type RoutineRun = {
  id: string;
  routineId: string;
  blockId?: string;
  date: string;
  startedAt: string;
  /** Índice del paso actual dentro de la lista de pasos activos. */
  stepIndex: number;
  stepStartedAt: string;
  /** Pausa: momento en que se pausó (ISO) o null. */
  pausedAt: string | null;
  /** Milisegundos pausados en el paso actual. */
  pausedMs: number;
  done: string[];
  skipped: string[];
  minimal: boolean;
  finishedAt: string | null;
};

/** Partes de la app que se muestran. Los perfiles las rellenan; se pueden cambiar una a una. */
export type FeatureVisibility = {
  capture: boolean;
  /** Botón del asistente con IA. */
  assistant: boolean;
  checkin: boolean;
  review: boolean;
  focus: boolean;
  history: boolean;
  library: boolean;
  lowDemand: boolean;
};

export type Block = {
  id: string;
  date: string;
  startTime: string;
  endTime: string;
  type: BlockType;
  label?: string;
  taskId?: string;
  routineId?: string;
  essential: boolean;
  done: boolean;
  /** Recordatorios de este bloque. Si falta, están activados. */
  reminders?: boolean;
};

export type CheckIn = {
  id: string;
  date: string;
  energy: Level;
  sensory: Level;
  mood?: string;
  createdAt: string;
};

export type Capture = {
  id: string;
  text: string;
  createdAt: string;
  processed: boolean;
};

export type ProgressEntry = { date: string; completedCount: number };

export type ChangeLog = {
  id: string;
  date: string;
  blockId?: string;
  what: string;
  why: string;
  createdAt: string;
};

export type Settings = {
  profileName: string;
  preset: Preset;
  /** Qué partes de la app se ven. */
  show: FeatureVisibility;
  /** Ajustes: solo los de mi perfil o todos. */
  settingsView: "profile" | "all";
  theme: Theme;
  font: "system" | "hyperlegible";
  textScale: "base" | "large" | "xlarge";
  spacing: "normal" | "spacious";
  motion: MotionLevel;
  /** Animación del logotipo al abrir: "auto" sigue el nivel de movimiento. */
  intro: IntroMode;
  ambient: boolean;
  paletteIntensity: "soft" | "medium" | "strong";
  sounds: boolean;
  haptics: boolean;
  visualOnlyCues: boolean;
  notificationLevel: 1 | 2;
  essentialOnly: boolean;
  quietHoursEnabled: boolean;
  quietFrom: string;
  quietTo: string;
  warning10: boolean;
  warning5: boolean;
  warning2: boolean;
  warning0: boolean;
  explainChanges: boolean;
  confirmSuggestions: boolean;
  completionFeedback: boolean;
  rewards: boolean;
  rewardStyle: "calm" | "playful";
  startTwoMinutes: boolean;
  suggestNext: boolean;
  showElapsedRemaining: boolean;
  showBuffers: boolean;
  countdownVisuals: boolean;
  showWhatNext: boolean;
  stepDetailDefault: StepDetail;
  estimateSuggestions: boolean;
  checkToneEnabled: boolean;
  novelty: boolean;
  noveltySchedule: "week" | "month";
  lowDemand: boolean;
  hyperfocusCheck: boolean;
  hyperfocusHours: number;
  onboardingDone: boolean;
  language: "es" | "en";
  hourFormat: "24h" | "12h";
  inAppReminders: boolean;
  webNotifications: boolean;
  resourcesEnabled: boolean;
  ai: {
    enabled: boolean;
    provider: "anthropic" | "google" | "openai" | "groq" | "openrouter" | "custom";
    model: string;
    baseUrl: string;
    key: string;
    features: { breakdown: boolean; compile: boolean; estimate: boolean; tone: boolean; assistant: boolean };
    preview: boolean;
    dailyLimit: number;
    keyInExport: boolean;
    /** Lo que la persona quiere que el asistente sepa de ella (horarios, lo que le cuesta…). */
    aboutMe: string;
  };
  ownTemplates: Array<{
    id: string;
    title: string;
    category: string;
    tags: { energy: Level; sensory: Level };
    estimateMin: number;
    doneWhen: string;
    steps: { broad: string[]; medium: string[]; tiny: string[] };
  }>;
};

export type DayReview = {
  id: string;
  date: string;
  /** Una sola cosa que ha ido bien. Opcional. */
  goodThing?: string;
  createdAt: string;
};

export type PlannerData = {
  version: number;
  settings: Settings;
  reviews: DayReview[];
  tasks: Task[];
  routines: Routine[];
  blocks: Block[];
  checkins: CheckIn[];
  captures: Capture[];
  progress: ProgressEntry[];
  changeLog: ChangeLog[];
  aiUsage: { date: string; count: number };
  /** Rutinas en modo guiado (en curso o terminadas hoy). */
  runs: RoutineRun[];
  /** Rutinas repetidas que ya se añadieron solas: "AAAA-MM-DD|routineId". */
  routineAutoAdded: string[];
};

export const STORAGE_KEY = "nowly.es.v1";
export const MAX_PRIORITIES = 3;

export const SHOW_ALL: FeatureVisibility = {
  capture: true,
  assistant: true,
  checkin: true,
  review: true,
  focus: true,
  history: true,
  library: true,
  lowDemand: true,
};

export const defaultSettings: Settings = {
  profileName: "",
  preset: "both",
  show: { ...SHOW_ALL },
  settingsView: "profile",
  theme: "light",
  font: "system",
  textScale: "base",
  spacing: "normal",
  motion: "subtle",
  intro: "auto",
  ambient: false,
  paletteIntensity: "soft",
  sounds: false,
  haptics: false,
  visualOnlyCues: true,
  notificationLevel: 1,
  essentialOnly: false,
  quietHoursEnabled: false,
  quietFrom: "21:00",
  quietTo: "08:00",
  warning10: true,
  warning5: true,
  warning2: true,
  warning0: false,
  explainChanges: true,
  confirmSuggestions: true,
  completionFeedback: true,
  rewards: true,
  rewardStyle: "calm",
  startTwoMinutes: true,
  suggestNext: true,
  showElapsedRemaining: true,
  showBuffers: true,
  countdownVisuals: true,
  showWhatNext: true,
  stepDetailDefault: 3,
  estimateSuggestions: true,
  checkToneEnabled: false,
  novelty: false,
  noveltySchedule: "week",
  lowDemand: false,
  hyperfocusCheck: false,
  hyperfocusHours: 2,
  language: "es",
  hourFormat: "24h",
  inAppReminders: true,
  webNotifications: false,
  resourcesEnabled: false,
  ai: {
    enabled: false,
    provider: "google" as const,
    model: "gemini-flash-latest",
    baseUrl: "",
    key: "",
    features: { breakdown: true, compile: true, estimate: false, tone: false, assistant: true },
    preview: false,
    dailyLimit: 40,
    keyInExport: false,
    aboutMe: "",
  },
  ownTemplates: [],
  onboardingDone: false,
};

export const presetSettings: Record<Exclude<Preset, "custom">, Partial<Settings>> = {
  autism: {
    preset: "autism",
    // Menos cosas a la vista: lo que ayuda a anticipar y regular, sin temporizador ni historial.
    show: { capture: true, assistant: true, checkin: true, review: true, focus: false, history: false, library: true, lowDemand: true },
    theme: "light",
    motion: "off",
    ambient: false,
    countdownVisuals: false,
    sounds: false,
    notificationLevel: 1,
    explainChanges: true,
    confirmSuggestions: true,
    showWhatNext: true,
    novelty: false,
    visualOnlyCues: true,
    paletteIntensity: "soft",
    spacing: "spacious",
    warning10: true,
    warning5: true,
    warning2: true,
  },
  adhd: {
    preset: "adhd",
    // Captura rápida y temporizador a mano; menos pantallas de reflexión.
    show: { capture: true, assistant: true, checkin: false, review: false, focus: true, history: true, library: true, lowDemand: true },
    theme: "light",
    motion: "vivo",
    ambient: false,
    countdownVisuals: true,
    sounds: false,
    notificationLevel: 2,
    explainChanges: true,
    confirmSuggestions: true,
    startTwoMinutes: true,
    suggestNext: true,
    completionFeedback: true,
    showElapsedRemaining: true,
    novelty: true,
    hyperfocusCheck: true,
    paletteIntensity: "medium",
  },
  both: {
    preset: "both",
    show: { ...SHOW_ALL },
    theme: "light",
    motion: "subtle",
    ambient: false,
    countdownVisuals: true,
    sounds: false,
    notificationLevel: 1,
    explainChanges: true,
    confirmSuggestions: true,
    showWhatNext: true,
    startTwoMinutes: true,
    suggestNext: true,
    novelty: true,
    noveltySchedule: "month",
    paletteIntensity: "soft",
    hyperfocusCheck: false,
  },
};

/* ---------- utilidades de tiempo y formato (es-ES) ---------- */

export function todayKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = `${date.getMonth() + 1}`.padStart(2, "0");
  const d = `${date.getDate()}`.padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function hhmmToMinutes(value: string): number {
  const [h, m] = value.split(":").map(Number);
  return (Number.isFinite(h) ? h : 0) * 60 + (Number.isFinite(m) ? m : 0);
}

export function minutesToHHMM(total: number): string {
  const normalized = ((Math.round(total) % 1440) + 1440) % 1440;
  return `${`${Math.floor(normalized / 60)}`.padStart(2, "0")}:${`${normalized % 60}`.padStart(2, "0")}`;
}

// Idioma y formato de hora activos. El proveedor de datos los actualiza al
// arrancar y cuando se cambia en Ajustes.
let activeLocale: Locale = "es";
let activeHourFormat: "24h" | "12h" = "24h";

export function setActiveLocale(locale: Locale, hourFormat: "24h" | "12h") {
  activeLocale = locale;
  activeHourFormat = hourFormat;
}

export function activeLocaleNow(): Locale {
  return activeLocale;
}

export function clockText(date: Date): string {
  return formatTime(activeLocale, date, { hour: "2-digit", minute: "2-digit" }, activeHourFormat);
}

export function longDate(date: Date): string {
  const text = formatDate(activeLocale, date, { weekday: "long", day: "numeric", month: "long" }, activeHourFormat);
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function durationText(minutes: number): string {
  const value = Math.max(0, Math.round(minutes));
  if (value < 60) return `${value} min`;
  const h = Math.floor(value / 60);
  const m = value % 60;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

export function secondsText(seconds: number): string {
  const safe = Math.max(0, Math.round(seconds));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${`${m}`.padStart(2, "0")}:${`${s}`.padStart(2, "0")}`;
}

export function formatDateShort(key: string): string {
  const [y, m, d] = key.split("-").map(Number);
  return formatDate(activeLocale, new Date(y, m - 1, d, 12), { day: "numeric", month: "short" }, activeHourFormat);
}

export function newId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `id-${Date.now()}-${Math.round(Math.random() * 1e6)}`;
}

/* ---------- datos de ejemplo (un día realista) ---------- */

export function createSeedData(): PlannerData {
  const date = todayKey();
  const now = new Date().toISOString();

  const taskInforme: Task = {
    id: newId(),
    title: "Escribir el informe semanal",
    notes: "No hace falta que quede perfecto.",
    doneWhen: "El informe está guardado y enviado a Marta.",
    estimateMin: 45,
    estimateSource: "user",
    bufferAdded: false,
    status: "today",
    priority: true,
    essential: false,
    createdAt: now,
    steps: [
      { id: newId(), text: "Abrir el documento y escribir el título", estimateMin: 2, done: true, order: 0 },
      { id: newId(), text: "Escribir tres líneas con lo hecho esta semana", estimateMin: 8, done: false, order: 1 },
      { id: newId(), text: "Añadir la lista de pendientes", estimateMin: 10, done: false, order: 2 },
      { id: newId(), text: "Leerlo una vez y corregir solo lo importante", estimateMin: 10, done: false, order: 3 },
      { id: newId(), text: "Enviarlo a Marta", estimateMin: 3, done: false, order: 4 },
    ],
  };

  const taskCorreos: Task = {
    id: newId(),
    title: "Responder los correos pendientes",
    notes: "Solo los tres que importan.",
    doneWhen: "Los tres correos tienen respuesta enviada.",
    estimateMin: 25,
    estimateSource: "suggested",
    bufferAdded: false,
    status: "today",
    priority: false,
    essential: false,
    createdAt: now,
    steps: [
      { id: newId(), text: "Abrir el correo y cerrar las demás pestañas", estimateMin: 1, done: false, order: 0 },
      { id: newId(), text: "Leer los tres correos seguidos", estimateMin: 5, done: false, order: 1 },
      { id: newId(), text: "Responder el más corto", estimateMin: 6, done: false, order: 2 },
      { id: newId(), text: "Responder los otros dos", estimateMin: 12, done: false, order: 3 },
    ],
  };

  const taskFarmacia: Task = {
    id: newId(),
    title: "Llamar a la farmacia",
    notes: "La receta ya está lista.",
    doneWhen: "He preguntado si la receta está lista y he anotado la respuesta.",
    estimateMin: 10,
    estimateSource: "user",
    bufferAdded: true,
    status: "today",
    priority: false,
    essential: true,
    createdAt: now,
    steps: [
      { id: newId(), text: "Escribir en un papel la pregunta", estimateMin: 1, done: false, order: 0 },
      { id: newId(), text: "Buscar el número y marcarlo", estimateMin: 2, done: false, order: 1 },
      { id: newId(), text: "Decir la primera frase y esperar", estimateMin: 4, done: false, order: 2 },
      { id: newId(), text: "Anotar la respuesta", estimateMin: 2, done: false, order: 3 },
    ],
  };

  const routines: Routine[] = [
    {
      id: newId(),
      name: "Empezar la mañana",
      icon: "sol",
      color: "sage",
      steps: [
        { id: newId(), text: "Beber agua y tomar la medicación", durationMin: 3, order: 0 },
        { id: newId(), text: "Ducharse", durationMin: 10, order: 1, optional: true, note: "Si hoy cuesta mucho, la versión mínima la salta." },
        { id: newId(), text: "Vestirse con la ropa preparada", durationMin: 6, order: 2, note: "La ropa está en la silla desde anoche." },
        { id: newId(), text: "Desayunar sin pantallas", durationMin: 12, order: 3 },
        { id: newId(), text: "Dejar la bolsa junto a la puerta", durationMin: 2, order: 4 },
      ],
    },
    {
      id: newId(),
      name: "Empezar a trabajar",
      icon: "escritorio",
      color: "sky",
      steps: [
        { id: newId(), text: "Abrir solo el documento de trabajo", durationMin: 2, order: 0 },
        { id: newId(), text: "Escribir la primera frase, aunque sea mala", durationMin: 5, order: 1 },
        { id: newId(), text: "Trabajar con un temporizador de 25 minutos", durationMin: 25, order: 2 },
        { id: newId(), text: "Levantarse y beber agua", durationMin: 5, order: 3 },
      ],
    },
    {
      id: newId(),
      name: "Bajar el ritmo",
      icon: "luna",
      color: "lilac",
      steps: [
        { id: newId(), text: "Bajar la luz principal", durationMin: 2, order: 0 },
        { id: newId(), text: "Cerrar la cocina", durationMin: 6, order: 1, optional: true },
        { id: newId(), text: "Escribir el primer paso de mañana", durationMin: 3, order: 2 },
        { id: newId(), text: "Preparar la ropa de mañana", durationMin: 5, order: 3, optional: true },
        { id: newId(), text: "Tumbarse sin obligación de dormir", durationMin: 5, order: 4 },
      ],
    },
  ];

  const blocks: Block[] = [
    { id: newId(), date, startTime: "08:00", endTime: "08:30", type: "routine", routineId: routines[0].id, label: "Rutina: Empezar la mañana", essential: false, done: true },
    { id: newId(), date, startTime: "08:30", endTime: "09:00", type: "buffer", label: "Tiempo libre", essential: false, done: true },
    { id: newId(), date, startTime: "09:00", endTime: "09:45", type: "task", taskId: taskInforme.id, essential: false, done: false },
    { id: newId(), date, startTime: "09:45", endTime: "10:00", type: "buffer", label: "Pausa corta", essential: false, done: false },
    { id: newId(), date, startTime: "10:00", endTime: "10:25", type: "task", taskId: taskCorreos.id, essential: false, done: false },
    { id: newId(), date, startTime: "10:25", endTime: "10:55", type: "buffer", label: "Tiempo libre", essential: false, done: false },
    { id: newId(), date, startTime: "10:55", endTime: "11:05", type: "task", taskId: taskFarmacia.id, essential: true, done: false },
    { id: newId(), date, startTime: "11:05", endTime: "11:20", type: "rest", label: "Descanso", essential: false, done: false },
    { id: newId(), date, startTime: "11:20", endTime: "12:00", type: "buffer", label: "Tiempo libre", essential: false, done: false },
    { id: newId(), date, startTime: "12:00", endTime: "12:45", type: "task", taskId: undefined, label: "Bloque de trabajo: revisar la propuesta", essential: false, done: false },
    { id: newId(), date, startTime: "12:45", endTime: "13:45", type: "rest", label: "Comida", essential: false, done: false },
    { id: newId(), date, startTime: "13:45", endTime: "14:15", type: "buffer", label: "Tiempo libre", essential: false, done: false },
    { id: newId(), date, startTime: "14:15", endTime: "15:00", type: "routine", routineId: routines[1].id, label: "Rutina: Empezar a trabajar", essential: false, done: false },
    { id: newId(), date, startTime: "15:00", endTime: "15:30", type: "task", label: "Bloque de trabajo: responder a la propuesta", essential: false, done: false },
    { id: newId(), date, startTime: "15:30", endTime: "15:45", type: "rest", label: "Descanso", essential: false, done: false },
    { id: newId(), date, startTime: "15:45", endTime: "16:30", type: "buffer", label: "Tiempo libre", essential: false, done: false },
    { id: newId(), date, startTime: "16:30", endTime: "17:00", type: "routine", routineId: routines[2].id, label: "Rutina: Bajar el ritmo", essential: false, done: false },
    { id: newId(), date, startTime: "17:00", endTime: "18:00", type: "buffer", label: "Tiempo libre", essential: false, done: false },
    { id: newId(), date, startTime: "18:00", endTime: "18:20", type: "rest", label: "Descanso", essential: false, done: false },
    { id: newId(), date, startTime: "18:20", endTime: "18:50", type: "task", label: "Preparar la ropa de mañana", essential: false, done: false },
    { id: newId(), date, startTime: "20:30", endTime: "20:45", type: "routine", routineId: routines[2].id, label: "Rutina: Bajar el ritmo", essential: false, done: false },
  ];

  const captures: Capture[] = [
    { id: newId(), text: "Pedir cita en el dentista. Necesito llamar por teléfono.", createdAt: now, processed: false },
    { id: newId(), text: "Comprar detergente y bolsas de basura", createdAt: now, processed: false },
    { id: newId(), text: "Preguntar a Sam por la factura de marzo", createdAt: now, processed: false },
    { id: newId(), text: "Idea para el regalo de cumpleaños de mi hermana", createdAt: now, processed: false },
    { id: newId(), text: "Devolver el jersey azul antes del viernes", createdAt: now, processed: false },
  ];

  return {
    version: 1,
    settings: { ...defaultSettings },
    tasks: [taskInforme, taskCorreos, taskFarmacia],
    routines,
    blocks,
    checkins: [],
    captures,
    progress: [],
    reviews: [],
    aiUsage: { date: todayKey(), count: 0 },
    runs: [],
    routineAutoAdded: [],
    changeLog: [],
  };
}

/* ------------------------------------------------------------------ */
/* Normalización e importación de datos. Funciones puras: no tocan     */
/* localStorage, así que se pueden usar y probar desde cualquier lugar. */
/* ------------------------------------------------------------------ */

export type RawPlannerData = Partial<Omit<PlannerData, "settings">> & {
  settings?: Partial<Settings>;
};

/** Completa los campos ausentes y corrige los valores que no son válidos. */
export function normalizePlannerData(
  data: RawPlannerData | null | undefined,
  seed: PlannerData = createSeedData(),
): PlannerData {
  if (!data || typeof data !== "object") return createSeedData();
  if (!Array.isArray(data.blocks) || !Array.isArray(data.tasks)) return createSeedData();
  const raw = data.settings as Partial<Settings> | undefined;
  const merged: Settings = { ...seed.settings, ...(raw ?? {}) };
  merged.show = { ...SHOW_ALL, ...(raw?.show ?? {}) };
  if (merged.settingsView !== "all") merged.settingsView = "profile";
  // La conexión de IA se mezcla por partes para que los campos nuevos tengan valor.
  merged.ai = {
    ...seed.settings.ai,
    ...(raw?.ai ?? {}),
    features: { ...seed.settings.ai.features, ...(raw?.ai?.features ?? {}) },
  };
  if (typeof merged.ai.aboutMe !== "string") merged.ai.aboutMe = "";
  // Modelos retirados por los proveedores: se cambian por el actual.
  if (/^(claude-3|claude-2)/.test(merged.ai.model) && merged.ai.provider === "anthropic") merged.ai.model = "claude-haiku-4-5";
  if (/^gemini-(1\.|2\.0)/.test(merged.ai.model) && merged.ai.provider === "google") merged.ai.model = "gemini-flash-latest";
  // Clave de Groq guardada con otro proveedor (antes Groq no estaba en la lista): se corrige sola.
  if (typeof merged.ai.key !== "string") merged.ai.key = "";
  if (merged.ai.key.trim().startsWith("gsk_") && merged.ai.provider !== "groq") {
    const keepModel = /groq\.com/.test(merged.ai.baseUrl ?? "") && merged.ai.model.trim();
    merged.ai.provider = "groq";
    if (!keepModel) merged.ai.model = "openai/gpt-oss-120b";
    merged.ai.baseUrl = "";
  }
  // Groq retiró estos modelos de los planes gratuitos en 2026.
  if (merged.ai.provider === "groq" && /^(llama-3\.|meta-llama\/llama-4|qwen\/qwen3-32b|mixtral|gemma)/.test(merged.ai.model)) {
    merged.ai.model = "openai/gpt-oss-120b";
  }
  // Migración: versiones anteriores guardaban un interruptor booleano.
  const legacy = raw as (Partial<Settings> & { reducedMotion?: boolean }) | undefined;
  if (typeof legacy?.reducedMotion === "boolean" && raw && !("motion" in raw)) {
    merged.motion = legacy.reducedMotion ? "off" : "subtle";
  }
  if (!["auto", "animated", "static", "none"].includes(merged.intro)) merged.intro = "auto";
  if (merged.motion !== "off" && merged.motion !== "subtle" && merged.motion !== "vivo") {
    merged.motion = "subtle";
  }
  if (!ALL_THEMES.includes(merged.theme)) {
    merged.theme = "light";
  }
  if (merged.language !== "es" && merged.language !== "en") merged.language = "es";
  if (merged.hourFormat !== "24h" && merged.hourFormat !== "12h") merged.hourFormat = "24h";
  if (!Number.isFinite(merged.stepDetailDefault) || merged.stepDetailDefault < 1 || merged.stepDetailDefault > 5) {
    merged.stepDetailDefault = 3;
  }
  return {
    version: 1,
    settings: merged,
    tasks: Array.isArray(data.tasks) ? data.tasks : seed.tasks,
    routines: Array.isArray(data.routines) ? data.routines : seed.routines,
    blocks: Array.isArray(data.blocks) ? data.blocks : seed.blocks,
    checkins: Array.isArray(data.checkins) ? data.checkins : [],
    captures: Array.isArray(data.captures) ? data.captures : [],
    progress: Array.isArray(data.progress) ? data.progress : [],
    reviews: Array.isArray(data.reviews) ? data.reviews : [],
    changeLog: Array.isArray(data.changeLog) ? data.changeLog : [],
    aiUsage:
      data.aiUsage && Number.isFinite(data.aiUsage.count)
        ? data.aiUsage
        : { date: todayKey(), count: 0 },
    runs: Array.isArray(data.runs) ? data.runs : [],
    routineAutoAdded: Array.isArray(data.routineAutoAdded) ? data.routineAutoAdded : [],
  };
}

/**
 * Lee una exportación de datos. Devuelve null si el archivo no tiene el
 * formato esperado, para que la interfaz pueda avisar de forma literal.
 */
export function parseImportedData(raw: string): PlannerData | null {
  try {
    const parsed = JSON.parse(raw) as RawPlannerData;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    if (!Array.isArray(parsed.tasks) && !Array.isArray(parsed.blocks)) return null;
    return normalizePlannerData(parsed);
  } catch {
    return null;
  }
}
