"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { usePlanner } from "@/components/planner-provider";
import { HelpFab } from "@/components/help";
import { Button, Card, EmptyState, Field, Icon, ScreenTitle } from "@/components/ui";
import { getAIService, type TaskCandidate } from "@/lib/ai-service";
import { durationText } from "@/lib/model";

type SpeechRecognitionLike = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
};

export default function CapturePage() {
  const { data, settings, addCapture, removeCapture, markCaptureProcessed, addTask, addBlock, setTaskStatus, showToast, t } = usePlanner();
  const [text, setText] = useState("");
  const [listening, setListening] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [candidates, setCandidates] = useState<TaskCandidate[] | null>(null);
  const [chosen, setChosen] = useState<Record<string, boolean>>({});
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");

  const inbox = data.captures.filter((capture) => !capture.processed);
  const inboxTasks = data.tasks.filter((task) => task.status === "inbox");

  const unsupportedVoice = useMemo(() => {
    if (typeof window === "undefined") return false;
    const w = window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown };
    return !w.SpeechRecognition && !w.webkitSpeechRecognition;
  }, []);

  function toggleDictation() {
    if (typeof window === "undefined") return;
    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Ctor) {
      setVoiceError("Este navegador no permite dictar. Puedes escribir el texto.");
      return;
    }
    setVoiceError(null);
    try {
      const recognition = new Ctor();
      recognition.lang = "es-ES";
      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.onresult = (event) => {
        const transcript = Array.from({ length: event.results.length }, (_, index) => event.results[index][0].transcript).join(" ");
        setText((current) => `${current} ${transcript}`.trim());
      };
      recognition.onend = () => setListening(false);
      recognition.onerror = () => {
        setListening(false);
        setVoiceError("No se ha podido dictar. Puedes escribir el texto.");
      };
      recognition.start();
      setListening(true);
    } catch {
      setVoiceError("No se ha podido dictar. Puedes escribir el texto.");
      setListening(false);
    }
  }

  function saveCapture() {
    if (!text.trim()) return;
    addCapture(text);
    setText("");
  }

  async function compile() {
    if (inbox.length === 0) return;
    const result = await getAIService().compileBrainDump(inbox.map((capture) => capture.text));
    if (result.value.length === 0) {
      showToast(t("capture.compileEmpty"), { tone: "calm" });
      return;
    }
    setCandidates(result.value);
    setChosen({});
    setEditingId(null);
    // Si la conexión remota ha fallado, se explica y se usan las plantillas.
    if (result.notice) showToast(result.notice, { tone: "calm" });
  }

  function finishIfEmpty(next: TaskCandidate[]) {
    if (next.length === 0) {
      inbox.forEach((capture) => markCaptureProcessed(capture.id));
      setCandidates(null);
      showToast("Lista compilada. Nada se añade sin tu confirmación.", { tone: "calm" });
    }
  }

  function accept(candidate: TaskCandidate, titleOverride?: string) {
    addTask({
      title: titleOverride ?? candidate.title,
      doneWhen: candidate.doneWhen,
      estimateMin: candidate.estimateMin,
      estimateSource: "suggested",
      status: "inbox",
    });
    const next = (candidates ?? []).filter((item) => item.id !== candidate.id);
    setCandidates(next);
    finishIfEmpty(next);
    showToast("Añadida a Tareas. Puedes ponerla en hoy cuando quieras.", { tone: "calm" });
  }

  function discard(candidate: TaskCandidate) {
    const next = (candidates ?? []).filter((item) => item.id !== candidate.id);
    setCandidates(next);
    finishIfEmpty(next);
  }

  return (
    <div className="space-y-4">
      <ScreenTitle
        title="Capturar"
        subtitle="Escribe lo que tengas en la cabeza. No hacen falta más datos. Se guarda en la bandeja de entrada."
      />

      <Card className="space-y-3">
        <Field label="Nota nueva" htmlFor="capture-text" hint="No hay campos obligatorios.">
          <textarea
            id="capture-text"
            className="field field-area"
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder="Pedir cita en el dentista"
          />
        </Field>
        <div className="flex flex-col gap-2">
          <Button block onClick={saveCapture} disabled={!text.trim()}>
            <Icon name="captura" size={18} />
            Guardar en la bandeja
          </Button>
          <Button
            block
            variant="ghost"
            onClick={toggleDictation}
            disabled={unsupportedVoice || listening}
          >
            <Icon name="voz" size={18} />
            {listening ? t("capture.dictating") : t("capture.dictate")}
          </Button>
        </div>
        {unsupportedVoice ? (
          <p className="hint">Este navegador no permite dictar. Puedes escribir el texto.</p>
        ) : null}
        {voiceError ? <p className="hint">{voiceError}</p> : null}
      </Card>

      <Card className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[1.05rem] font-bold" style={{ color: "var(--text)" }}>
            {t("capture.inbox")}
          </h2>
          <span className="chip">{`${inbox.length} ${t("capture.notes")}`}</span>
        </div>

        {inbox.length === 0 ? (
          <EmptyState
            title="La bandeja está vacía"
            text="Escribe una nota arriba. Una frase es suficiente."
          />
        ) : (
          <ul className="space-y-2">
            {inbox.map((capture) => (
              <li key={capture.id} className="border-b border-line pb-2 last:border-b-0">
                <p className="text-[0.95rem] leading-snug text-ink">{capture.text}</p>
                <Button variant="quiet" size="sm" onClick={() => removeCapture(capture.id)}>
                  <Icon name="basura" size={15} />
                  Quitar nota
                </Button>
              </li>
            ))}
          </ul>
        )}

        <Button block variant="secondary" onClick={compile} disabled={inbox.length === 0}>
          <Icon name="rayo" size={18} />
          {t("capture.compile")}
        </Button>
        <p className="hint">
          Compilar separa el texto en propuestas de tarea. No se añade nada sin tu confirmación.
        </p>
      </Card>

      {candidates ? (
        <Card className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[1.05rem] font-bold" style={{ color: "var(--text)" }}>
            {t("capture.candidates")}
          </h2>
            <span className="chip">{candidates.length} pendientes</span>
          </div>
          {candidates.length === 0 ? (
            <p className="hint">{t("capture.noneLeft")}</p>
          ) : (
            <>
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              disabled={!candidates.some((candidate) => chosen[candidate.id])}
              onClick={() => {
                const picked = candidates.filter((candidate) => chosen[candidate.id]);
                for (const candidate of picked) {
                  addTask({
                    title: candidate.title,
                    doneWhen: candidate.doneWhen,
                    estimateMin: candidate.estimateMin,
                    estimateSource: "suggested",
                    status: "inbox",
                  });
                }
                const next = candidates.filter((candidate) => !chosen[candidate.id]);
                setCandidates(next);
                setChosen({});
                showToast(t("capture.addedToday"), { tone: "calm" });
              }}
            >
              {t("capture.acceptSelected")}
            </Button>
            {settings.show.library ? (
              <Link href="/library" className="btn btn-ghost btn-sm">
                <Icon name="lista" size={16} />
                {t("capture.openLibrary")}
              </Link>
            ) : null}
          </div>
          <p className="hint">{t("capture.checklistHint")}</p>
          <ul className="space-y-3">
              {candidates.map((candidate) => (
                <li key={candidate.id} className="card-soft">
                  <label className="mb-2 flex items-start gap-2.5">
                    <input
                      type="checkbox"
                      className="mt-1 h-5 w-5"
                      style={{ accentColor: "var(--accent)" }}
                      checked={chosen[candidate.id] ?? false}
                      onChange={(event) => setChosen((current) => ({ ...current, [candidate.id]: event.target.checked }))}
                      aria-label={t("capture.checklistTitle")}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[0.98rem] font-semibold leading-snug" style={{ color: "var(--text)" }}>
                        {candidate.title}
                      </span>
                      <span className="hint">
                        {t("library.estimate")} {durationText(candidate.estimateMin)}
                      </span>
                    </span>
                  </label>
                  {editingId === candidate.id ? (
                    <div className="space-y-2">
                      <Field label="Título de la tarea" htmlFor={`edit-${candidate.id}`}>
                        <input
                          id={`edit-${candidate.id}`}
                          className="field"
                          value={editTitle}
                          onChange={(event) => setEditTitle(event.target.value)}
                        />
                      </Field>
                      <div className="flex flex-wrap gap-2">
                        <Button size="sm" onClick={() => accept(candidate, editTitle)}>
                          Guardar y añadir
                        </Button>
                        <Button size="sm" variant="quiet" onClick={() => setEditingId(null)}>
                          Cancelar
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <p className="text-[0.98rem] font-semibold leading-snug text-ink">{candidate.title}</p>
                      <p className="hint mt-0.5">
                        Estimación {durationText(candidate.estimateMin)} · {candidate.doneWhen}
                      </p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        <Button size="sm" onClick={() => accept(candidate)}>
                          Aceptar
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            setEditingId(candidate.id);
                            setEditTitle(candidate.title);
                          }}
                        >
                          Editar
                        </Button>
                        <Button size="sm" variant="quiet" onClick={() => discard(candidate)}>
                          Descartar
                        </Button>
                      </div>
                    </>
                  )}
                </li>
              ))}
            </ul>
            </>
          )}
        </Card>
      ) : null}

      {inboxTasks.length > 0 ? (
        <Card className="space-y-2">
          <h2 className="text-[1.05rem] font-bold" style={{ color: "var(--text)" }}>
            {t("capture.unplaced")}
          </h2>
          <p className="hint">Poner una tarea en hoy añade un bloque. Puedes quitarlo después.</p>
          <ul className="space-y-2">
            {inboxTasks.map((task) => (
              <li key={task.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2 last:border-b-0">
                <div className="min-w-0">
                  <p className="text-[0.95rem] font-semibold text-ink">{task.title}</p>
                  <p className="hint">Estimación {durationText(task.estimateMin)}</p>
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    addBlock({ type: "task", taskId: task.id, durationMin: task.estimateMin });
                    setTaskStatus(task.id, "today");
                    showToast("Tarea añadida al día de hoy.", { undoLabel: "Deshacer" });
                  }}
                >
                  Poner en hoy
                </Button>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      {!settings.startTwoMinutes ? (
        <p className="hint">
          El botón “Empezar 2 minutos” está desactivado en Ajustes. Puedes activarlo cuando quieras.
        </p>
      ) : null}
    </div>
  );
}
