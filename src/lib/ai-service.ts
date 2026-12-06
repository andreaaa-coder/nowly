// ============================================================
// AIService: única interfaz de las funciones de apoyo.
//   - breakSteps        → divide una tarea en pasos
//   - compileBrainDump  → separa el texto de la bandeja en candidatas
//   - estimateTime      → sugiere una duración
// La implementación por defecto es local (plantillas y reglas de verbos) y no
// hace ninguna llamada de red. La interfaz de usuario llama siempre a
// getAIService() y nunca a una implementación concreta, de modo que una
// conexión externa se pueda añadir después sin tocar la UI.
// ============================================================

import { buildLocalSteps, matchTemplate, stepsFromTemplate, type StepSource } from "@/lib/templates";
import type { StepDetail } from "@/lib/model";
import type { ToneReading } from "@/lib/assist";

export type { ToneReading };

export type GeneratedStep = { text: string; estimateMin: number; order: number };

export type StepBreakdown = {
  steps: GeneratedStep[];
  source: StepSource;
  /** Nombre de la plantilla cuando los pasos vienen de una plantilla. */
  templateTitle?: string;
  templateId?: string;
};

export type TaskCandidate = {
  id: string;
  title: string;
  estimateMin: number;
  doneWhen: string;
  /** Texto original del que salió la candidata. */
  raw: string;
};

export type TimeEstimate = {
  estimateMin: number;
  source: "user" | "suggested";
  matchedTemplateTitle?: string;
  matchedTemplateId?: string;
};

/**
 * Todas las funciones devuelven el resultado junto con su origen y, si la
 * conexión remota ha fallado, un mensaje literal que la pantalla puede mostrar.
 */
export type AIServiceResult<T> = {
  value: T;
  source: StepSource | "remote" | "local";
  templateTitle?: string;
  templateId?: string;
  /** Mensaje literal cuando se ha vuelto a la implementación local. */
  notice?: string;
  /** Texto exacto que se enviaría al proveedor, si la vista previa está activa. */
  preview?: string;
};

export type AIService = {
  /** Nombre visible de la implementación activa. */
  name: string;
  /** Indica si esta implementación puede llamar a un proveedor externo. */
  remote: boolean;
  breakSteps(input: { title: string; doneWhen: string; detail: StepDetail }): Promise<AIServiceResult<StepBreakdown>>;
  compileBrainDump(texts: string[]): Promise<AIServiceResult<TaskCandidate[]>>;
  estimateTime(title: string): Promise<AIServiceResult<TimeEstimate>>;
  /**
   * Lectura de tono. Solo las implementaciones remotas la ofrecen de verdad;
   * la local devuelve null para que la pantalla explique que no hay conexión.
   */
  readTone(message: string): Promise<AIServiceResult<ToneReading> | null>;
};

/* ------------------------------------------------------------------ */
/* Tabla de palabras clave para estimaciones cuando no hay plantilla.  */
/* ------------------------------------------------------------------ */

const ESTIMATE_TABLE: Array<{ match: RegExp; minutes: number }> = [
  { match: /llamar|tel[eé]f|farmacia|dentista|cita/, minutes: 10 },
  { match: /correo|email|bandeja|responder/, minutes: 25 },
  { match: /informe|propuesta|documento|redact|escrib/, minutes: 45 },
  { match: /comprar|detergente|tienda|supermercado|recado/, minutes: 20 },
  { match: /limpi|orden|cocina|fregar|colada|lavadora|basura/, minutes: 20 },
  { match: /cocin|cena|comida|desayun|prepar/, minutes: 30 },
  { match: /pagar|factur|banco|impuest|dinero/, minutes: 25 },
  { match: /duch|ducha|vest|higiene|dientes|pein/, minutes: 20 },
  { match: /estudi|leer|repas|curso|aprend/, minutes: 30 },
  { match: /salir|llegar|viaj|maleta|coche|tren|avion/, minutes: 15 },
  { match: /descans|respir|calm|sobrecarg|repos/, minutes: 20 },
];

const DEFAULT_ESTIMATE = 20;

/* ------------------------------------------------------------------ */
/* División del texto de la bandeja: líneas, viñetas, comas y "y"/"and" */
/* ------------------------------------------------------------------ */

const BULLET = /^\s*(?:[-–—*•·]|\d+[.)])\s*/;

/** Divide una línea en partes usando comas y los conectores "y" / "and". */
function splitConnectors(line: string): string[] {
  const withoutBullet = line.replace(BULLET, "");
  const parts = withoutBullet
    // coma seguida de espacio, o punto y coma
    .split(/[,;]\s*/)
    // " y " o " and " entre palabras, siempre que cada lado tenga contenido
    .flatMap((part) => part.split(/\s+(?:y|and)\s+/i))
    .map((part) => part.trim())
    .filter((part) => part.length > 2);
  return parts.length > 0 ? parts : [withoutBullet.trim()].filter((part) => part.length > 2);
}

/* ------------------------------------------------------------------ */
/* Implementación local: plantillas + patrones de verbos. Sin red.     */
/* ------------------------------------------------------------------ */

export const localAIService: AIService = {
  name: "local-plantillas",
  remote: false,

  async breakSteps({ title, doneWhen, detail }) {
    // `doneWhen` se usa en implementaciones externas; la local no lo necesita.
    void doneWhen;
    const built = buildLocalSteps(title, detail);
    const template = matchTemplate(title);
    return {
      value: {
        steps: built.steps.map((step) => ({ ...step })),
        source: built.source,
        templateTitle: built.source === "template" ? (template?.title ?? undefined) : undefined,
        templateId: built.source === "template" ? (template?.id ?? undefined) : undefined,
      },
      source: built.source,
      templateTitle: built.source === "template" ? (template?.title ?? undefined) : undefined,
      templateId: built.source === "template" ? (template?.id ?? undefined) : undefined,
    };
  },

  async compileBrainDump(texts) {
    const lines = texts.flatMap((text) => text.split(/\r?\n/));
    const pieces = lines.flatMap((line) => splitConnectors(line));
    const seen = new Set<string>();
    const candidates: TaskCandidate[] = [];
    for (const piece of pieces) {
      const clean = piece.replace(BULLET, "").replace(/\s+/g, " ").trim();
      if (clean.length < 3) continue;
      const key = clean.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      const title = clean.charAt(0).toUpperCase() + clean.slice(1);
      const estimate = estimateLocal(title);
      const template = matchTemplate(title);
      candidates.push({
        id: `cand-${key.slice(0, 24)}-${candidates.length}`,
        title,
        estimateMin: estimate.estimateMin,
        doneWhen:
          template?.doneWhen ?? `«${clean}» está hecho y lo puedo dejar aquí.`,
        raw: clean,
      });
    }
    return { value: candidates, source: "template" as StepSource };
  },

  async estimateTime(title) {
    return { value: estimateLocal(title), source: "pattern" as StepSource };
  },

  async readTone() {
    // La implementación local no hace lecturas de tono: devuelve null para que
    // la pantalla explique que hacen falta datos y no invente resultados.
    return null;
  },
};

function estimateLocal(title: string): TimeEstimate {
  const template = matchTemplate(title);
  if (template) {
    return {
      estimateMin: template.estimateMin,
      source: "suggested",
      matchedTemplateTitle: template.title,
      matchedTemplateId: template.id,
    };
  }
  const found = ESTIMATE_TABLE.find((entry) => entry.match.test(title));
  return { estimateMin: found?.minutes ?? DEFAULT_ESTIMATE, source: "suggested" };
}

/* ------------------------------------------------------------------ */
/* Esquemas estrictos de validación de respuestas remotas.             */
/* ------------------------------------------------------------------ */

function asObject(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function finiteMinutes(value: unknown, fallback: number): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 && parsed <= 600 ? Math.round(parsed) : fallback;
}

function shortText(value: unknown, max: number): string | null {
  return typeof value === "string" && value.trim().length > 0 ? value.trim().slice(0, max) : null;
}

export function validateRemoteBreakdown(value: unknown, detail: StepDetail): StepBreakdown | null {
  const root = asObject(value);
  const rawSteps = (root?.steps ?? root?.pasos) as unknown;
  if (!Array.isArray(rawSteps) || rawSteps.length === 0) return null;
  const steps: GeneratedStep[] = [];
  for (const item of rawSteps) {
    const entry = asObject(item);
    const text = shortText(entry?.text ?? entry?.texto, 180);
    if (!text) return null;
    steps.push({ text, estimateMin: finiteMinutes(entry?.estimateMin ?? entry?.minutos, 5), order: steps.length });
  }
  if (steps.length < 2 || steps.length > 12) return null;
  // Reglas fijas: el primer paso dura menos de 2 minutos.
  steps[0].estimateMin = 1;
  const trimmed = steps.slice(0, detail <= 2 ? 5 : detail === 3 ? 8 : 12);
  return { steps: trimmed, source: "remote" };
}

export function validateRemoteCandidates(value: unknown): TaskCandidate[] | null {
  const root = asObject(value);
  const rawItems = (root?.items ?? root?.tareas ?? root?.candidates) as unknown;
  if (!Array.isArray(rawItems) || rawItems.length === 0) return null;
  const items: TaskCandidate[] = [];
  for (const item of rawItems) {
    const entry = asObject(item);
    const title = shortText(entry?.title ?? entry?.titulo, 140);
    if (!title) return null;
    const template = matchTemplate(title);
    items.push({
      id: `ai-${items.length}-${title.slice(0, 20)}`,
      title,
      estimateMin: finiteMinutes(entry?.estimateMin ?? entry?.minutos, template?.estimateMin ?? 15),
      doneWhen: shortText(entry?.doneWhen ?? entry?.terminadoCuando, 200) ?? template?.doneWhen ?? `«${title}» está hecho.`,
      raw: shortText(entry?.raw, 200) ?? title,
    });
  }
  return items.slice(0, 20);
}

export function validateRemoteEstimate(value: unknown, title: string): TimeEstimate | null {
  const root = asObject(value);
  const minutes = Number(root?.estimateMin ?? root?.minutos);
  if (!Number.isFinite(minutes) || minutes <= 0 || minutes > 600) return null;
  const local = estimateLocal(title);
  return {
    estimateMin: Math.round(minutes),
    source: "suggested",
    matchedTemplateTitle: local.matchedTemplateTitle,
    matchedTemplateId: local.matchedTemplateId,
  };
}

const TONE_LABELS = ["neutro", "directo", "cordial", "tenso", "ambiguo"] as const;

export function validateRemoteTone(value: unknown): ToneReading | null {
  const root = asObject(value);
  const label = root?.label ?? root?.tono;
  const summary = shortText(root?.summary ?? root?.resumen, 400);
  if (typeof label !== "string" || !TONE_LABELS.includes(label as (typeof TONE_LABELS)[number])) return null;
  if (!summary) return null;
  const rawSignals = (root?.signals ?? root?.senales) as unknown;
  return {
    label: label as ToneReading["label"],
    summary,
    signals: Array.isArray(rawSignals)
      ? rawSignals.map((item) => shortText(item, 160)).filter((item): item is string => Boolean(item)).slice(0, 4)
      : [],
  };
}

/** Construye el texto exacto que se envía al proveedor (para la vista previa). */
export function previewPrompt(operation: string, payload: unknown, schema: string): string {
  return [
    `Tarea: ${operation}`,
    `Datos: ${JSON.stringify(payload)}`,
    `Formato de respuesta obligatorio: ${schema}`,
    "Devuelve únicamente el objeto JSON, sin texto adicional.",
  ].join("\n");
}

let activeService: AIService = localAIService;

/** Punto único de acceso para la interfaz de usuario. */
export function getAIService(): AIService {
  return activeService;
}

/** Permite registrar otra implementación (por ejemplo, una conexión externa). */
export function registerAIService(service: AIService) {
  activeService = service;
}

export { stepsFromTemplate };
