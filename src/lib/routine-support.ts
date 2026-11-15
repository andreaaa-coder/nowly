// Apoyos de las rutinas adaptados a cada perfil (autismo, TDAH o ambos).
//
// Cada rutina puede tener sus propios apoyos (`routine.support`). Si no los
// tiene, se usan los recomendados del perfil activo, así que cambiar de perfil
// cambia también las rutinas que no se han personalizado.

import {
  hhmmToMinutes,
  todayKey,
  type Block,
  type Preset,
  type Routine,
  type RoutineRun,
  type RoutineStep,
  type RoutineSupport,
} from "@/lib/model";
import type { PlannedReminder } from "@/lib/reminders";

type ProfilePreset = Exclude<Preset, "custom">;

export const SUPPORT_DEFAULTS: Record<ProfilePreset, RoutineSupport> = {
  // Autismo: anticipar, secuencia clara, transiciones avisadas, sin prisas.
  autism: {
    preWarnMin: 10,
    startNudge: true,
    tinyStart: false,
    showSequence: true,
    stepCues: true,
    showNext: true,
    stepTimer: "calm",
    timeCheck: false,
    bufferMin: 2,
    planB: "",
    offerMinimal: true,
    reward: "",
    celebrate: false,
    variety: false,
  },
  // TDAH: arrancar fácil, que algo te recoja si te distraes, tiempo visible y recompensa.
  adhd: {
    preWarnMin: 5,
    startNudge: true,
    tinyStart: true,
    showSequence: false,
    stepCues: true,
    showNext: true,
    stepTimer: "countdown",
    timeCheck: true,
    bufferMin: 0,
    planB: "",
    offerMinimal: true,
    reward: "",
    celebrate: true,
    variety: true,
  },
  // Ambos: estructura estable con ayudas para arrancar y para el tiempo.
  both: {
    preWarnMin: 10,
    startNudge: true,
    tinyStart: true,
    showSequence: true,
    stepCues: true,
    showNext: true,
    stepTimer: "calm",
    timeCheck: true,
    bufferMin: 2,
    planB: "",
    offerMinimal: true,
    reward: "",
    celebrate: true,
    variety: false,
  },
};

export function profileOf(preset: Preset): ProfilePreset {
  return preset === "custom" ? "both" : preset;
}

/** Apoyos efectivos de una rutina: los suyos o los del perfil. */
export function supportFor(routine: Routine | undefined, preset: Preset): RoutineSupport {
  const base = SUPPORT_DEFAULTS[profileOf(preset)];
  return routine?.support ? { ...base, ...routine.support } : base;
}

export const PROFILE_LABEL: Record<ProfilePreset, string> = {
  autism: "autismo",
  adhd: "TDAH",
  both: "autismo + TDAH",
};

/**
 * Para qué perfil es especialmente útil cada opción. En el editor, las que no
 * son de tu perfil quedan dentro de "Más opciones" (siguen disponibles).
 */
export const SUPPORT_RELEVANCE: Record<keyof RoutineSupport | "notes" | "schedule", ProfilePreset[]> = {
  schedule: ["autism", "adhd", "both"],
  preWarnMin: ["autism", "adhd", "both"],
  startNudge: ["adhd", "both"],
  tinyStart: ["adhd", "both"],
  showSequence: ["autism", "both"],
  stepCues: ["autism", "adhd", "both"],
  showNext: ["autism", "adhd", "both"],
  stepTimer: ["autism", "adhd", "both"],
  timeCheck: ["adhd", "both"],
  bufferMin: ["autism", "both"],
  planB: ["autism", "both"],
  offerMinimal: ["autism", "adhd", "both"],
  reward: ["adhd", "both"],
  celebrate: ["adhd", "both"],
  variety: ["adhd"],
  notes: ["autism", "both"],
};

export function isRelevant(key: keyof typeof SUPPORT_RELEVANCE, preset: Preset): boolean {
  return SUPPORT_RELEVANCE[key].includes(profileOf(preset));
}

/* ------------------------------ Pasos ------------------------------ */

export function orderedSteps(routine: Routine): RoutineStep[] {
  return [...routine.steps].sort((a, b) => a.order - b.order);
}

/** Pasos que se hacen: todos, o sin los opcionales en la versión mínima. */
export function activeSteps(routine: Routine, minimal: boolean): RoutineStep[] {
  const steps = orderedSteps(routine);
  if (!minimal) return steps;
  const required = steps.filter((step) => !step.optional);
  return required.length > 0 ? required : steps;
}

export function totalMinutes(steps: RoutineStep[], bufferMin = 0): number {
  const work = steps.reduce((sum, step) => sum + Math.max(1, step.durationMin), 0);
  return work + Math.max(0, steps.length - 1) * Math.max(0, bufferMin);
}

/* ------------------------------ Horario ------------------------------ */

export const WEEKDAYS: Array<{ value: number; short: string; long: string }> = [
  { value: 1, short: "L", long: "lunes" },
  { value: 2, short: "M", long: "martes" },
  { value: 3, short: "X", long: "miércoles" },
  { value: 4, short: "J", long: "jueves" },
  { value: 5, short: "V", long: "viernes" },
  { value: 6, short: "S", long: "sábado" },
  { value: 0, short: "D", long: "domingo" },
];

export function scheduleText(routine: Routine): string | null {
  const schedule = routine.schedule;
  if (!schedule?.enabled || schedule.days.length === 0) return null;
  const days = [...schedule.days].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));
  const key = days.join(",");
  const label =
    key === "1,2,3,4,5"
      ? "De lunes a viernes"
      : key === "6,0"
        ? "Fines de semana"
        : days.length === 7
          ? "Todos los días"
          : days.map((day) => WEEKDAYS.find((item) => item.value === day)?.long ?? "").join(", ");
  return `${label.charAt(0).toUpperCase()}${label.slice(1)} a las ${schedule.time}`;
}

export function isScheduledOn(routine: Routine, date: Date): boolean {
  const schedule = routine.schedule;
  return Boolean(schedule?.enabled && schedule.days.includes(date.getDay()));
}

/* --------------------------- Frases de ánimo --------------------------- */

const ENCOURAGEMENTS = [
  "Un paso cada vez. Solo este.",
  "No hace falta hacerlo perfecto.",
  "Empezar ya cuenta.",
  "Puedes saltar un paso sin que pase nada.",
  "Lo estás haciendo a tu ritmo.",
  "Si te distraes, vuelves aquí y sigues.",
  "Hoy vale con la versión que puedas.",
];

export function encouragement(support: RoutineSupport, date = new Date()): string {
  if (!support.variety) return ENCOURAGEMENTS[0];
  const day = Math.floor(date.getTime() / 86400000);
  return ENCOURAGEMENTS[day % ENCOURAGEMENTS.length];
}

/* ------------------------------ Modo guiado ------------------------------ */

export function runElapsedMs(run: RoutineRun, now = Date.now()): number {
  const started = new Date(run.stepStartedAt).getTime();
  const pausedNow = run.pausedAt ? now - new Date(run.pausedAt).getTime() : 0;
  return Math.max(0, now - started - run.pausedMs - pausedNow);
}

/**
 * Retraso acumulado en minutos (tiempo real del reloj, también las pausas):
 * cuánto más tarde de lo previsto ha empezado el paso actual, más lo que
 * este paso ya se ha pasado de su tiempo. Negativo o 0 = vas bien.
 */
export function behindMinutes(run: RoutineRun, steps: RoutineStep[], bufferMin: number, now = Date.now()): number {
  const plannedStart =
    steps.slice(0, run.stepIndex).reduce((sum, step) => sum + step.durationMin, 0) + run.stepIndex * Math.max(0, bufferMin);
  const realStart = (new Date(run.stepStartedAt).getTime() - new Date(run.startedAt).getTime()) / 60000;
  const step = steps[run.stepIndex];
  const overrun = step ? Math.max(0, (now - new Date(run.stepStartedAt).getTime()) / 60000 - step.durationMin) : 0;
  return Math.round(realStart - plannedStart + overrun);
}

export function activeRunToday(runs: RoutineRun[], routineId: string, date = todayKey()): RoutineRun | undefined {
  return runs.find((run) => run.routineId === routineId && run.date === date && !run.finishedAt);
}

/* ------------------------------ Avisos ------------------------------ */

function dateKeyOf(date: Date): string {
  return todayKey(date);
}

function atTime(date: Date, hhmm: string): number {
  const copy = new Date(date);
  const minutes = hhmmToMinutes(hhmm);
  copy.setHours(Math.floor(minutes / 60), minutes % 60, 0, 0);
  return copy.getTime();
}

/**
 * Avisos de las rutinas:
 *  - Aviso previo y aviso de inicio para las rutinas de hoy (bloques) y para
 *    las repetidas de los próximos días, aunque no se abra la app.
 *  - En modo guiado: aviso cuando termina el tiempo del paso actual.
 */
export function buildRoutineReminders(input: {
  routines: Routine[];
  blocks: Block[];
  runs: RoutineRun[];
  preset: Preset;
  daysAhead?: number;
  now?: number;
}): PlannedReminder[] {
  const now = input.now ?? Date.now();
  const daysAhead = input.daysAhead ?? 7;
  const result: PlannedReminder[] = [];
  const seen = new Set<string>();
  const today = new Date(now);
  const todayStr = dateKeyOf(today);

  const push = (routine: Routine, date: string, startAt: number, route: string) => {
    const support = supportFor(routine, input.preset);
    const first = orderedSteps(routine)[0];
    const key = `${routine.id}|${date}`;
    if (seen.has(key)) return;
    seen.add(key);
    if (support.preWarnMin > 0) {
      const fireAt = startAt - support.preWarnMin * 60000;
      if (fireAt > now) {
        result.push({
          id: `rt-${routine.id}-${date}-pre`,
          blockId: routine.id,
          fireAt,
          title: `En ${support.preWarnMin} min: ${routine.name}`,
          body: first ? `Primer paso: ${first.text}. Ve terminando lo que estás haciendo.` : "Ve terminando lo que estás haciendo.",
          route,
        });
      }
    }
    if (support.startNudge && startAt > now) {
      result.push({
        id: `rt-${routine.id}-${date}-start`,
        blockId: routine.id,
        fireAt: startAt,
        title: `Es la hora: ${routine.name}`,
        body: support.tinyStart && first ? `Solo el primer paso: ${first.text}. Toca para empezar.` : "Toca para empezar en modo guiado.",
        route,
      });
    }
  };

  // Rutinas que ya están en el día de hoy (añadidas a mano o solas).
  for (const block of input.blocks) {
    if (!block.routineId || block.done || block.date !== todayStr || block.reminders === false) continue;
    const routine = input.routines.find((item) => item.id === block.routineId);
    if (!routine) continue;
    push(routine, todayStr, atTime(today, block.startTime), `/routine-run?routine=${routine.id}&block=${block.id}`);
  }

  // Rutinas repetidas de hoy y de los próximos días.
  for (let offset = 0; offset < daysAhead; offset += 1) {
    const day = new Date(today);
    day.setDate(today.getDate() + offset);
    const date = dateKeyOf(day);
    for (const routine of input.routines) {
      if (!isScheduledOn(routine, day) || !routine.schedule) continue;
      // Hoy, las rutinas que se añaden solas ya avisan desde su bloque; si la persona
      // lo ha quitado de Hoy, no se le insiste.
      if (offset === 0 && routine.schedule.autoAdd) continue;
      push(routine, date, atTime(day, routine.schedule.time), `/routine-run?routine=${routine.id}`);
    }
  }

  // Modo guiado en curso: aviso al acabar el tiempo del paso.
  for (const run of input.runs) {
    if (run.finishedAt || run.pausedAt || run.date !== todayStr) continue;
    const routine = input.routines.find((item) => item.id === run.routineId);
    if (!routine) continue;
    const support = supportFor(routine, input.preset);
    if (!support.stepCues) continue;
    const steps = activeSteps(routine, run.minimal);
    const step = steps[run.stepIndex];
    if (!step) continue;
    const next = steps[run.stepIndex + 1];
    const fireAt = new Date(run.stepStartedAt).getTime() + run.pausedMs + step.durationMin * 60000;
    if (fireAt <= now) continue;
    result.push({
      id: `run-${run.id}-${run.stepIndex}`,
      blockId: run.blockId ?? routine.id,
      fireAt,
      title: `${routine.name}: ¿terminado «${step.text}»?`,
      body: next ? `Siguiente: ${next.text}. Toca para seguir.` : "Era el último paso. Toca para terminar.",
      route: `/routine-run?run=${run.id}`,
    });
  }

  return result;
}
