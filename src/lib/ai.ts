// Conexión de IA opcional con clave propia (BYOK).
// Las llamadas salen directamente del navegador al proveedor que el usuario elige.
// Si algo falla, la app vuelve a las plantillas locales con un mensaje claro.

import { getAssistService, registerAssistService, type TaskCandidate, type ToneReading } from "@/lib/assist";
import { buildLocalSteps, type StepSource } from "@/lib/templates";
import type { StepDetail } from "@/lib/model";

export type AiProvider = "anthropic" | "google" | "openai" | "groq" | "openrouter" | "custom";

export type AiFeature = "breakdown" | "compile" | "estimate" | "tone" | "assistant";

export type AiConfig = {
  enabled: boolean;
  provider: AiProvider;
  model: string;
  baseUrl: string;
  key: string;
  features: Record<AiFeature, boolean>;
  preview: boolean;
  dailyLimit: number;
  keyInExport: boolean;
  aboutMe: string;
};

export const DEFAULT_AI_CONFIG: AiConfig = {
  enabled: false,
  provider: "google",
  model: "gemini-flash-latest",
  baseUrl: "",
  key: "",
  features: { breakdown: true, compile: true, estimate: false, tone: false, assistant: true },
  preview: false,
  dailyLimit: 40,
  keyInExport: false,
  aboutMe: "",
};

/**
 * Proveedores. Los modelos cambian a menudo: en Ajustes hay un botón que pide
 * al proveedor la lista actual, así que estos son solo el valor inicial.
 */
export const PROVIDER_DEFAULTS: Record<
  AiProvider,
  { label: { es: string; en: string }; model: string; keyUrl?: string; blockedNote?: boolean }
> = {
  google: {
    label: { es: "Google Gemini", en: "Google Gemini" },
    model: "gemini-flash-latest",
    keyUrl: "https://aistudio.google.com/apikey",
  },
  openai: {
    label: { es: "OpenAI (ChatGPT)", en: "OpenAI (ChatGPT)" },
    model: "gpt-5-mini",
    keyUrl: "https://platform.openai.com/api-keys",
  },
  anthropic: {
    label: { es: "Anthropic (Claude)", en: "Anthropic (Claude)" },
    model: "claude-haiku-4-5",
    keyUrl: "https://console.anthropic.com/settings/keys",
  },
  groq: {
    label: { es: "Groq", en: "Groq" },
    // Groq retiró Llama 3.x de los planes gratuitos en agosto de 2026; gpt-oss sigue disponible.
    model: "openai/gpt-oss-120b",
    keyUrl: "https://console.groq.com/keys",
  },
  openrouter: {
    label: { es: "OpenRouter", en: "OpenRouter" },
    model: "openrouter/auto",
    keyUrl: "https://openrouter.ai/keys",
  },
  custom: {
    label: { es: "Otro (compatible con OpenAI)", en: "Other (OpenAI-compatible)" },
    model: "gpt-5-mini",
    blockedNote: true,
  },
};

/**
 * Adivina el proveedor por el principio de la clave. Sirve para avisar
 * cuando se pega, por ejemplo, una clave de Groq con «OpenAI» elegido.
 */
export function detectProvider(key: string): AiProvider | null {
  const value = key.trim();
  if (value.startsWith("gsk_")) return "groq";
  if (value.startsWith("sk-ant-")) return "anthropic";
  if (value.startsWith("sk-or-")) return "openrouter";
  if (value.startsWith("AIza")) return "google";
  if (value.startsWith("sk-")) return "openai";
  return null;
}

/** Dirección base de los proveedores con formato de OpenAI. */
export function openAiBaseUrl(config: { provider: AiProvider; baseUrl: string }): string {
  if (config.provider === "openai") return "https://api.openai.com/v1";
  if (config.provider === "groq") return "https://api.groq.com/openai/v1";
  if (config.provider === "openrouter") return "https://openrouter.ai/api/v1";
  return (config.baseUrl || "").replace(/\/$/, "");
}

export type AiOutcome<T> = { ok: true; data: T } | { ok: false; reason: AiErrorReason; local: T };

export type AiErrorReason =
  | "invalidKey"
  | "rate"
  | "network"
  | "blocked"
  | "badResponse"
  | "timeout"
  | "limitReached"
  | "disabled";

const TIMEOUT_MS = 30000;
const MAX_RETRIES = 2;

const SYSTEM_PROMPT =
  "Eres un asistente de apoyo ejecutivo para personas neurodivergentes. Responde solo con JSON válido, en español, con frases literales y cortas. Sin humor, sin juicio, sin consejos médicos.";

function buildPrompt(operation: string, payload: unknown, schema: string): string {
  return [
    `Tarea: ${operation}`,
    `Datos: ${JSON.stringify(payload)}`,
    `Formato de respuesta obligatorio: ${schema}`,
    "Devuelve únicamente el objeto JSON, sin texto adicional.",
  ].join("\n");
}

function extractJson(text: string): unknown {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("badResponse");
  return JSON.parse(text.slice(start, end + 1)) as unknown;
}

function endpointFor(config: AiConfig): {
  url: string;
  headers: Record<string, string>;
  body: Record<string, unknown>;
} {
  switch (config.provider) {
    case "anthropic":
      return {
        url: "https://api.anthropic.com/v1/messages",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": config.key,
          "anthropic-version": "2023-06-01",
          // Necesario para llamar a Anthropic desde el navegador.
          "anthropic-dangerous-direct-browser-access": "true",
        },
        body: {
          model: config.model || PROVIDER_DEFAULTS.anthropic.model,
          max_tokens: 1024,
          system: SYSTEM_PROMPT,
          messages: [{ role: "user", content: "" }],
        } as Record<string, unknown>,
      };
    case "google":
      return {
        url: `https://generativelanguage.googleapis.com/v1beta/models/${
          config.model || PROVIDER_DEFAULTS.google.model
        }:generateContent?key=${config.key}`,
        headers: { "Content-Type": "application/json" },
        body: {
          systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
          contents: [{ role: "user", parts: [{ text: "" }] }],
          generationConfig: { temperature: 0.2 },
        } as Record<string, unknown>,
      };
    case "openrouter":
      return {
        url: "https://openrouter.ai/api/v1/chat/completions",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${config.key}` },
        body: {
          model: config.model || PROVIDER_DEFAULTS.openrouter.model,
          temperature: 0.2,
          messages: [
            { role: "system", content: SYSTEM_PROMPT },
            { role: "user", content: "" },
          ],
        },
      };
    default:
      return {
        url: `${openAiBaseUrl(config)}/chat/completions`,
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${config.key}` },
        body: {
          model: config.model || PROVIDER_DEFAULTS.custom.model,
          temperature: 0.2,
          messages: [
            { role: "system", content: SYSTEM_PROMPT },
            { role: "user", content: "" },
          ],
        },
      };
  }
}

function parseProviderJson(provider: AiProvider, text: string): unknown {
  const parsed = extractJson(text) as Record<string, unknown>;
  if (provider === "anthropic") {
    const content = parsed.content as Array<{ type: string; text?: string }> | undefined;
    const text2 = content?.find((item) => item.type === "text")?.text;
    if (text2) return extractJson(text2);
    throw new Error("badResponse");
  }
  if (provider === "google") {
    const candidates = parsed.candidates as Array<{ content?: { parts?: Array<{ text?: string }> } }> | undefined;
    const text2 = candidates?.[0]?.content?.parts?.[0]?.text;
    if (text2) return extractJson(text2);
    throw new Error("badResponse");
  }
  const choices = parsed.choices as Array<{ message?: { content?: string } }> | undefined;
  const text2 = choices?.[0]?.message?.content;
  if (text2) return extractJson(text2);
  throw new Error("badResponse");
}

async function callOnce(config: AiConfig, prompt: string): Promise<unknown> {
  const { url, headers, body } = endpointFor(config);
  const payload =
    config.provider === "anthropic"
      ? { ...body, messages: [{ role: "user", content: prompt }] }
      : config.provider === "google"
        ? { ...body, contents: [{ role: "user", parts: [{ text: prompt }] }] }
        : { ...body, messages: [...(body as { messages: Array<{ role: string; content: string }> }).messages].map((message) =>
            message.role === "user" ? { ...message, content: prompt } : message,
          ) };

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    if (response.status === 401 || response.status === 403) throw new Error("invalidKey");
    if (response.status === 429) throw new Error("rate");
    if (!response.ok) throw new Error("badResponse");
    const text = await response.text();
    return parseProviderJson(config.provider, text);
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw new Error("timeout");
    if (error instanceof TypeError) throw new Error("blocked");
    if (error instanceof Error && ["invalidKey", "rate", "badResponse", "timeout"].includes(error.message)) {
      throw error;
    }
    throw new Error("network");
  } finally {
    clearTimeout(timeout);
  }
}

export async function callAi<T>(
  config: AiConfig,
  feature: AiFeature,
  operation: string,
  payload: unknown,
  schema: string,
  validate: (value: unknown) => T | null,
  local: () => T,
  usage: { count: number; date: string },
  today: string,
): Promise<AiOutcome<T>> {
  if (!config.enabled || !config.features[feature]) {
    return { ok: false, reason: "disabled", local: local() };
  }
  if (usage.date === today && usage.count >= config.dailyLimit) {
    return { ok: false, reason: "limitReached", local: local() };
  }
  let lastReason: AiErrorReason = "network";
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt += 1) {
    if (attempt > 0) {
      await new Promise((resolve) => setTimeout(resolve, 400 * 2 ** (attempt - 1)));
    }
    try {
      const raw = await callOnce(config, buildPrompt(operation, payload, schema));
      const validated = validate(raw);
      if (!validated) {
        lastReason = "badResponse";
        continue;
      }
      return { ok: true, data: validated };
    } catch (error) {
      lastReason =
        error instanceof Error && ["invalidKey", "rate", "blocked", "badResponse", "timeout"].includes(error.message)
          ? (error.message as AiErrorReason)
          : "network";
      if (["invalidKey", "blocked", "timeout"].includes(lastReason)) break;
    }
  }
  return { ok: false, reason: lastReason, local: local() };
}

/* ------------------------- Validadores por función ------------------------- */

function validSteps(value: unknown): Array<{ text: string; estimateMin: number; order: number }> | null {
  const steps = (value as { steps?: unknown })?.steps;
  if (!Array.isArray(steps) || steps.length === 0) return null;
  const cleaned = steps
    .map((item, index) => {
      const entry = item as { text?: unknown; estimateMin?: unknown };
      if (typeof entry?.text !== "string" || entry.text.trim().length === 0) return null;
      const minutes = Number(entry.estimateMin);
      return {
        text: entry.text.trim().slice(0, 180),
        estimateMin: Number.isFinite(minutes) && minutes > 0 ? Math.round(minutes) : 5,
        order: index,
      };
    })
    .filter((item): item is { text: string; estimateMin: number; order: number } => item !== null)
    .slice(0, 12);
  if (cleaned.length === 0) return null;
  // El primer paso dura menos de 2 minutos, sea cual sea la respuesta.
  cleaned[0].estimateMin = 1;
  return cleaned;
}

function validCandidates(value: unknown): TaskCandidate[] | null {
  const items = (value as { items?: unknown })?.items;
  if (!Array.isArray(items) || items.length === 0) return null;
  const cleaned = items
    .map((item) => {
      const entry = item as { title?: unknown; estimateMin?: unknown; doneWhen?: unknown };
      if (typeof entry?.title !== "string" || entry.title.trim().length === 0) return null;
      const minutes = Number(entry.estimateMin);
      return {
        id: `ai-${Math.random().toString(36).slice(2, 10)}`,
        title: entry.title.trim().slice(0, 140),
        estimateMin: Number.isFinite(minutes) && minutes > 0 ? Math.round(minutes) : 15,
        doneWhen: typeof entry.doneWhen === "string" && entry.doneWhen.trim() ? entry.doneWhen.trim() : "La tarea está hecha.",
      };
    })
    .filter((item): item is TaskCandidate => item !== null)
    .slice(0, 20);
  return cleaned.length > 0 ? cleaned : null;
}

function validEstimate(value: unknown): { estimateMin: number; doneWhen: string } | null {
  const estimateMin = Number((value as { estimateMin?: unknown })?.estimateMin);
  const doneWhen = (value as { doneWhen?: unknown })?.doneWhen;
  if (!Number.isFinite(estimateMin) || estimateMin <= 0) return null;
  return {
    estimateMin: Math.min(240, Math.max(5, Math.round(estimateMin))),
    doneWhen: typeof doneWhen === "string" && doneWhen.trim() ? doneWhen.trim() : "",
  };
}

function validTone(value: unknown): ToneReading | null {
  const reading = value as { label?: unknown; summary?: unknown; signals?: unknown };
  const allowed = ["neutro", "directo", "cordial", "tenso", "ambiguo"];
  if (typeof reading?.label !== "string" || !allowed.includes(reading.label)) return null;
  if (typeof reading?.summary !== "string") return null;
  return {
    label: reading.label as ToneReading["label"],
    summary: reading.summary.slice(0, 400),
    signals: Array.isArray(reading.signals)
      ? reading.signals.filter((item): item is string => typeof item === "string").slice(0, 4)
      : [],
  };
}

export type RemoteAssistHooks = {
  config: () => AiConfig;
  bumpUsage: () => void;
  today: () => string;
  usage: () => { count: number; date: string };
};

/**
 * Registra un servicio de apoyo que intenta la IA y cae en las plantillas
 * locales cuando falla. La interfaz para la UI es exactamente la misma.
 */
export function installRemoteAssist(hooks: RemoteAssistHooks) {
  const base = getAssistService();

  registerAssistService({
    name: "remoto-con-plantillas-locales",
    suggestEstimate(title) {
      const config = hooks.config();
      void callAi(
        config,
        "estimate",
        "estimar-duracion",
        { title },
        '{"estimateMin": number entre 5 y 240, "doneWhen": "frase literal en español"}',
        validEstimate,
        () => ({ estimateMin: base.suggestEstimate(title), doneWhen: base.suggestDoneWhen(title) }),
        hooks.usage(),
        hooks.today(),
      ).then((outcome) => {
        hooks.bumpUsage();
        if (outcome.ok) lastEstimates.set(title, outcome.data);
        else lastReasons.set("estimate", outcome.reason);
      });
      return base.suggestEstimate(title);
    },
    suggestDoneWhen(title) {
      return base.suggestDoneWhen(title);
    },
    compileCapture(texts) {
      const config = hooks.config();
      const localResult = base.compileCapture(texts);
      return localResult;
    },
    breakIntoSteps({ title, doneWhen, detail }) {
      const config = hooks.config();
      const localFallback = () => {
        const built = buildLocalSteps(title, detail as StepDetail);
        lastSource.set("breakdown", built.source);
        return built.steps.map((step) => ({ ...step }));
      };
      const local = localFallback();
      void callAi(
        config,
        "breakdown",
        "dividir-en-pasos",
        { title, doneWhen, detail, reglas: ["El primer paso dura menos de 2 minutos", "El primer paso empieza con una acción física", "Sin lenguaje de juicio"] },
        '{"steps":[{"text":"string","estimateMin":number}]}',
        validSteps,
        localFallback,
        hooks.usage(),
        hooks.today(),
      ).then((outcome) => {
        hooks.bumpUsage();
        if (outcome.ok) {
          lastSteps.set(title, outcome.data);
          lastSource.set("breakdown", "ai");
        } else {
          lastReasons.set("breakdown", outcome.reason);
        }
      });
      return local;
    },
    simplifyStep(text) {
      return base.simplifyStep(text);
    },
    readTone(message) {
      return base.readTone(message);
    },
  });
}

// Resultados asíncronos que la UI consulta justo después de pedir los pasos.
const lastSteps = new Map<string, Array<{ text: string; estimateMin: number; order: number }>>();
const lastEstimates = new Map<string, { estimateMin: number; doneWhen: string }>();
const lastSource = new Map<string, StepSource | "ai">();
const lastReasons = new Map<string, AiErrorReason>();

export function takeRemoteSteps(title: string) {
  const value = lastSteps.get(title);
  lastSteps.delete(title);
  return value;
}

export function takeRemoteSource(key: string): StepSource | "ai" | undefined {
  const value = lastSource.get(key);
  lastSource.delete(key);
  return value;
}

export function takeRemoteReason(key: string): AiErrorReason | undefined {
  const value = lastReasons.get(key);
  lastReasons.delete(key);
  return value;
}

export function takeRemoteEstimate(title: string) {
  const value = lastEstimates.get(title);
  lastEstimates.delete(title);
  return value;
}

export function describeReason(reason: AiErrorReason, locale: "es" | "en"): string {
  const es: Record<AiErrorReason, string> = {
    invalidKey: "La clave no es válida o no tiene permiso. Se han usado las plantillas locales.",
    rate: "El proveedor ha llegado a su límite de peticiones. Se han usado las plantillas locales.",
    network: "No hay conexión con el proveedor. Se han usado las plantillas locales.",
    blocked: "El navegador ha bloqueado la petición por la política del proveedor. Se han usado las plantillas locales.",
    badResponse: "La respuesta no tenía el formato esperado. Se han usado las plantillas locales.",
    timeout: "El proveedor ha tardado demasiado. Se han usado las plantillas locales.",
    limitReached: "Has llegado al límite diario que marcaste. Se han usado las plantillas locales.",
    disabled: "La conexión de IA está desactivada. Se han usado las plantillas locales.",
  };
  const en: Record<AiErrorReason, string> = {
    invalidKey: "The key is not valid or has no permission. Local templates were used.",
    rate: "The provider reached its request limit. Local templates were used.",
    network: "There is no connection to the provider. Local templates were used.",
    blocked: "The browser blocked the request because of the provider policy. Local templates were used.",
    badResponse: "The response did not have the expected format. Local templates were used.",
    timeout: "The provider took too long. Local templates were used.",
    limitReached: "You reached the daily limit you set. Local templates were used.",
    disabled: "The AI connection is off. Local templates were used.",
  };
  return locale === "es" ? es[reason] : en[reason];
}

/** Prueba de conexión: una petición mínima con validación estricta. */
export async function testAiConnection(
  config: AiConfig,
): Promise<{ ok: boolean; reason?: AiErrorReason; provider: string }> {
  if (!config.key.trim() && config.provider !== "custom") return { ok: false, reason: "invalidKey", provider: config.provider };
  const outcome = await callAi(
    { ...config, enabled: true, features: { ...config.features, estimate: true } },
    "estimate",
    "prueba-conexion",
    { title: "Escribir el informe semanal" },
    '{"estimateMin": number entre 5 y 240, "doneWhen": "frase literal en español"}',
    validEstimate,
    () => ({ estimateMin: 45, doneWhen: "El informe está guardado y enviado." }),
    { count: 0, date: "" },
    "",
  );
  return { ok: outcome.ok, reason: outcome.ok ? undefined : outcome.reason, provider: config.provider };
}
