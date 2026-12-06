// Segunda implementación de AIService: llama directamente al proveedor desde el
// navegador, con temporizador de espera, dos reintentos con espera progresiva,
// validación estricta del JSON y vuelta automática a la implementación local.
// La clave nunca se registra, nunca va en una URL y solo vive en este dispositivo.

import {
  getAIService,
  previewPrompt,
  validateRemoteBreakdown,
  validateRemoteCandidates,
  validateRemoteEstimate,
  validateRemoteTone,
  type AIService,
  type AIServiceResult,
  type TaskCandidate,
  type TimeEstimate,
} from "@/lib/ai-service";
import type { StepBreakdown } from "@/lib/ai-service";
import type { ToneReading } from "@/lib/assist";
import { DEFAULT_AI_CONFIG, PROVIDER_DEFAULTS, openAiBaseUrl, type AiProvider } from "@/lib/ai";
import type { StepDetail } from "@/lib/model";

export type RemoteConfig = {
  enabled: boolean;
  provider: AiProvider;
  model: string;
  baseUrl: string;
  key: string;
  features: { breakdown: boolean; compile: boolean; estimate: boolean; tone: boolean };
  preview: boolean;
  dailyLimit: number;
};

export type RemoteUsage = { date: string; count: number };

export type RemoteFailure =
  | "invalidKey"
  | "rate"
  | "network"
  | "blocked"
  | "badResponse"
  | "timeout"
  | "limitReached"
  | "disabled"
  | "model";

const TIMEOUT_MS = 30000;
const MAX_RETRIES = 2;

/* --------------------------- Mensajes literales --------------------------- */

const MESSAGES: Record<RemoteFailure, { es: string; en: string }> = {
  invalidKey: {
    es: "La clave no es válida o no tiene permiso. Se han usado las plantillas locales.",
    en: "The key is not valid or has no permission. Local templates were used.",
  },
  rate: {
    es: "El proveedor ha llegado a su límite de peticiones. Se han usado las plantillas locales.",
    en: "The provider reached its request limit. Local templates were used.",
  },
  network: {
    es: "No hay conexión con el proveedor. Se han usado las plantillas locales.",
    en: "There is no connection to the provider. Local templates were used.",
  },
  blocked: {
    es: "El navegador ha bloqueado la petición por la política del proveedor. Se han usado las plantillas locales.",
    en: "The browser blocked the request because of the provider policy. Local templates were used.",
  },
  badResponse: {
    es: "La respuesta no tenía el formato esperado. Se han usado las plantillas locales.",
    en: "The response did not have the expected format. Local templates were used.",
  },
  timeout: {
    es: "El proveedor ha tardado demasiado. Se han usado las plantillas locales.",
    en: "The provider took too long. Local templates were used.",
  },
  limitReached: {
    es: "Has llegado al límite diario que marcaste. Se han usado las plantillas locales.",
    en: "You reached the daily limit you set. Local templates were used.",
  },
  model: {
    es: "El proveedor no reconoce ese modelo. Pulsa «Ver modelos» y elige otro. Se han usado las plantillas locales.",
    en: "The provider does not recognise that model. Tap “See models” and pick another. Local templates were used.",
  },
  disabled: {
    es: "La conexión de IA está desactivada. Se han usado las plantillas locales.",
    en: "The AI connection is off. Local templates were used.",
  },
};

export function failureMessage(failure: RemoteFailure, locale: "es" | "en"): string {
  return MESSAGES[failure][locale];
}

/* ------------------------------ Construcción ------------------------------ */

const SYSTEM_PROMPT =
  "Eres un asistente de apoyo ejecutivo para personas neurodivergentes. Responde solo con JSON válido, en español, con frases literales y cortas. Sin humor, sin juicio y sin consejos médicos.";

type Endpoint = { url: string; headers: Record<string, string>; body: Record<string, unknown> };

function endpointFor(config: RemoteConfig): Endpoint {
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
        },
      };
    case "google":
      return {
        url: `https://generativelanguage.googleapis.com/v1beta/models/${
          config.model || PROVIDER_DEFAULTS.google.model
        }:generateContent`,
        headers: { "Content-Type": "application/json", "x-goog-api-key": config.key },
        body: {
          systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
          contents: [{ role: "user", parts: [{ text: "" }] }],
          generationConfig: { temperature: 0.2 },
        },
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
          model: config.model || PROVIDER_DEFAULTS[config.provider].model,
          // Los modelos recientes de OpenAI solo aceptan la temperatura por defecto.
          ...(config.provider === "openai" ? {} : { temperature: 0.2 }),
          ...(config.provider === "groq" && /gpt-oss/.test(config.model) ? { reasoning_effort: "low" } : {}),
          messages: [
            { role: "system", content: SYSTEM_PROMPT },
            { role: "user", content: "" },
          ],
        },
      };
  }
}

/** Extrae el texto JSON de la respuesta según el formato de cada proveedor. */
function extractText(provider: AiProvider, payload: unknown): string {
  const root = payload as Record<string, unknown>;
  if (provider === "anthropic") {
    const content = root?.content as Array<{ type?: string; text?: string }> | undefined;
    const text = content?.find((item) => item.type === "text")?.text;
    if (!text) throw new Error("badResponse");
    return text;
  }
  if (provider === "google") {
    const candidates = root?.candidates as Array<{ content?: { parts?: Array<{ text?: string }> } }> | undefined;
    const text = candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) throw new Error("badResponse");
    return text;
  }
  const choices = root?.choices as Array<{ message?: { content?: string } }> | undefined;
  const text = choices?.[0]?.message?.content;
  if (!text) throw new Error("badResponse");
  return text;
}

function parseJsonLoose(text: string): unknown {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("badResponse");
  try {
    return JSON.parse(text.slice(start, end + 1)) as unknown;
  } catch {
    throw new Error("badResponse");
  }
}

async function requestOnce(config: RemoteConfig, prompt: string): Promise<unknown> {
  const { url, headers, body } = endpointFor(config);
  const payload =
    config.provider === "anthropic"
      ? { ...body, messages: [{ role: "user", content: prompt }] }
      : config.provider === "google"
        ? { ...body, contents: [{ role: "user", parts: [{ text: prompt }] }] }
        : {
            ...body,
            messages: ((body.messages as Array<{ role: string; content: string }>) ?? []).map((message) =>
              message.role === "user" ? { ...message, content: prompt } : message,
            ),
          };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    if (response.status === 401 || response.status === 403) throw new Error("invalidKey");
    if (response.status === 429) throw new Error("rate");
    if (response.status === 404) throw new Error("model");
    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      if (/model/i.test(detail) && /(not found|does not exist|decommissioned|invalid|unknown|not supported|access)/i.test(detail)) {
        throw new Error("model");
      }
      if (response.status === 400 && /api.?key/i.test(detail)) throw new Error("invalidKey");
      throw new Error(response.status >= 500 ? "network" : "badResponse");
    }
    const text = await response.text();
    return parseJsonLoose(extractText(config.provider, JSON.parse(text) as unknown));
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw new Error("timeout");
    if (error instanceof TypeError) throw new Error("blocked");
    if (
      error instanceof Error &&
      ["invalidKey", "rate", "badResponse", "timeout", "model", "network"].includes(error.message)
    ) {
      throw error;
    }
    throw new Error("network");
  } finally {
    clearTimeout(timer);
  }
}

async function requestWithRetries(config: RemoteConfig, prompt: string): Promise<unknown> {
  let last: RemoteFailure = "network";
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt += 1) {
    if (attempt > 0) await new Promise((resolve) => setTimeout(resolve, 400 * 2 ** (attempt - 1)));
    try {
      return await requestOnce(config, prompt);
    } catch (error) {
      last =
        error instanceof Error &&
        ["invalidKey", "rate", "blocked", "badResponse", "timeout", "model"].includes(error.message)
          ? (error.message as RemoteFailure)
          : "network";
      // No reintentar cuando el problema no se resuelve esperando.
      if (["invalidKey", "blocked", "timeout", "model"].includes(last)) break;
    }
  }
  throw new Error(last);
}

/* ------------------------- La implementación remota ------------------------- */

export type RemoteHooks = {
  config: () => RemoteConfig;
  usage: () => RemoteUsage;
  today: () => string;
  /** Cuenta una petición correcta para el contador local opcional. */
  bumpUsage: () => void;
  locale: () => "es" | "en";
};

export function createRemoteAIService(hooks: RemoteHooks): AIService {
  const local = getAIService();

  function shouldUse(feature: keyof RemoteConfig["features"]): { config: RemoteConfig } | { error: RemoteFailure } {
    const config = hooks.config();
    if (!config.enabled || !config.features[feature]) return { error: "disabled" };
    if (hooks.usage().date === hooks.today() && hooks.usage().count >= config.dailyLimit) {
      return { error: "limitReached" };
    }
    return { config };
  }

  function noticeFor(failure: RemoteFailure): string {
    return failureMessage(failure, hooks.locale());
  }

  return {
    name: "remoto-con-vuelta-a-plantillas",
    remote: true,

    async breakSteps({ title, doneWhen, detail }) {
      const gate = shouldUse("breakdown");
      if ("error" in gate) {
        const fallback = await local.breakSteps({ title, doneWhen, detail });
        return { ...fallback, notice: noticeFor(gate.error) };
      }
      const schema = '{"steps":[{"text":"string","estimateMin":number}]}';
      const prompt = previewPrompt("dividir-en-pasos", { title, doneWhen, detail }, schema);
      try {
        const raw = await requestWithRetries(gate.config, prompt);
        const validated = validateRemoteBreakdown(raw, detail);
        if (!validated) throw new Error("badResponse");
        hooks.bumpUsage();
        const result: AIServiceResult<StepBreakdown> = {
          value: validated,
          source: "remote",
          notice: undefined,
          preview: gate.config.preview ? prompt : undefined,
        };
        return result;
      } catch (error) {
        const failure =
          error instanceof Error && ["invalidKey", "rate", "blocked", "badResponse", "timeout", "model"].includes(error.message)
            ? (error.message as RemoteFailure)
            : "network";
        const fallback = await local.breakSteps({ title, doneWhen, detail });
        return { ...fallback, notice: noticeFor(failure) };
      }
    },

    async compileBrainDump(texts) {
      const gate = shouldUse("compile");
      if ("error" in gate) {
        const fallback = await local.compileBrainDump(texts);
        return { ...fallback, notice: noticeFor(gate.error) };
      }
      const schema = '{"items":[{"title":"string","estimateMin":number,"doneWhen":"string"}]}';
      const prompt = previewPrompt("compilar-bandeja", { texts }, schema);
      try {
        const raw = await requestWithRetries(gate.config, prompt);
        const validated = validateRemoteCandidates(raw);
        if (!validated) throw new Error("badResponse");
        hooks.bumpUsage();
        return {
          value: validated,
          source: "remote",
          preview: gate.config.preview ? prompt : undefined,
        };
      } catch (error) {
        const failure =
          error instanceof Error && ["invalidKey", "rate", "blocked", "badResponse", "timeout", "model"].includes(error.message)
            ? (error.message as RemoteFailure)
            : "network";
        const fallback = await local.compileBrainDump(texts);
        return { ...fallback, notice: noticeFor(failure) };
      }
    },

    async estimateTime(title) {
      const gate = shouldUse("estimate");
      if ("error" in gate) {
        const fallback = await local.estimateTime(title);
        return { ...fallback, notice: noticeFor(gate.error) };
      }
      const schema = '{"estimateMin":number,"doneWhen":"string"}';
      const prompt = previewPrompt("estimar-duracion", { title }, schema);
      try {
        const raw = await requestWithRetries(gate.config, prompt);
        const validated = validateRemoteEstimate(raw, title);
        if (!validated) throw new Error("badResponse");
        hooks.bumpUsage();
        return {
          value: validated,
          source: "remote",
          preview: gate.config.preview ? prompt : undefined,
        };
      } catch (error) {
        const failure =
          error instanceof Error && ["invalidKey", "rate", "blocked", "badResponse", "timeout", "model"].includes(error.message)
            ? (error.message as RemoteFailure)
            : "network";
        const fallback = await local.estimateTime(title);
        return { ...fallback, notice: noticeFor(failure) };
      }
    },

    async readTone(message) {
      const gate = shouldUse("tone");
      if ("error" in gate) {
        // Sin conexión no se inventa ninguna lectura.
        return null;
      }
      const schema = '{"label":"neutro|directo|cordial|tenso|ambiguo","summary":"string","signals":["string"]}';
      const prompt = previewPrompt("leer-el-tono", { message }, schema);
      try {
        const raw = await requestWithRetries(gate.config, prompt);
        const validated = validateRemoteTone(raw);
        if (!validated) throw new Error("badResponse");
        hooks.bumpUsage();
        return {
          value: validated,
          source: "remote",
          preview: gate.config.preview ? prompt : undefined,
        };
      } catch {
        // Ante un fallo, no se muestra ninguna lectura falsa.
        return null;
      }
    },
  };
}

export { DEFAULT_AI_CONFIG };
export type { TaskCandidate, TimeEstimate, ToneReading };

/**
 * Prueba de conexión: una petición mínima con validación estricta.
 * Devuelve un motivo literal si algo falla, para mostrarlo tal cual.
 */
export async function testRemoteConnection(
  config: RemoteConfig,
): Promise<{ ok: boolean; failure?: RemoteFailure }> {
  if (!config.enabled) return { ok: false, failure: "disabled" };
  if (!config.key.trim() && config.provider !== "custom") return { ok: false, failure: "invalidKey" };
  if (config.provider === "custom" && !config.baseUrl.trim()) return { ok: false, failure: "invalidKey" };
  const schema = '{"estimateMin":number,"doneWhen":"string"}';
  const prompt = previewPrompt("prueba-conexion", { title: "Escribir el informe semanal" }, schema);
  try {
    const raw = await requestWithRetries(config, prompt);
    const validated = validateRemoteEstimate(raw, "Escribir el informe semanal");
    if (!validated) return { ok: false, failure: "badResponse" };
    return { ok: true };
  } catch (error) {
    const failure =
      error instanceof Error && ["invalidKey", "rate", "blocked", "badResponse", "timeout", "model"].includes(error.message)
        ? (error.message as RemoteFailure)
        : "network";
    return { ok: false, failure };
  }
}
