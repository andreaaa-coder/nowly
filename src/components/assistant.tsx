"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { usePlanner } from "@/components/planner-provider";
import { Button, Icon } from "@/components/ui";
import { PROVIDER_DEFAULTS, detectProvider, type AiProvider } from "@/lib/ai";
import {
  FAILURE_TEXT,
  askAssistant,
  buildContext,
  describeAction,
  failureOf,
  hasActiveRun,
  listModels,
  quickPrompts,
  type ActionState,
  type ChatMessage,
} from "@/lib/assistant";
import { newId } from "@/lib/model";

// Botón y ventana del asistente. La conversación se guarda solo en este móvil
// (fuera de las exportaciones) y se puede borrar con un toque.

const CHAT_KEY = "nowly.chat.v1";
const MAX_STORED = 60;

function loadChat(): ChatMessage[] {
  try {
    const raw = window.localStorage.getItem(CHAT_KEY);
    const parsed = raw ? (JSON.parse(raw) as ChatMessage[]) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveChat(messages: ChatMessage[]) {
  try {
    window.localStorage.setItem(CHAT_KEY, JSON.stringify(messages.slice(-MAX_STORED)));
  } catch {
    // Sin espacio: la conversación sigue en memoria.
  }
}

export function AssistantButton() {
  const { settings } = usePlanner();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  if (!settings.show.assistant || pathname.startsWith("/onboarding")) return null;
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Abrir el asistente"
        className="tap fixed z-40 flex items-center gap-2 rounded-[var(--radius-pill)] px-4 py-3 font-semibold"
        style={{
          insetInlineStart: 16,
          bottom: "calc(84px + max(env(safe-area-inset-bottom), 6px))",
          backgroundColor: "var(--surface-raised)",
          color: "var(--accent-strong)",
          border: "1px solid var(--line)",
          boxShadow: "var(--shadow-lift)",
        }}
      >
        <Icon name="chat" size={20} />
        <span className="text-[0.85rem]">Asistente</span>
      </button>
      {open ? <AssistantPanel onClose={() => setOpen(false)} /> : null}
    </>
  );
}

function AssistantPanel({ onClose }: { onClose: () => void }) {
  const planner = usePlanner();
  const { data, settings, now, applyAssistantActions, bumpAiUsage } = planner;
  const router = useRouter();
  const pathname = usePathname();
  const [messages, setMessages] = useState<ChatMessage[]>(() => (typeof window === "undefined" ? [] : loadChat()));
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [showContext, setShowContext] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const ai = settings.ai;
  const ready = ai.enabled && ai.features.assistant && (ai.key.trim() !== "" || ai.provider === "custom");
  const today = now.toISOString().slice(0, 10);
  const used = data.aiUsage.date === today ? data.aiUsage.count : 0;
  const prompts = useMemo(
    () => quickPrompts(settings.preset, { hasRun: hasActiveRun(data), lowDemand: settings.lowDemand }),
    [settings.preset, settings.lowDemand, data],
  );
  const context = useMemo(() => buildContext(data, now, pathname), [data, now, pathname]);

  useEffect(() => saveChat(messages), [messages]);

  // Siempre se ve lo último de la conversación.
  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [messages, busy]);

  // Escape cierra, como el resto de hojas de la app.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function send(raw: string) {
    const value = raw.trim();
    if (!value || busy) return;
    const userMessage: ChatMessage = { id: newId(), role: "user", text: value, createdAt: new Date().toISOString() };
    const history = [...messages, userMessage];
    setMessages(history);
    setText("");
    if (used >= ai.dailyLimit) {
      setMessages([...history, errorMessage(FAILURE_TEXT.limitReached)]);
      return;
    }
    setBusy(true);
    try {
      const reply = await askAssistant({ config: ai, data, history, context });
      bumpAiUsage();
      setMessages((current) => [
        ...current,
        {
          id: newId(),
          role: "assistant",
          text: reply.reply,
          createdAt: new Date().toISOString(),
          actions: reply.actions,
          actionStates: reply.actions.map(() => "pending" as ActionState),
          quickReplies: reply.quickReplies,
        },
      ]);
    } catch (error) {
      setMessages((current) => [...current, errorMessage(FAILURE_TEXT[failureOf(error)])]);
    } finally {
      setBusy(false);
    }
  }

  function decide(messageId: string, indexes: number[], accept: boolean) {
    const message = messages.find((item) => item.id === messageId);
    if (!message?.actions) return;
    let route: string | null = null;
    if (accept) route = applyAssistantActions(indexes.map((index) => message.actions![index]));
    setMessages((current) =>
      current.map((item) =>
        item.id === messageId
          ? {
              ...item,
              actionStates: (item.actionStates ?? []).map((state, index) =>
                indexes.includes(index) ? (accept ? "done" : "dismissed") : state,
              ),
            }
          : item,
      ),
    );
    if (route) {
      onClose();
      router.push(route);
    }
  }

  const last = messages[messages.length - 1];
  const greeting = settings.profileName ? `Hola, ${settings.profileName}.` : "Hola.";

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4"
      style={{ backgroundColor: "color-mix(in srgb, var(--text) 32%, transparent)" }}
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Asistente"
        onClick={(event) => event.stopPropagation()}
        className="rise flex w-full flex-col rounded-t-[var(--radius-lg)] border border-line bg-surface-raised sm:max-w-lg sm:rounded-[var(--radius-lg)]"
        style={{ boxShadow: "var(--shadow-lift)", height: "min(92dvh, 760px)" }}
      >
        <header className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
          <div className="min-w-0">
            <h2 className="title flex items-center gap-2">
              <Icon name="chat" size={20} />
              Asistente
            </h2>
            {ready ? (
              <p className="hint truncate">
                {PROVIDER_DEFAULTS[ai.provider].label.es} · {ai.model} · {used}/{ai.dailyLimit} hoy
              </p>
            ) : null}
          </div>
          <div className="flex items-center gap-1">
            {messages.length > 0 ? (
              <Button variant="quiet" size="sm" icon="basura" onClick={() => setConfirmClear(true)} aria-label="Borrar la conversación">
                Borrar
              </Button>
            ) : null}
            <Button variant="quiet" size="sm" icon="cerrar" onClick={onClose}>
              Cerrar
            </Button>
          </div>
        </header>

        {confirmClear ? (
          <div className="card-soft m-3 space-y-2">
            <p className="font-semibold text-ink">¿Borrar toda la conversación?</p>
            <p className="hint">Solo se borra el chat. Tus tareas y rutinas no cambian.</p>
            <div className="grid grid-cols-2 gap-2">
              <Button
                variant="danger"
                onClick={() => {
                  setMessages([]);
                  setConfirmClear(false);
                }}
              >
                Sí, borrar
              </Button>
              <Button variant="secondary" onClick={() => setConfirmClear(false)}>
                No
              </Button>
            </div>
          </div>
        ) : null}

        <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-3" aria-live="polite">
          {!ready ? (
            <SetupCard />
          ) : messages.length === 0 ? (
            <div className="card-soft space-y-1">
              <p className="font-semibold text-ink">{greeting} ¿En qué te ayudo?</p>
              <p className="hint">
                Toca una opción de abajo o escribe con tus palabras. Puedo proponerte cambios en tu día, tus tareas y tus
                rutinas, pero nada cambia hasta que digas «Sí».
              </p>
            </div>
          ) : (
            messages.map((message) => (
              <MessageView
                key={message.id}
                message={message}
                onDecide={(indexes, accept) => decide(message.id, indexes, accept)}
                onQuickReply={send}
                isLast={message.id === last?.id}
                busy={busy}
              />
            ))
          )}
          {busy ? (
            <div className="flex">
              <p className="card-soft hint" role="status">
                Pensando…
              </p>
            </div>
          ) : null}
        </div>

        {ready ? (
          <footer className="space-y-2 border-t border-line px-3 pb-[max(env(safe-area-inset-bottom),10px)] pt-2">
            {!busy ? (
              <div className="flex gap-1.5 overflow-x-auto pb-1" role="group" aria-label="Opciones rápidas">
                {prompts.map((prompt) => (
                  <button key={prompt} type="button" className="chip tap shrink-0 whitespace-nowrap" onClick={() => send(prompt)}>
                    {prompt}
                  </button>
                ))}
              </div>
            ) : null}
            <form
              className="flex items-end gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                void send(text);
              }}
            >
              <label htmlFor="assistant-input" className="sr-only">
                Escribe tu mensaje
              </label>
              <textarea
                id="assistant-input"
                className="field min-h-[48px] flex-1 resize-none"
                rows={Math.min(4, Math.max(1, text.split("\n").length))}
                value={text}
                onChange={(event) => setText(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
                    event.preventDefault();
                    void send(text);
                  }
                }}
                placeholder="Escribe lo que necesites…"
                disabled={busy}
              />
              <Button type="submit" icon="enviar" disabled={busy || !text.trim()} aria-label="Enviar">
                Enviar
              </Button>
            </form>
            {ai.preview ? (
              <div>
                <button type="button" className="hint underline" onClick={() => setShowContext(!showContext)}>
                  {showContext ? "Ocultar lo que se envía" : "Ver lo que se envía al proveedor"}
                </button>
                {showContext ? (
                  <pre className="card-soft mt-1 max-h-40 overflow-auto whitespace-pre-wrap text-[0.72rem]">
                    {JSON.stringify(context, null, 1)}
                  </pre>
                ) : null}
              </div>
            ) : null}
          </footer>
        ) : null}
      </div>
    </div>
  );
}

function errorMessage(text: string): ChatMessage {
  return { id: newId(), role: "assistant", text, createdAt: new Date().toISOString(), error: true };
}

function MessageView({
  message,
  onDecide,
  onQuickReply,
  isLast,
  busy,
}: {
  message: ChatMessage;
  onDecide: (indexes: number[], accept: boolean) => void;
  onQuickReply: (text: string) => void;
  isLast: boolean;
  busy: boolean;
}) {
  const { data } = usePlanner();
  const mine = message.role === "user";
  const pending = (message.actionStates ?? []).map((state, index) => (state === "pending" ? index : -1)).filter((index) => index >= 0);
  return (
    <div className={`flex flex-col gap-2 ${mine ? "items-end" : "items-start"}`}>
      <div
        className="max-w-[88%] whitespace-pre-line rounded-[var(--radius)] px-3 py-2 text-[0.95rem]"
        style={{
          backgroundColor: mine ? "var(--accent-soft)" : message.error ? "var(--surface-sunken)" : "var(--surface)",
          border: mine ? "none" : "1px solid var(--line)",
          color: "var(--text)",
        }}
      >
        {message.error ? <Icon name="alerta" size={15} /> : null} {message.text}
      </div>

      {message.actions?.length ? (
        <div className="w-full space-y-2">
          {message.actions.map((action, index) => {
            const state = message.actionStates?.[index] ?? "pending";
            const described = describeAction(action, data);
            return (
              <div key={index} className="card-soft space-y-1.5" style={{ opacity: state === "dismissed" ? 0.6 : 1 }}>
                <p className="font-semibold text-ink">{described.title}</p>
                {described.detail ? <p className="hint whitespace-pre-line">{described.detail}</p> : null}
                {action.why ? <p className="hint">Por qué: {action.why}</p> : null}
                {state === "pending" ? (
                  <div className="grid grid-cols-2 gap-2">
                    <Button size="sm" icon="check" onClick={() => onDecide([index], true)}>
                      Sí, hazlo
                    </Button>
                    <Button size="sm" variant="secondary" onClick={() => onDecide([index], false)}>
                      No
                    </Button>
                  </div>
                ) : (
                  <span className="chip">
                    {state === "done" ? (
                      <>
                        <Icon name="check" size={13} /> Hecho
                      </>
                    ) : (
                      "Descartado"
                    )}
                  </span>
                )}
              </div>
            );
          })}
          {pending.length > 1 ? (
            <Button size="sm" variant="ghost" block onClick={() => onDecide(pending, true)}>
              Sí a todo ({pending.length})
            </Button>
          ) : null}
        </div>
      ) : null}

      {isLast && !busy && message.quickReplies?.length ? (
        <div className="flex flex-wrap gap-1.5">
          {message.quickReplies.map((reply) => (
            <button key={reply} type="button" className="chip tap" onClick={() => onQuickReply(reply)}>
              {reply}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

/* ------------------------- Primera conexión ------------------------- */

function SetupCard() {
  const { settings, updateSettings } = usePlanner();
  const [provider, setProvider] = useState<AiProvider>(settings.ai.provider === "custom" ? "google" : settings.ai.provider);
  const [key, setKey] = useState(settings.ai.key);
  const [state, setState] = useState<"idle" | "testing" | "error">("idle");
  const [message, setMessage] = useState("");
  const [detected, setDetected] = useState(false);
  const info = PROVIDER_DEFAULTS[provider];

  /** Al pegar la clave, si se reconoce de qué proveedor es, se elige solo. */
  function changeKey(value: string) {
    setKey(value);
    const guess = detectProvider(value);
    if (guess && guess !== "custom" && guess !== provider) {
      setProvider(guess);
      setDetected(true);
    }
  }

  async function connect() {
    setState("testing");
    setMessage("");
    try {
      const models = await listModels({ provider, key: key.replace(/\s+/g, ""), baseUrl: "" });
      const fallback = info.model;
      const model = models.length && !models.includes(fallback) ? pickModel(provider, models) ?? fallback : fallback;
      updateSettings({
        ai: {
          ...settings.ai,
          enabled: true,
          provider,
          key: key.replace(/\s+/g, ""),
          model,
          features: { ...settings.ai.features, assistant: true },
        },
      });
    } catch (error) {
      setState("error");
      const guess = detectProvider(key);
      setMessage(
        error instanceof Error && error.message === "invalidKey"
          ? guess && guess !== provider
            ? `Esta clave parece de ${PROVIDER_DEFAULTS[guess].label.es}, pero está elegido ${info.label.es}. Elige ${PROVIDER_DEFAULTS[guess].label.es} arriba.`
            : `${info.label.es} no acepta esta clave. Comprueba que la has copiado entera, sin espacios, y que no la has borrado en su página.`
          : FAILURE_TEXT.network,
      );
    }
  }

  return (
    <div className="space-y-3">
      <div className="card-soft space-y-1">
        <p className="font-semibold text-ink">Conecta una IA para usar el asistente</p>
        <p className="hint">
          Se conecta con tu propia clave (API), que es como una contraseña que te da el proveedor. La clave se guarda solo
          en este móvil.
        </p>
      </div>

      <div>
        <p className="label">Proveedor</p>
        <div className="flex flex-wrap gap-2">
          {(["google", "groq", "openai", "anthropic", "openrouter"] as AiProvider[]).map((item) => (
            <Button
              key={item}
              size="sm"
              variant={provider === item ? "primary" : "ghost"}
              onClick={() => {
                setProvider(item);
                setDetected(false);
              }}
            >
              {PROVIDER_DEFAULTS[item].label.es}
            </Button>
          ))}
        </div>
        {detected ? <p className="hint mt-1">He reconocido la clave: es de {info.label.es}.</p> : null}
        {provider === "google" ? (
          <p className="hint mt-1">Recomendado para empezar: tiene un nivel gratuito con una cuenta de Google.</p>
        ) : provider === "groq" ? (
          <p className="hint mt-1">Tiene un nivel gratuito y responde muy rápido. Las claves de Groq empiezan por «gsk_».</p>
        ) : (
          <p className="hint mt-1">Este proveedor cobra por uso (normalmente céntimos al mes con un uso personal).</p>
        )}
      </div>

      <ol className="space-y-1 text-[0.92rem]" style={{ color: "var(--text)" }}>
        <li>
          1. Abre{" "}
          <a href={info.keyUrl} target="_blank" rel="noreferrer" className="font-semibold underline">
            la página de claves de {info.label.es}
          </a>{" "}
          e inicia sesión.
        </li>
        <li>2. Crea una clave nueva y cópiala.</li>
        <li>3. Pégala aquí y pulsa «Conectar».</li>
      </ol>

      <div>
        <label className="label" htmlFor="assistant-key">
          Clave de {info.label.es}
        </label>
        <input
          id="assistant-key"
          className="field"
          type="password"
          autoComplete="off"
          value={key}
          onChange={(event) => changeKey(event.target.value)}
          placeholder="Pega aquí la clave"
        />
      </div>
      <Button block icon="rayo" onClick={connect} disabled={!key.trim() || state === "testing"}>
        {state === "testing" ? "Comprobando…" : "Conectar"}
      </Button>
      {message ? <p className="hint">{message}</p> : null}
      <p className="hint">
        Al usar el asistente, lo que escribes y un resumen de tu día (bloques, tareas y rutinas) se envía a ese proveedor.
        Puedes ver exactamente qué se envía, cambiar el modelo o desconectarlo en{" "}
        <Link href="/settings" className="underline">
          Ajustes → Conexión de IA
        </Link>
        .
      </p>
    </div>
  );
}

/** Si el modelo por defecto no existe, elige uno rápido y barato de la lista. */
function pickModel(provider: AiProvider, models: string[]): string | undefined {
  const prefer: Record<AiProvider, RegExp[]> = {
    google: [/^gemini-flash-latest$/, /^gemini-[\d.]+-flash$/, /flash/],
    openai: [/^gpt-[\d.]+-mini$/, /mini/],
    anthropic: [/haiku/, /sonnet/],
    groq: [/^openai\/gpt-oss-120b$/, /^openai\/gpt-oss-20b$/, /gpt-oss/],
    openrouter: [/^openrouter\/auto$/],
    custom: [],
  };
  for (const pattern of prefer[provider]) {
    const found = [...models].reverse().find((model) => pattern.test(model));
    if (found) return found;
  }
  return undefined;
}
