"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { celebrate, daypart } from "@/lib/motion";
import { getReminderService, inQuietHours, onReminderCue, syncReminders } from "@/lib/reminders";
import { activeRunToday, activeSteps, buildRoutineReminders, isScheduledOn, supportFor, totalMinutes } from "@/lib/routine-support";
import { applyDataAction, describeAction, type AssistantAction } from "@/lib/assistant";
import { saveTextFile } from "@/lib/save-file";
import { buildLocalSteps, getTemplates, parseTemplates, setUserTemplates, splitStepIntoSmaller } from "@/lib/templates";
import { getAIService, localAIService, registerAIService } from "@/lib/ai-service";
import { createRemoteAIService } from "@/lib/ai-remote";
import { localStore } from "@/lib/store";
import { parseImportedData as parseImported } from "@/lib/model";
import type { Template } from "@/lib/templates";
import { createTranslator } from "@/lib/i18n";
import { setActiveLocale } from "@/lib/model";
import {
  MAX_PRIORITIES,
  createSeedData,
  hhmmToMinutes,
  minutesToHHMM,
  newId,
  presetSettings,
  todayKey,
  type Block,
  type BlockType,
  type Capture,
  type ChangeLog,
  type CheckIn,
  type Level,
  type PlannerData,
  type Preset,
  type Routine,
  type RoutineRun,
  type RoutineStep,
  type Settings,
  type Step,
  type StepDetail,
  type Task,
  type TaskStatus,
} from "@/lib/model";

export type TaskInput = {
  title: string;
  notes?: string;
  doneWhen: string;
  estimateMin: number;
  estimateSource?: "user" | "suggested";
  status?: TaskStatus;
  priority?: boolean;
  essential?: boolean;
};

export type NewBlockInput = {
  type: BlockType;
  label?: string;
  taskId?: string;
  routineId?: string;
  startTime?: string;
  durationMin?: number;
  essential?: boolean;
};

type UndoEntry = { id: string; label: string; snapshot: PlannerData; createdAt: string };
type UndoState = UndoEntry | null;
type ToastState = { id: number; message: string; actionLabel?: string; tone: "normal" | "calm" } | null;

type PlannerContext = {
  ready: boolean;
  data: PlannerData;
  settings: Settings;
  now: Date;
  today: string;
  undoLabel: string | null;
  toast: ToastState;
  accent: string;
  showToast: (message: string, options?: { undoLabel?: string; tone?: "normal" | "calm" }) => void;
  dismissToast: () => void;
  undo: () => void;
  updateSettings: (patch: Partial<Settings>) => void;
  applyPreset: (preset: Exclude<Preset, "custom">) => void;
  setLowDemand: (value: boolean) => void;
  addTask: (input: TaskInput, options?: { schedule?: boolean; startTime?: string }) => string;
  updateTask: (id: string, patch: Partial<Task>) => void;
  deleteTask: (id: string) => void;
  setTaskStatus: (id: string, status: TaskStatus) => void;
  togglePriority: (id: string) => void;
  toggleEssential: (id: string) => void;
  toggleBuffer: (id: string) => void;
  addStep: (taskId: string, text: string, estimateMin?: number) => void;
  updateStep: (taskId: string, stepId: string, patch: Partial<Step>) => void;
  removeStep: (taskId: string, stepId: string) => void;
  toggleStep: (taskId: string, stepId: string) => void;
  breakIntoSteps: (taskId: string, detail?: StepDetail) => Promise<number>;
  simplifyStep: (taskId: string, stepId: string) => void;
  addCapture: (text: string) => void;
  removeCapture: (id: string) => void;
  markCaptureProcessed: (id: string) => void;
  addBlock: (input: NewBlockInput) => void;
  updateBlock: (id: string, patch: Partial<Block>) => void;
  removeBlock: (id: string) => void;
  moveBlock: (id: string, direction: -1 | 1) => void;
  reorderBlocks: (draggedId: string, targetId: string) => void;
  reduceToTwoMinutes: (blockId: string) => void;
  moveBlockToLater: (blockId: string) => void;
  completeBlock: (id: string) => void;
  finishDay: () => void;
  startBlock: (id: string) => void;
  addRoutine: (input: {
    name: string;
    icon: string;
    color: string;
    steps: Array<{ text: string; durationMin: number; optional?: boolean; note?: string }>;
    schedule?: Routine["schedule"];
    support?: Routine["support"];
  }) => string | undefined;
  updateRoutine: (id: string, patch: Partial<Omit<Routine, "steps">>) => void;
  deleteRoutine: (id: string) => void;
  addRoutineStep: (routineId: string, text: string, durationMin: number) => void;
  updateRoutineStep: (routineId: string, stepId: string, patch: Partial<RoutineStep>) => void;
  removeRoutineStep: (routineId: string, stepId: string) => void;
  moveRoutineStep: (routineId: string, stepId: string, direction: -1 | 1) => void;
  startRoutine: (routineId: string) => void;
  saveCheckin: (input: { energy: Level; sensory: Level; mood?: string }) => void;
  saveGoodThing: (text: string) => void;
  completeOnboarding: () => void;
  logChange: (what: string, why: string, blockId?: string) => void;
  setDoneToday: (taskId: string, done: boolean) => void;
    exportData: () => void;
    importData: (raw: string) => boolean;
    clearAll: () => void;
    resetDemo: () => void;
    playCue: (kind?: "start" | "end" | "warn") => void;
    t: ReturnType<typeof createTranslator>;
    locale: "es" | "en";
    stepSource: { source: string; templateTitle?: string } | null;
  splitStep: (taskId: string, stepId: string) => void;
  startRoutineAt: (routineId: string, startTime: string) => string | undefined;
  /** Empieza (o retoma) una rutina en modo guiado. Devuelve el id del progreso. */
  startRun: (routineId: string, options?: { blockId?: string; minimal?: boolean }) => string | undefined;
  updateRun: (runId: string, patch: Partial<RoutineRun>) => void;
  finishRun: (runId: string) => void;
  abandonRun: (runId: string) => void;
  /** Aplica las acciones aceptadas del asistente. Devuelve la pantalla a abrir, si hay. */
  applyAssistantActions: (actions: AssistantAction[]) => string | null;
  bumpAiUsage: () => void;
  undoStack: Array<{ id: string; label: string; createdAt: string }>;
  undoChange: (id: string) => void;
    reminderCount: number;
    reminderEngine: "web" | "native";
    saveTemplate: (template: Template) => void;
    deleteTemplate: (id: string) => void;
    importTemplates: (raw: string) => boolean;
    exportTemplates: () => void;
};

const Context = createContext<PlannerContext | null>(null);

export function usePlanner(): PlannerContext {
  const value = useContext(Context);
  if (!value) throw new Error("usePlanner debe usarse dentro de PlannerProvider");
  return value;
}

const ACCENTS = ["#5c7d68", "#b1714f", "#666b9c", "#8a6f9e"];

/** Mensajes de recompensa: solo contenido cosmético que rota. */
const REWARD_MESSAGES = [
  "Hecho: «{n}». Ya está registrado.",
  "Hecho: «{n}». No hay que hacer nada más.",
  "Hecho: «{n}». Aquí queda.",
  "Hecho: «{n}». Puedes parar ahora.",
];

/** Elige el mensaje que toca según la programación de novedad. */
export function rewardMessageFor(
  settings: Settings,
  index: number,
  title: string,
): string {
  const template = settings.rewards ? REWARD_MESSAGES[index % REWARD_MESSAGES.length] : "Tarea terminada.";
  return template.replace("{n}", title);
}

function sortedBlocks(list: Block[]): Block[] {
  return [...list].sort((a, b) =>
    a.startTime === b.startTime ? a.id.localeCompare(b.id) : a.startTime.localeCompare(b.startTime),
  );
}

/** Recoloca horas de forma consecutiva desde el inicio del primer bloque. */
function retimeBlocks(list: Block[], startMinutes: number): Block[] {
  let cursor = startMinutes;
  return list.map((block) => {
    const duration = Math.max(5, hhmmToMinutes(block.endTime) - hhmmToMinutes(block.startTime));
    const next: Block = {
      ...block,
      startTime: minutesToHHMM(cursor),
      endTime: minutesToHHMM(cursor + duration),
    };
    cursor += duration;
    return next;
  });
}

/** Fecha AAAA-MM-DD de hace `days` días. */
function dateDaysAgo(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return todayKey(date);
}

export function PlannerProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<PlannerData>(() => createSeedData());
  const [ready, setReady] = useState(false);
  const [now, setNow] = useState<Date>(() => new Date());
  const [undoState, setUndoState] = useState<UndoState>(null);
  const showToastRefForCues = useRef<(message: string, options?: { undoLabel?: string; tone?: "normal" | "calm" }) => void>(
    () => {},
  );
  const [toast, setToast] = useState<ToastState>(null);
  const [reminderCount, setReminderCount] = useState(0);
  const [reminderEngine, setReminderEngine] = useState<"web" | "native">("web");
  const [stepSource, setStepSource] = useState<{ source: string; templateTitle?: string } | null>(null);
  const [undoStack, setUndoStack] = useState<Array<{ id: string; label: string; createdAt: string }>>([]);
  const dataRef = useRef(data);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Carga inicial desde la capa de datos local.
  useEffect(() => {
    const loaded = localStore.load();
    dataRef.current = loaded;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- localStorage solo existe en el cliente: cargar en el montaje evita errores de hidratación
    setData(loaded);
    setReady(true);
  }, []);

  // La referencia y la persistencia se actualizan fuera del render.
  useEffect(() => {
    dataRef.current = data;
    if (ready) localStore.save(data);
  }, [data, ready]);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 20000);
    return () => clearInterval(timer);
  }, []);

  // Aplica las preferencias visuales al documento.
  const settings = data.settings;
  useEffect(() => {
    const root = document.documentElement;
    root.lang = "es";
    root.dataset.theme = settings.theme;
    root.dataset.font = settings.font;
    root.dataset.scale = settings.textScale;
    root.dataset.spacing = settings.spacing;
    root.dataset.intensity = settings.paletteIntensity;
    // El nivel de movimiento se fuerza a "off" si el sistema lo pide.
    const systemReduced =
      typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    root.dataset.motion = systemReduced ? "off" : settings.motion;
    root.dataset.density = settings.lowDemand ? "low" : "normal";
    root.dataset.ambient = settings.ambient ? "on" : "off";
  }, [settings]);

  // Idioma y formato de hora para todas las fechas y horas de la app.
  useEffect(() => {
    setActiveLocale(settings.language, settings.hourFormat);
    document.documentElement.lang = settings.language;
  }, [settings.language, settings.hourFormat]);

  // Plantillas propias disponibles para la coincidencia de pasos.
  useEffect(() => {
    setUserTemplates(data.settings.ownTemplates as Template[]);
  }, [data.settings.ownTemplates]);

  // Conexión de IA opcional: consulta la configuración actual sin depender del
  // render. Las referencias se actualizan en efectos, nunca durante el render.
  const dataRefForAi = useRef(data);
  const commitForAi = useRef<(updater: (current: PlannerData) => PlannerData) => void>(() => {});
  useEffect(() => {
    dataRefForAi.current = data;
  }, [data]);
  useEffect(() => {
    commitForAi.current = (updater) => {
      const next = updater(dataRefForAi.current);
      dataRefForAi.current = next;
      setData(next);
    };
  }, []);
  // La implementación remota de AIService se registra solo cuando hay
  // conexión activada y una clave guardada. En cualquier otro caso la interfaz
  // usa la implementación local y no aparece ningún aviso.
  useEffect(() => {
    const ai = dataRefForAi.current.settings.ai;
    if (!ai.enabled) {
      registerAIService(localAIService);
      return;
    }
    registerAIService(
      createRemoteAIService({
        config: () => ({
          enabled: dataRefForAi.current.settings.ai.enabled,
          provider: dataRefForAi.current.settings.ai.provider,
          model: dataRefForAi.current.settings.ai.model,
          baseUrl: dataRefForAi.current.settings.ai.baseUrl,
          key: dataRefForAi.current.settings.ai.key,
          features: dataRefForAi.current.settings.ai.features,
          preview: dataRefForAi.current.settings.ai.preview,
          dailyLimit: dataRefForAi.current.settings.ai.dailyLimit,
        }),
        usage: () => dataRefForAi.current.aiUsage,
        today: () => todayKey(),
        locale: () => dataRefForAi.current.settings.language,
        bumpUsage: () => {
          commitForAi.current((current) => {
            const date = todayKey();
            const count = current.aiUsage.date === date ? current.aiUsage.count : 0;
            return { ...current, aiUsage: { date, count: count + 1 } };
          });
        },
      }),
    );
  }, [data.settings.ai.enabled, data.settings.ai.provider, data.settings.ai.key]);



  // Recordatorios. Se reconstruyen desde los datos guardados al abrir la app y
  // cada vez que cambia algo que les afecta: un bloque editado, completado,
  // movido, añadido o quitado, o un ajuste de avisos. La firma resume solo los
  // campos relevantes para no reprogramar sin motivo.
  const reminderDate = todayKey(now);
  const reminderSignature = useMemo(
    () =>
      data.blocks
        .filter((block) => block.date === reminderDate)
        .map(
          (block) =>
            `${block.id}|${block.startTime}|${block.endTime}|${block.done ? 1 : 0}|${block.essential ? 1 : 0}|${
              block.reminders === false ? 0 : 1
            }|${block.label ?? ""}`,
        )
        .join(";"),
    [data.blocks, reminderDate],
  );
  // Lo que afecta a los avisos de rutinas: horarios, apoyos, pasos y el modo guiado en curso.
  const routineSignature = useMemo(
    () =>
      JSON.stringify([
        data.settings.preset,
        data.routines.map((routine) => [
          routine.id,
          routine.name,
          routine.schedule ?? null,
          routine.support ? [routine.support.preWarnMin, routine.support.startNudge, routine.support.stepCues, routine.support.tinyStart] : null,
          routine.steps.map((step) => [step.text, step.durationMin, step.order, step.optional ? 1 : 0]),
        ]),
        data.runs
          .filter((run) => !run.finishedAt && run.date === reminderDate)
          .map((run) => [run.id, run.stepIndex, run.stepStartedAt, run.pausedAt, run.pausedMs, run.minimal]),
      ]),
    [data.settings.preset, data.routines, data.runs, reminderDate],
  );
  useEffect(() => {
    if (!ready) return;
    let cancelled = false;
    // Pequeña espera para agrupar cambios seguidos (por ejemplo, reordenar).
    const timer = setTimeout(() => {
      if (!settings.inAppReminders) {
        void getReminderService()
          .cancelAll()
          .then(() => {
            if (!cancelled) setReminderCount(0);
          });
        return;
      }
      const current = dataRef.current;
      const routineReminders = buildRoutineReminders({
        routines: current.routines,
        blocks: current.blocks,
        runs: current.runs,
        preset: current.settings.preset,
      }).filter((item) => {
        // Las horas tranquilas también valen para las rutinas (salvo el modo guiado en curso).
        if (item.id.startsWith("run-") || !settings.quietHoursEnabled) return true;
        const at = new Date(item.fireAt);
        return !inQuietHours(at.getHours() * 60 + at.getMinutes(), settings.quietFrom, settings.quietTo);
      });
      void syncReminders(todayBlocks(dataRef.current, todayKey()), {
        warning10: settings.warning10,
        warning5: settings.warning5,
        warning2: settings.warning2,
        warning0: settings.warning0,
        // En modo de baja demanda solo avisan los bloques marcados como esenciales.
        essentialOnly: settings.essentialOnly || settings.lowDemand,
        quietHoursEnabled: settings.quietHoursEnabled,
        quietFrom: settings.quietFrom,
        quietTo: settings.quietTo,
        labelFor: (block) => blockLabel(dataRef.current, block),
      }, routineReminders).then((result) => {
        if (cancelled) return;
        setReminderCount(result.notifications + result.inAppCues);
        setReminderEngine(result.engine);
      });
    }, 400);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [
    ready,
    reminderSignature,
    routineSignature,
    settings.warning10,
    settings.warning5,
    settings.warning2,
    settings.warning0,
    settings.essentialOnly,
    settings.lowDemand,
    settings.quietHoursEnabled,
    settings.quietFrom,
    settings.quietTo,
    settings.inAppReminders,
  ]);

  // Modo ambiente: el tinte de fondo cambia por franja horaria, sin animación.
  useEffect(() => {
    if (!settings.ambient) return;
    const apply = () => {
      document.documentElement.dataset.daypart = daypart(new Date());
    };
    apply();
    const timer = setInterval(apply, 15 * 60 * 1000);
    return () => clearInterval(timer);
  }, [settings.ambient]);

  // El service worker se registra en <UpdateBanner /> (settings-sections.tsx).

  // La novedad es estable por programación: se calcula una vez por ciclo y no
  // durante el render (Date.now() no es una función pura de render).
  const [accent, setAccent] = useState("");
  useEffect(() => {
    if (!settings.novelty) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- Date.now() no puede ir en el render
      setAccent((current) => (current === "" ? current : ""));
      return;
    }
    const days = settings.noveltySchedule === "week" ? 7 : 30;
    setAccent(ACCENTS[Math.floor(Date.now() / days / 86400000) % ACCENTS.length]);
  }, [settings.novelty, settings.noveltySchedule]);

  useEffect(() => {
    if (!accent) {
      document.documentElement.style.removeProperty("--accent");
      return;
    }
    document.documentElement.style.setProperty("--accent", accent);
  }, [accent]);

  // Avisos internos que llegan desde el servicio de recordatorios.
  useEffect(() => {
    return onReminderCue((detail) => {
      showToastRefForCues.current(`${detail.title}: ${detail.body}`, { tone: "calm" });
    });
  }, []);

  const dismissToast = useCallback(() => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast(null);
  }, []);

  const showToast = useCallback(
    (message: string, options?: { undoLabel?: string; tone?: "normal" | "calm" }) => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
      setToast({
        id: Date.now(),
        message,
        actionLabel: options?.undoLabel ? "Deshacer" : undefined,
        tone: options?.tone ?? "normal",
      });
      toastTimer.current = setTimeout(() => setToast(null), options?.undoLabel ? 10000 : 5000);
    },
    [],
  );

  // El aviso interno necesita la versión más reciente de showToast.
  useEffect(() => {
    showToastRefForCues.current = showToast;
  }, [showToast]);



  const undoRef = useRef<UndoState>(null);
  const undoStackRef = useRef<UndoEntry[]>([]);

  const pushUndo = useCallback((label?: string) => {
    if (!label) return;
    const entry: UndoEntry = {
      id: newId(),
      label,
      snapshot: dataRef.current,
      createdAt: new Date().toISOString(),
    };
    // Se guardan solo los cambios recientes de esta sesión.
    undoStackRef.current = [entry, ...undoStackRef.current].slice(0, 12);
    undoRef.current = entry;
    setUndoState(entry);
    setUndoStack(undoStackRef.current.map((item) => ({ id: item.id, label: item.label, createdAt: item.createdAt })));
  }, []);

  const undoChange = useCallback(
    (id: string) => {
      const index = undoStackRef.current.findIndex((item) => item.id === id);
      if (index < 0) return;
      const entry = undoStackRef.current[index];
      setData(entry.snapshot);
      dataRef.current = entry.snapshot;
      undoStackRef.current = undoStackRef.current.slice(index + 1);
      undoRef.current = undoStackRef.current[0] ?? null;
      setUndoState(undoRef.current);
      setUndoStack(undoStackRef.current.map((item) => ({ id: item.id, label: item.label, createdAt: item.createdAt })));
      showToast("Cambio deshecho.", { tone: "calm" });
    },
    [showToast],
  );

  const undo = useCallback(() => {
    const state = undoRef.current;
    if (!state) return;
    setData(state.snapshot);
    dataRef.current = state.snapshot;
    undoRef.current = null;
    setUndoState(null);
    showToast("Cambio deshecho.", { tone: "calm" });
  }, [showToast]);

  // Aplicamos el cambio de forma síncrona sobre la referencia para que varias
  // acciones seguidas (crear tarea y dividirla en pasos) vean el estado nuevo.
  const commit = useCallback((updater: (current: PlannerData) => PlannerData) => {
    const next = updater(dataRef.current);
    dataRef.current = next;
    setData(next);
  }, []);

  const showToastRef = useRef<ToastState>(null);

  const logChange = useCallback(
    (what: string, why: string, blockId?: string) => {
      commit((current) => {
        const entry: ChangeLog = {
          id: newId(),
          date: todayKey(),
          blockId,
          what,
          why,
          createdAt: new Date().toISOString(),
        };
        return { ...current, changeLog: [entry, ...current.changeLog].slice(0, 30) };
      });
    },
    [commit],
  );

  const playCue = useCallback(
    (kind: "start" | "end" | "warn" = "end") => {
      const current = dataRef.current.settings;
      if (current.sounds && typeof window !== "undefined") {
        try {
          const Ctor = window.AudioContext;
          if (Ctor) {
            const ctx = new Ctor();
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.frequency.value = kind === "warn" ? 528 : kind === "end" ? 660 : 440;
            gain.gain.value = 0.0001;
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start();
            gain.gain.exponentialRampToValueAtTime(0.05, ctx.currentTime + 0.03);
            gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.6);
            osc.stop(ctx.currentTime + 0.65);
          }
        } catch {
          // El sonido es opcional.
        }
      }
      if (current.haptics && typeof navigator !== "undefined" && "vibrate" in navigator) {
        navigator.vibrate(kind === "warn" ? [80, 60, 80] : 60);
      }
    },
    [],
  );

  const updateSettings = useCallback(
    (patch: Partial<Settings>) => {
      commit((current) => ({ ...current, settings: { ...current.settings, ...patch } }));
    },
    [commit],
  );

  const applyPreset = useCallback(
    (preset: Exclude<Preset, "custom">) => {
      commit((current) => ({
        ...current,
        settings: { ...current.settings, ...presetSettings[preset], preset },
      }));
      showToast("Ajustes del perfil aplicados. Puedes cambiar cada opción.", { tone: "calm" });
    },
    [commit, showToast],
  );

  const setLowDemand = useCallback(
    (value: boolean) => {
      updateSettings({ lowDemand: value });
      showToast(value ? "Modo de baja demanda activado." : "Modo de baja demanda desactivado.", { tone: "calm" });
    },
    [updateSettings, showToast],
  );

  const nextSlot = useCallback((blocks: Block[]): { start: string; startMinutes: number } => {
    const today = todayKey();
    const todays = sortedBlocks(blocks.filter((block) => block.date === today));
    const startMinutes = todays.length > 0 ? hhmmToMinutes(todays[todays.length - 1].endTime) : 9 * 60;
    const safe = startMinutes > 21 * 60 ? 9 * 60 : startMinutes;
    return { start: minutesToHHMM(safe), startMinutes: safe };
  }, []);

  const addTask = useCallback(
    (input: TaskInput, options?: { schedule?: boolean; startTime?: string }) => {
      const id = newId();
      const task: Task = {
        id,
        title: input.title.trim(),
        notes: input.notes?.trim() || undefined,
        doneWhen: input.doneWhen.trim(),
        estimateMin: Math.max(5, Math.round(input.estimateMin)),
        estimateSource: input.estimateSource ?? "user",
        bufferAdded: false,
        status: input.status ?? "inbox",
        priority: input.priority ?? false,
        essential: input.essential ?? false,
        steps: [],
        createdAt: new Date().toISOString(),
      };
      commit((current) => {
        let blocks = current.blocks;
        if (options?.schedule) {
          const slot = nextSlot(current.blocks);
          const start = options.startTime ?? slot.start;
          const startMinutes = hhmmToMinutes(start);
          blocks = [
            ...current.blocks,
            {
              id: newId(),
              date: todayKey(),
              startTime: start,
              endTime: minutesToHHMM(startMinutes + task.estimateMin),
              type: "task",
              taskId: id,
              essential: task.essential,
              done: false,
            },
          ];
        }
        return {
          ...current,
          tasks: [...current.tasks, { ...task, status: options?.schedule ? "today" : task.status }],
          blocks,
        };
      });
      return id;
    },
    [commit, nextSlot],
  );

  const updateTask = useCallback(
    (id: string, patch: Partial<Task>) => {
      commit((current) => ({
        ...current,
        tasks: current.tasks.map((task) => (task.id === id ? { ...task, ...patch } : task)),
      }));
    },
    [commit],
  );

  const deleteTask = useCallback(
    (id: string) => {
      pushUndo("Eliminar tarea");
      commit((current) => ({
        ...current,
        tasks: current.tasks.filter((task) => task.id !== id),
        blocks: current.blocks.filter((block) => block.taskId !== id),
      }));
      showToast("Tarea eliminada.", { undoLabel: "Deshacer" });
    },
    [commit, pushUndo, showToast],
  );

  const setTaskStatus = useCallback(
    (id: string, status: TaskStatus) => {
      commit((current) => ({
        ...current,
        tasks: current.tasks.map((task) =>
          task.id === id
            ? {
                ...task,
                status,
                completedAt: status === "done" ? new Date().toISOString() : undefined,
              }
            : task,
        ),
      }));
    },
    [commit],
  );

  const setDoneToday = useCallback(
    (taskId: string, done: boolean) => {
      const currentData = dataRef.current;
      const task = currentData.tasks.find((item) => item.id === taskId);
      commit((current) => {
        const tasks = current.tasks.map((item) =>
          item.id === taskId
            ? { ...item, status: done ? ("done" as TaskStatus) : ("today" as TaskStatus), completedAt: done ? new Date().toISOString() : undefined }
            : item,
        );
        let progress = current.progress;
        if (done) {
          const key = todayKey();
          const existing = progress.find((entry) => entry.date === key);
          progress = existing
            ? progress.map((entry) =>
                entry.date === key ? { ...entry, completedCount: entry.completedCount + 1 } : entry,
              )
            : [...progress, { date: key, completedCount: 1 }];
        }
        return { ...current, tasks, progress };
      });
      if (done && currentData.settings.completionFeedback) {
        playCue("end");
        celebrate(document.querySelector(`[data-celebrate-id="${taskId}"]`) as HTMLElement | null, currentData.settings.motion);
        // Novedad: rota solo el mensaje, nunca la estructura.
        const noveltyIndex = Math.floor(
          Date.now() / (currentData.settings.noveltySchedule === "week" ? 7 : 30) / 86400000,
        );
        showToast(rewardMessageFor(currentData.settings, noveltyIndex, task?.title ?? "tarea"), { tone: "calm" });
      }
    },
    [commit, playCue, showToast],
  );

  const togglePriority = useCallback(
    (id: string) => {
      const currentData = dataRef.current;
      const task = currentData.tasks.find((item) => item.id === id);
      if (!task) return;
      if (!task.priority) {
        const count = currentData.tasks.filter((item) => item.priority && item.status !== "done").length;
        if (count >= MAX_PRIORITIES) {
          showToast(`Solo se pueden marcar ${MAX_PRIORITIES} prioridades por día.`, { tone: "calm" });
          return;
        }
      }
      updateTask(id, { priority: !task.priority });
      showToast(task.priority ? "Prioridad quitada." : "Marcada como prioridad.", { tone: "calm" });
    },
    [updateTask, showToast],
  );

  const toggleEssential = useCallback(
    (id: string) => {
      const task = dataRef.current.tasks.find((item) => item.id === id);
      if (!task) return;
      updateTask(id, { essential: !task.essential });
    },
    [updateTask],
  );

  const toggleBuffer = useCallback(
    (id: string) => {
      updateTask(id, { bufferAdded: !dataRef.current.tasks.find((item) => item.id === id)?.bufferAdded });
    },
    [updateTask],
  );

  const addStep = useCallback(
    (taskId: string, text: string, estimateMin = 5) => {
      if (!text.trim()) return;
      commit((current) => ({
        ...current,
        tasks: current.tasks.map((task) =>
          task.id === taskId
            ? {
                ...task,
                steps: [
                  ...task.steps,
                  { id: newId(), text: text.trim(), estimateMin, done: false, order: task.steps.length },
                ],
              }
            : task,
        ),
      }));
    },
    [commit],
  );

  const updateStep = useCallback(
    (taskId: string, stepId: string, patch: Partial<Step>) => {
      commit((current) => ({
        ...current,
        tasks: current.tasks.map((task) =>
          task.id === taskId
            ? { ...task, steps: task.steps.map((step) => (step.id === stepId ? { ...step, ...patch } : step)) }
            : task,
        ),
      }));
    },
    [commit],
  );

  const removeStep = useCallback(
    (taskId: string, stepId: string) => {
      updateStep(taskId, stepId, { done: false });
      commit((current) => ({
        ...current,
        tasks: current.tasks.map((task) =>
          task.id === taskId
            ? { ...task, steps: task.steps.filter((step) => step.id !== stepId) }
            : task,
        ),
      }));
    },
    [commit, updateStep],
  );

  const toggleStep = useCallback(
    (taskId: string, stepId: string) => {
      const task = dataRef.current.tasks.find((item) => item.id === taskId);
      const step = task?.steps.find((item) => item.id === stepId);
      if (!step) return;
      updateStep(taskId, stepId, { done: !step.done });
    },
    [updateStep],
  );

  const breakIntoSteps = useCallback(
    async (taskId: string, detail?: StepDetail) => {
      const task = dataRef.current.tasks.find((item) => item.id === taskId);
      if (!task) return 0;
      const level = detail ?? dataRef.current.settings.stepDetailDefault;
      // Toda la interfaz pasa por la interfaz AIService. Si la conexión remota
      // falla, el servicio devuelve plantillas locales y un mensaje literal.
      const breakdown = await getAIService().breakSteps({
        title: task.title,
        doneWhen: task.doneWhen,
        detail: level,
      });
      const generated = breakdown.value.steps;
      setStepSource({ source: breakdown.source, templateTitle: breakdown.templateTitle });
      const steps: Step[] = generated.map((step, index) => ({
        id: newId(),
        text: step.text,
        estimateMin: step.estimateMin,
        done: false,
        order: index,
      }));
      updateTask(taskId, { steps });
      if (breakdown.notice) showToast(breakdown.notice, { tone: "calm" });
      else showToast(`Pasos creados: ${steps.length}. El primero dura menos de 2 minutos.`, { tone: "calm" });
      return steps.length;
    },
    [updateTask, showToast],
  );

  /** "Simplificar más": sustituye el paso por pasos más pequeños. */
  const splitStep = useCallback(
    (taskId: string, stepId: string) => {
      const task = dataRef.current.tasks.find((item) => item.id === taskId);
      const step = task?.steps.find((item) => item.id === stepId);
      if (!task || !step) return;
      const pieces = splitStepIntoSmaller(step.text);
      const index = task.steps.findIndex((item) => item.id === stepId);
      const each = Math.max(1, Math.round(step.estimateMin / pieces.length));
      const rebuilt: Step[] = [
        ...task.steps.slice(0, index),
        ...pieces.map((text, offset) => ({
          id: newId(),
          text,
          estimateMin: offset === 0 ? 1 : each,
          done: false,
          order: index + offset,
        })),
        ...task.steps.slice(index + 1),
      ].map((item, order) => ({ ...item, order }));
      updateTask(taskId, { steps: rebuilt });
      showToast(`Paso dividido en ${pieces.length} pasos más pequeños.`, { tone: "calm" });
    },
    [updateTask, showToast],
  );

  const simplifyStep = useCallback(
    (taskId: string, stepId: string) => {
      splitStep(taskId, stepId);
    },
    [splitStep],
  );

  const addCapture = useCallback(
    (text: string) => {
      if (!text.trim()) return;
      const capture: Capture = {
        id: newId(),
        text: text.trim(),
        createdAt: new Date().toISOString(),
        processed: false,
      };
      commit((current) => ({ ...current, captures: [capture, ...current.captures] }));
      showToast("Guardado en la bandeja de entrada.", { tone: "calm" });
    },
    [commit, showToast],
  );

  const removeCapture = useCallback(
    (id: string) => {
      pushUndo("Borrar nota");
      commit((current) => ({ ...current, captures: current.captures.filter((item) => item.id !== id) }));
      showToast("Nota borrada.", { undoLabel: "Deshacer" });
    },
    [commit, pushUndo, showToast],
  );

  const markCaptureProcessed = useCallback(
    (id: string) => {
      commit((current) => ({
        ...current,
        captures: current.captures.map((item) => (item.id === id ? { ...item, processed: true } : item)),
      }));
    },
    [commit],
  );

  const addBlock = useCallback(
    (input: NewBlockInput) => {
      const start = input.startTime ?? nextSlot(dataRef.current.blocks).start;
      const duration =
        input.durationMin ??
        (input.taskId
          ? dataRef.current.tasks.find((task) => task.id === input.taskId)?.estimateMin ?? 25
          : 20);
      const block: Block = {
        id: newId(),
        date: todayKey(),
        startTime: start,
        endTime: minutesToHHMM(hhmmToMinutes(start) + duration),
        type: input.type,
        label: input.label,
        taskId: input.taskId,
        routineId: input.routineId,
        essential: input.essential ?? false,
        done: false,
      };
      commit((current) => ({ ...current, blocks: [...current.blocks, block] }));
    },
    [commit, nextSlot],
  );

  const updateBlock = useCallback(
    (id: string, patch: Partial<Block>) => {
      commit((current) => ({
        ...current,
        blocks: current.blocks.map((block) => (block.id === id ? { ...block, ...patch } : block)),
      }));
    },
    [commit],
  );

  const removeBlock = useCallback(
    (id: string) => {
      pushUndo("Quitar bloque");
      commit((current) => ({ ...current, blocks: current.blocks.filter((block) => block.id !== id) }));
      showToast("Bloque quitado del día.", { undoLabel: "Deshacer" });
    },
    [commit, pushUndo, showToast],
  );

  const moveBlock = useCallback(
    (id: string, direction: -1 | 1) => {
      const current = dataRef.current;
      const today = todayKey();
      const todays = sortedBlocks(current.blocks.filter((block) => block.date === today));
      const index = todays.findIndex((block) => block.id === id);
      const target = index + direction;
      if (index < 0 || target < 0 || target >= todays.length) return;
      pushUndo("Mover bloque");
      const swapped = [...todays];
      const item = swapped[index];
      swapped[index] = swapped[target];
      swapped[target] = item;
      const retimed = retimeBlocks(swapped, hhmmToMinutes(todays[0].startTime));
      const others = current.blocks.filter((block) => block.date !== today);
      commit((state) => ({ ...state, blocks: [...others, ...retimed] }));
      const moved = retimed.find((block) => block.id === id);
      const label = moved?.label ?? current.tasks.find((task) => task.id === moved?.taskId)?.title ?? "Bloque";
      logChange(
        `«${label}» ahora empieza a las ${moved?.startTime ?? "--:--"}. Las horas siguientes se han ajustado para que no se solapen.`,
        "Lo has movido tú. La app no cambia nada sin avisarte.",
        id,
      );
      showToast("Bloque movido. Horas ajustadas.", { undoLabel: "Deshacer" });
    },
    [commit, logChange, pushUndo, showToast],
  );

  const reorderBlocks = useCallback(
    (draggedId: string, targetId: string) => {
      if (draggedId === targetId) return;
      const current = dataRef.current;
      const today = todayKey();
      const todays = sortedBlocks(current.blocks.filter((block) => block.date === today));
      const from = todays.findIndex((block) => block.id === draggedId);
      const to = todays.findIndex((block) => block.id === targetId);
      if (from < 0 || to < 0) return;
      pushUndo("Reordenar bloques");
      const next = [...todays];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      const retimed = retimeBlocks(next, hhmmToMinutes(todays[0].startTime));
      const others = current.blocks.filter((block) => block.date !== today);
      commit((state) => ({ ...state, blocks: [...others, ...retimed] }));
      const placed = retimed.find((block) => block.id === draggedId);
      const label = placed?.label ?? current.tasks.find((task) => task.id === placed?.taskId)?.title ?? "Bloque";
      logChange(
        `«${label}» ahora empieza a las ${placed?.startTime ?? "--:--"}. Los demás bloques se han recolocado para que no se solapen.`,
        "Lo has movido tú. Puedes deshacerlo.",
        draggedId,
      );
      showToast("Bloque movido. Horas ajustadas.", { undoLabel: "Deshacer" });
    },
    [commit, logChange, pushUndo, showToast],
  );

  const reduceToTwoMinutes = useCallback(
    (blockId: string) => {
      const current = dataRef.current;
      const block = current.blocks.find((item) => item.id === blockId);
      if (!block) return;
      pushUndo("Versión de 2 minutos");
      const start = hhmmToMinutes(block.startTime);
      commit((state) => ({
        ...state,
        blocks: state.blocks.map((item) =>
          item.id === blockId ? { ...item, endTime: minutesToHHMM(start + 2) } : item,
        ),
        tasks: state.tasks.map((task) =>
          task.id === block.taskId ? { ...task, estimateMin: 2, estimateSource: "user" } : task,
        ),
      }));
      logChange(
        "He reducido el bloque actual a 2 minutos. El resto de la tarea ya no está en el día de hoy.",
        "Has pedido una versión más corta. Puedes deshacerlo.",
        blockId,
      );
      showToast("Bloque reducido a 2 minutos.", { undoLabel: "Deshacer" });
    },
    [commit, logChange, pushUndo, showToast],
  );

  const moveBlockToLater = useCallback(
    (blockId: string) => {
      const current = dataRef.current;
      const block = current.blocks.find((item) => item.id === blockId);
      if (!block) return;
      pushUndo("Mover a Más tarde");
      commit((state) => ({
        ...state,
        blocks: state.blocks.filter((item) => item.id !== blockId),
        tasks: state.tasks.map((task) =>
          task.id === block.taskId && task.status !== "done" ? { ...task, status: "later" as TaskStatus } : task,
        ),
      }));
      const label = block.label ?? current.tasks.find((task) => task.id === block.taskId)?.title ?? "El bloque";
      logChange(
        `«${label}» se ha movido a Más tarde. Hoy queda libre.`,
        "Has elegido moverlo. No cuenta como algo fallado.",
        blockId,
      );
      showToast("Movido a Más tarde.", { undoLabel: "Deshacer" });
    },
    [commit, logChange, pushUndo, showToast],
  );

  const completeBlock = useCallback(
    (id: string) => {
      const current = dataRef.current;
      const block = current.blocks.find((item) => item.id === id);
      if (!block) return;
      updateBlock(id, { done: true });
      if (block.taskId) setDoneToday(block.taskId, true);
      else if (current.settings.completionFeedback) {
        playCue("end");
        showToast("Bloque terminado.", { tone: "calm" });
      }
    },
    [updateBlock, setDoneToday, playCue, showToast],
  );

  const finishDay = useCallback(() => {
    const current = dataRef.current;
    const today = todayKey();
    const pending = current.blocks.filter((block) => block.date === today && !block.done);
    if (pending.length === 0) {
      showToast("No queda nada pendiente hoy.", { tone: "calm" });
      return;
    }
    pushUndo("Cerrar el día");
    commit((state) => ({
      ...state,
      blocks: state.blocks.filter((block) => !(block.date === today && !block.done)),
      tasks: state.tasks.map((task) =>
        pending.some((block) => block.taskId === task.id) && task.status !== "done"
          ? { ...task, status: "later" as TaskStatus }
          : task,
      ),
    }));
    logChange(
      `${pending.length} bloques sin terminar se han movido a Más tarde. El día queda cerrado.`,
      "Has cerrado el día tú. No se pierde nada y no cuenta como algo fallado.",
    );
    showToast("Día cerrado. Lo pendiente está en Más tarde.", { undoLabel: "Deshacer" });
  }, [commit, logChange, pushUndo, showToast]);

  const startBlock = useCallback(
    (id: string) => {
      const current = dataRef.current;
      const block = current.blocks.find((item) => item.id === id);
      if (!block) return;
      if (block.taskId) setTaskStatus(block.taskId, "doing");
      playCue("start");
      showToast("Bloque iniciado. Puedes parar cuando quieras.", { tone: "calm" });
    },
    [setTaskStatus, playCue, showToast],
  );

  const addRoutine = useCallback(
    (input: {
      name: string;
      icon: string;
      color: string;
      steps: Array<{ text: string; durationMin: number; optional?: boolean; note?: string }>;
      schedule?: Routine["schedule"];
      support?: Routine["support"];
    }) => {
      if (!input.name.trim()) return undefined;
      const routine: Routine = {
        id: newId(),
        name: input.name.trim(),
        icon: input.icon,
        color: input.color,
        steps: input.steps
          .filter((step) => step.text.trim())
          .map((step, index) => ({
            id: newId(),
            text: step.text.trim(),
            durationMin: Math.max(1, Math.round(step.durationMin || 1)),
            order: index,
            ...(step.optional ? { optional: true } : {}),
            ...(step.note?.trim() ? { note: step.note.trim() } : {}),
          })),
        ...(input.schedule ? { schedule: input.schedule } : {}),
        ...(input.support ? { support: input.support } : {}),
      };
      commit((current) => ({ ...current, routines: [...current.routines, routine] }));
      showToast("Rutina creada.", { tone: "calm" });
      return routine.id;
    },
    [commit, showToast],
  );

  const updateRoutine = useCallback(
    (id: string, patch: Partial<Omit<Routine, "steps">>) => {
      commit((current) => ({
        ...current,
        routines: current.routines.map((routine) => (routine.id === id ? { ...routine, ...patch } : routine)),
      }));
    },
    [commit],
  );

  const deleteRoutine = useCallback(
    (id: string) => {
      pushUndo("Eliminar rutina");
      commit((current) => ({ ...current, routines: current.routines.filter((routine) => routine.id !== id) }));
      showToast("Rutina eliminada.", { undoLabel: "Deshacer" });
    },
    [commit, pushUndo, showToast],
  );

  const addRoutineStep = useCallback(
    (routineId: string, text: string, durationMin: number) => {
      if (!text.trim()) return;
      commit((current) => ({
        ...current,
        routines: current.routines.map((routine) =>
          routine.id === routineId
            ? {
                ...routine,
                steps: [
                  ...routine.steps,
                  {
                    id: newId(),
                    text: text.trim(),
                    durationMin: Math.max(1, Math.round(durationMin)),
                    order: routine.steps.length,
                  },
                ],
              }
            : routine,
        ),
      }));
    },
    [commit],
  );

  const updateRoutineStep = useCallback(
    (routineId: string, stepId: string, patch: Partial<RoutineStep>) => {
      commit((current) => ({
        ...current,
        routines: current.routines.map((routine) =>
          routine.id === routineId
            ? {
                ...routine,
                steps: routine.steps.map((step) => (step.id === stepId ? { ...step, ...patch } : step)),
              }
            : routine,
        ),
      }));
    },
    [commit],
  );

  const removeRoutineStep = useCallback(
    (routineId: string, stepId: string) => {
      commit((current) => ({
        ...current,
        routines: current.routines.map((routine) =>
          routine.id === routineId
            ? { ...routine, steps: routine.steps.filter((step) => step.id !== stepId) }
            : routine,
        ),
      }));
    },
    [commit],
  );

  const moveRoutineStep = useCallback(
    (routineId: string, stepId: string, direction: -1 | 1) => {
      commit((current) => ({
        ...current,
        routines: current.routines.map((routine) => {
          if (routine.id !== routineId) return routine;
          const steps = [...routine.steps];
          const index = steps.findIndex((step) => step.id === stepId);
          const target = index + direction;
          if (index < 0 || target < 0 || target >= steps.length) return routine;
          const item = steps[index];
          steps[index] = steps[target];
          steps[target] = item;
          return { ...routine, steps: steps.map((step, order) => ({ ...step, order })) };
        }),
      }));
    },
    [commit],
  );

  /**
   * Crea la tarea y el bloque de una rutina para hoy (sin guardar).
   * `chosenStart` puede ser "HH:MM", "now" o nada (primer hueco libre).
   */
  const buildRoutineBlock = useCallback(
    (routine: Routine, current: PlannerData, chosenStart?: string, minimal = false) => {
      const support = supportFor(routine, current.settings.preset);
      const steps = activeSteps(routine, minimal);
      const total = totalMinutes(steps, support.bufferMin);
      const taskId = newId();
      const nowDate = new Date();
      const nowMinutes = nowDate.getHours() * 60 + nowDate.getMinutes();
      const start =
        chosenStart === "now"
          ? { start: minutesToHHMM(nowMinutes), startMinutes: nowMinutes }
          : chosenStart
            ? { start: chosenStart, startMinutes: hhmmToMinutes(chosenStart) }
            : nextSlot(current.blocks);
      const task: Task = {
        id: taskId,
        title: `Rutina: ${routine.name}`,
        doneWhen: `Todos los pasos de «${routine.name}» están hechos.`,
        estimateMin: Math.max(5, total),
        estimateSource: "user",
        bufferAdded: false,
        status: "today",
        priority: false,
        essential: false,
        createdAt: nowDate.toISOString(),
        steps: steps.map((step, index) => ({
          id: newId(),
          text: step.text,
          estimateMin: step.durationMin,
          done: false,
          order: index,
        })),
      };
      const block: Block = {
        id: newId(),
        date: todayKey(),
        startTime: start.start,
        endTime: minutesToHHMM(Math.min(start.startMinutes + task.estimateMin, 24 * 60 - 1)),
        type: "routine",
        label: `Rutina: ${routine.name}`,
        taskId,
        routineId: routine.id,
        essential: false,
        done: false,
      };
      return { task, block, start: start.start };
    },
    [nextSlot],
  );

  const startRoutineAt = useCallback(
    (routineId: string, chosenStart?: string) => {
      const current = dataRef.current;
      const routine = current.routines.find((item) => item.id === routineId);
      if (!routine) return undefined;
      const { task, block, start } = buildRoutineBlock(routine, current, chosenStart);
      pushUndo("Añadir rutina al día");
      commit((state) => ({ ...state, tasks: [...state.tasks, task], blocks: [...state.blocks, block] }));
      logChange(
        `Rutina «${routine.name}» añadida al día a las ${start}.`,
        "La has iniciado tú. Puedes moverla o quitarla cuando quieras.",
        block.id,
      );
      showToast("Rutina añadida al día de hoy.", { undoLabel: "Deshacer" });
      return block.id;
    },
    [commit, logChange, buildRoutineBlock, showToast, pushUndo],
  );

  /* ---------------------- Rutinas en modo guiado ---------------------- */

  const startRun = useCallback(
    (routineId: string, options?: { blockId?: string; minimal?: boolean }) => {
      const current = dataRef.current;
      const routine = current.routines.find((item) => item.id === routineId);
      if (!routine) return undefined;
      const existing = activeRunToday(current.runs, routineId);
      if (existing) return existing.id;
      const today = todayKey();
      // La rutina tiene que estar en Hoy: se usa su bloque o se crea uno que empieza ahora.
      let blockId =
        options?.blockId ??
        current.blocks.find((block) => block.routineId === routineId && block.date === today && !block.done)?.id;
      let extra: { task: Task; block: Block } | null = null;
      if (!blockId) {
        const built = buildRoutineBlock(routine, current, "now", options?.minimal);
        extra = { task: built.task, block: built.block };
        blockId = built.block.id;
      }
      const nowIso = new Date().toISOString();
      const run: RoutineRun = {
        id: newId(),
        routineId,
        blockId,
        date: today,
        startedAt: nowIso,
        stepIndex: 0,
        stepStartedAt: nowIso,
        pausedAt: null,
        pausedMs: 0,
        done: [],
        skipped: [],
        minimal: Boolean(options?.minimal),
        finishedAt: null,
      };
      commit((state) => ({
        ...state,
        tasks: extra ? [...state.tasks, extra.task] : state.tasks,
        blocks: extra ? [...state.blocks, extra.block] : state.blocks,
        // Solo se guardan los progresos de los últimos días.
        runs: [run, ...state.runs.filter((item) => item.date >= dateDaysAgo(7))].slice(0, 40),
      }));
      const block = dataRef.current.blocks.find((item) => item.id === blockId);
      if (block?.taskId) setTaskStatus(block.taskId, "doing");
      playCue("start");
      return run.id;
    },
    [commit, buildRoutineBlock, setTaskStatus, playCue],
  );

  const updateRun = useCallback(
    (runId: string, patch: Partial<RoutineRun>) => {
      commit((state) => ({
        ...state,
        runs: state.runs.map((run) => (run.id === runId ? { ...run, ...patch } : run)),
      }));
    },
    [commit],
  );

  const finishRun = useCallback(
    (runId: string) => {
      const run = dataRef.current.runs.find((item) => item.id === runId);
      if (!run || run.finishedAt) return;
      updateRun(runId, { finishedAt: new Date().toISOString(), pausedAt: null });
      if (run.blockId) {
        const block = dataRef.current.blocks.find((item) => item.id === run.blockId);
        if (block && !block.done) completeBlock(block.id);
      }
    },
    [updateRun, completeBlock],
  );

  const abandonRun = useCallback(
    (runId: string) => {
      // Sin penalización: se quita el progreso y la rutina sigue en Hoy.
      commit((state) => ({ ...state, runs: state.runs.filter((run) => run.id !== runId) }));
      showToast("Rutina parada. Sigue en Hoy por si quieres retomarla.", { tone: "calm" });
    },
    [commit, showToast],
  );

  /* ------------------------------ Asistente ------------------------------ */

  const applyAssistantActions = useCallback(
    (actions: AssistantAction[]) => {
      if (!actions.length) return null;
      pushUndo(actions.length === 1 ? "Cambio del asistente" : "Cambios del asistente");
      const why = "Lo propuso el asistente y lo aceptaste.";
      let route: string | null = null;
      for (const action of actions) {
        const title = describeAction(action, dataRef.current).title;
        if (action.type === "complete_block") {
          completeBlock(action.blockId);
        } else if (action.type === "start_routine") {
          const runId = startRun(action.routineId, { minimal: action.minimal });
          if (runId) route = `/routine-run?run=${runId}`;
        } else if (action.type === "low_demand") {
          updateSettings({ lowDemand: action.on });
        } else if (action.type === "open") {
          route = { now: "/now", today: "/today", capture: "/capture", routines: "/routines", settings: "/settings", checkin: "/checkin", focus: "/focus", review: "/review" }[action.screen];
          continue;
        } else {
          commit((current) => applyDataAction(current, action).data);
        }
        logChange(action.why ? `${title}. Motivo: ${action.why}` : title, why);
      }
      showToast(actions.length === 1 ? "Hecho. Puedes deshacerlo." : `${actions.length} cambios hechos. Puedes deshacerlos.`, { undoLabel: "Deshacer" });
      return route;
    },
    [pushUndo, completeBlock, startRun, updateSettings, commit, logChange, showToast],
  );

  const bumpAiUsage = useCallback(() => {
    commit((current) => {
      const date = todayKey();
      const count = current.aiUsage.date === date ? current.aiUsage.count : 0;
      return { ...current, aiUsage: { date, count: count + 1 } };
    });
  }, [commit]);

  const startRoutine = useCallback(
    (routineId: string) => {
      startRoutineAt(routineId);
    },
    [startRoutineAt],
  );

  // Rutinas que se repiten: si la persona lo ha pedido, entran solas en Hoy a su hora.
  // Una sola vez por día y rutina; si se quita el bloque, no vuelve a aparecer ese día.
  const autoAddDay = todayKey(now);
  useEffect(() => {
    if (!ready) return;
    const current = dataRef.current;
    const pending = current.routines.filter(
      (routine) =>
        routine.schedule?.enabled &&
        routine.schedule.autoAdd &&
        isScheduledOn(routine, new Date()) &&
        !current.routineAutoAdded.includes(`${autoAddDay}|${routine.id}`) &&
        !current.blocks.some((block) => block.routineId === routine.id && block.date === autoAddDay),
    );
    if (!pending.length) return;
    let state = current;
    for (const routine of pending) {
      const { task, block } = buildRoutineBlock(routine, state, routine.schedule!.time);
      state = { ...state, tasks: [...state.tasks, task], blocks: [...state.blocks, block] };
    }
    const marks = pending.map((routine) => `${autoAddDay}|${routine.id}`);
    commit((latest) => ({
      ...latest,
      tasks: [...latest.tasks, ...state.tasks.slice(current.tasks.length)],
      blocks: [...latest.blocks, ...state.blocks.slice(current.blocks.length)],
      routineAutoAdded: [...marks, ...latest.routineAutoAdded.filter((key) => key >= dateDaysAgo(14))].slice(0, 200),
    }));
  }, [ready, autoAddDay, data.routines, buildRoutineBlock, commit]);

  /** Una sola cosa que ha ido bien, guardada en la revisión del día. */
  const saveGoodThing = useCallback(
    (text: string) => {
      const value = text.trim();
      if (!value) return;
      const date = todayKey();
      commit((current) => {
        const rest = current.reviews.filter((item) => item.date !== date);
        return {
          ...current,
          reviews: [
            ...rest,
            { id: newId(), date, goodThing: value, createdAt: new Date().toISOString() },
          ],
        };
      });
      showToast("Anotado. Queda guardado para hoy.", { tone: "calm" });
    },
    [commit, showToast],
  );

  /** Marca la visita guiada como vista para que no se vuelva a mostrar. */
  const completeOnboarding = useCallback(() => {
    commit((current) => ({
      ...current,
      settings: { ...current.settings, onboardingDone: true },
    }));
  }, [commit]);

  const saveCheckin = useCallback(
    (input: { energy: Level; sensory: Level; mood?: string }) => {
      const checkin: CheckIn = {
        id: newId(),
        date: todayKey(),
        energy: input.energy,
        sensory: input.sensory,
        mood: input.mood,
        createdAt: new Date().toISOString(),
      };
      commit((current) => ({
        ...current,
        checkins: [...current.checkins.filter((item) => item.date !== checkin.date), checkin],
      }));
      showToast("Registro guardado. Puedes cambiar el día cuando quieras.", { tone: "calm" });
    },
    [commit, showToast],
  );

  const exportData = useCallback(() => {
    const current = dataRef.current;
    // La clave de IA solo se incluye si el usuario lo marca expresamente.
    const safeSettings = current.settings.ai.keyInExport
      ? current.settings
      : { ...current.settings, ai: { ...current.settings.ai, key: "" } };
    const payload = JSON.stringify({ ...current, settings: safeSettings }, null, 2);
    void saveTextFile(`nowly-datos-${todayKey()}.json`, payload, { shareTitle: "Copia de seguridad de Nowly" }).then(
      (result) => {
        if (result === "downloaded") showToast("Copia de seguridad descargada.", { tone: "calm" });
        else if (result === "shared") showToast("Copia de seguridad lista.", { tone: "calm" });
        else if (result === "failed") showToast("No se ha podido guardar la copia. Inténtalo otra vez.");
      },
    );
  }, [showToast]);

  const importData = useCallback(
    (raw: string) => {
      const imported = parseImported(raw);
      if (!imported) {
        showToast("El archivo no tiene el formato esperado.", { tone: "calm" });
        return false;
      }
      pushUndo("Importar datos");
      commit(() => imported);
      showToast("Datos importados.", { undoLabel: "Deshacer" });
      return true;
    },
    [commit, pushUndo, showToast],
  );

  const clearAll = useCallback(() => {
    pushUndo("Borrar todos los datos");
    const empty: PlannerData = {
      version: 1,
      settings: dataRef.current.settings,
      tasks: [],
      routines: [],
      blocks: [],
      checkins: [],
      captures: [],
      progress: [],
      reviews: [],
      changeLog: [],
      aiUsage: { date: todayKey(), count: 0 },
      runs: [],
      routineAutoAdded: [],
    };
    commit(() => empty);
    showToast("Todos los datos borrados.", { undoLabel: "Deshacer" });
  }, [commit, pushUndo, showToast]);

  const resetDemo = useCallback(() => {
    pushUndo("Restaurar ejemplo");
    const seed = createSeedData();
    commit(() => seed);
    showToast("Día de ejemplo restaurado.", { undoLabel: "Deshacer" });
  }, [commit, pushUndo, showToast]);

  const value: PlannerContext = {
    ready,
    data,
    settings,
    now,
    today: todayKey(now),
    undoLabel: undoState?.label ?? null,
    toast,
    accent,
    showToast,
    dismissToast,
    undo,
    updateSettings,
    applyPreset,
    setLowDemand,
    addTask,
    updateTask,
    deleteTask,
    setTaskStatus,
    togglePriority,
    toggleEssential,
    toggleBuffer,
    addStep,
    updateStep,
    removeStep,
    toggleStep,
    breakIntoSteps,
    simplifyStep,
    addCapture,
    removeCapture,
    markCaptureProcessed,
    addBlock,
    updateBlock,
    removeBlock,
    moveBlock,
    reorderBlocks,
    reduceToTwoMinutes,
    moveBlockToLater,
    completeBlock,
    finishDay,
    startBlock,
    addRoutine,
    updateRoutine,
    deleteRoutine,
    addRoutineStep,
    updateRoutineStep,
    removeRoutineStep,
    moveRoutineStep,
    startRoutine,
    saveCheckin,
    saveGoodThing,
    completeOnboarding,
    logChange,
    setDoneToday,
    exportData,
    importData,
    clearAll,
    resetDemo,
    playCue,
    t: createTranslator(settings.language),
    locale: settings.language,
    stepSource,
    splitStep,
    startRoutineAt,
    startRun,
    updateRun,
    finishRun,
    abandonRun,
    applyAssistantActions,
    bumpAiUsage,
    undoStack,
    undoChange,
    reminderCount,
    reminderEngine,
    saveTemplate: (template: Template) => {
      const cleaned: Template = {
        ...template,
        title: template.title.trim() || "Plantilla sin título",
        doneWhen: template.doneWhen.trim() || "La tarea está hecha.",
        own: true,
        steps: {
          broad: template.steps.broad.filter((step) => step.trim()),
          medium: template.steps.medium.filter((step) => step.trim()),
          tiny: template.steps.tiny.filter((step) => step.trim()),
        },
      };
      commit((current) => {
        const list = [...current.settings.ownTemplates];
        const index = list.findIndex((item) => item.id === cleaned.id);
        if (index >= 0) list[index] = cleaned;
        else list.push(cleaned);
        return { ...current, settings: { ...current.settings, ownTemplates: list } };
      });
      showToast("Plantilla guardada en Mis plantillas.", { tone: "calm" });
    },
    deleteTemplate: (id: string) => {
      commit((current) => ({
        ...current,
        settings: { ...current.settings, ownTemplates: current.settings.ownTemplates.filter((item) => item.id !== id) },
      }));
      showToast("Plantilla eliminada.", { undoLabel: "Deshacer" });
    },
    importTemplates: (raw: string) => {
      const parsed = parseTemplates(raw);
      if (!parsed) {
        showToast("El archivo de plantillas no tiene el formato esperado.", { tone: "calm" });
        return false;
      }
      pushUndo("Importar plantillas");
      commit((current) => ({
        ...current,
        settings: {
          ...current.settings,
          ownTemplates: [...current.settings.ownTemplates, ...(parsed as Template[])],
        },
      }));
      showToast("Plantillas importadas.", { undoLabel: "Deshacer" });
      return true;
    },
    exportTemplates: () => {
      const payload = JSON.stringify({ templates: getTemplates() }, null, 2);
      void saveTextFile("nowly-plantillas.json", payload, { shareTitle: "Plantillas de Nowly" }).then((result) => {
        if (result === "downloaded" || result === "shared") showToast("Plantillas guardadas.", { tone: "calm" });
        else if (result === "failed") showToast("No se han podido guardar las plantillas.");
      });
    },
  };

  return <Context.Provider value={value}>{children}</Context.Provider>;
}

/* ------------------------- selectores de día ------------------------- */

export function todayBlocks(data: PlannerData, date: string): Block[] {
  return sortedBlocks(data.blocks.filter((block) => block.date === date));
}

export function blockLabel(data: PlannerData, block: Block): string {
  if (block.label) return block.label;
  if (block.taskId) {
    const task = data.tasks.find((item) => item.id === block.taskId);
    if (task) return task.title;
  }
  const labels: Record<BlockType, string> = {
    task: "Tarea",
    routine: "Rutina",
    rest: "Descanso",
    buffer: "Tiempo libre",
  };
  return labels[block.type];
}

export function currentBlock(
  data: PlannerData,
  date: string,
  now: Date,
): { block: Block | null; state: "now" | "next" | "none" } {
  const minutes = now.getHours() * 60 + now.getMinutes();
  const blocks = todayBlocks(data, date);
  const pending = blocks.filter((block) => !block.done);
  const active = pending.find((block) => {
    const task = block.taskId ? data.tasks.find((item) => item.id === block.taskId) : undefined;
    const start = hhmmToMinutes(block.startTime);
    const end = hhmmToMinutes(block.endTime);
    return (task?.status === "doing" || (minutes >= start && minutes < end));
  });
  if (active) return { block: active, state: "now" };
  const upcoming = pending
    .filter((block) => hhmmToMinutes(block.startTime) > minutes)
    .sort((a, b) => a.startTime.localeCompare(b.startTime))[0];
  if (upcoming) return { block: upcoming, state: "next" };
  const firstPending = pending[0];
  if (firstPending) return { block: firstPending, state: "next" };
  return { block: null, state: "none" };
}

export function nextAfter(data: PlannerData, date: string, blockId?: string): Block | null {
  const blocks = todayBlocks(data, date);
  if (blocks.length === 0) return null;
  if (!blockId) return blocks.find((block) => !block.done) ?? null;
  const currentIndex = blocks.findIndex((block) => block.id === blockId);
  return blocks.slice(currentIndex + 1).find((block) => !block.done) ?? null;
}

export function blockEstimate(data: PlannerData, block: Block): number {
  if (block.taskId) {
    const task = data.tasks.find((item) => item.id === block.taskId);
    if (task) return task.bufferAdded ? Math.round(task.estimateMin * 1.25) : task.estimateMin;
  }
  return Math.max(5, hhmmToMinutes(block.endTime) - hhmmToMinutes(block.startTime));
}

export function doneToday(data: PlannerData, date: string): Task[] {
  return data.tasks.filter((task) => {
    if (task.status !== "done") return false;
    return todayBlocks(data, date).some((block) => block.taskId === task.id && block.done);
  });
}
