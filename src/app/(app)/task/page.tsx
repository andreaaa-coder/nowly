"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { usePlanner } from "@/components/planner-provider";
import { HelpFab } from "@/components/help";
import { Button, Card, EmptyState, Field, Icon, ScreenTitle, Sheet, StepDetailSlider, Toggle } from "@/components/ui";
import { getAIService } from "@/lib/ai-service";
import { durationText, secondsText, type StepDetail } from "@/lib/model";

// El identificador llega como ?id=… porque las tareas viven en el dispositivo
// y no se pueden generar páginas estáticas por cada una.
export default function TaskDetailPage() {
  return (
    <Suspense fallback={null}>
      <TaskDetail />
    </Suspense>
  );
}

function TaskDetail() {
  const taskId = useSearchParams().get("id") ?? "";
  const router = useRouter();
  const planner = usePlanner();
  const { data, settings, updateTask, deleteTask, addStep, removeStep, toggleStep, breakIntoSteps, splitStep, setTaskStatus, updateSettings, addBlock, showToast, playCue, stepSource, t, locale } = planner;
  const task = data.tasks.find((item) => item.id === taskId);

  const [title, setTitle] = useState(task?.title ?? "");
  const [doneWhen, setDoneWhen] = useState(task?.doneWhen ?? "");
  const [detail, setDetail] = useState<StepDetail>(settings.stepDetailDefault);
  const [newStep, setNewStep] = useState("");
  const [newMinutes, setNewMinutes] = useState(5);
  const [configOpen, setConfigOpen] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(120);
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerDone, setTimerDone] = useState(false);
  const [promptChoice, setPromptChoice] = useState(false);
  const [choiceMessage, setChoiceMessage] = useState<string | null>(null);

  const [estimateSuggestion, setEstimateSuggestion] = useState<number | null>(null);
  const taskTitle = task?.title ?? "";
  useEffect(() => {
    if (!taskTitle || !settings.estimateSuggestions) return;
    let active = true;
    void getAIService()
      .estimateTime(taskTitle)
      .then((result) => {
        if (active) setEstimateSuggestion(result.value.estimateMin);
      });
    return () => {
      active = false;
    };
  }, [taskTitle, settings.estimateSuggestions]);

  useEffect(() => {
    if (!timerRunning) return;
    const interval = setInterval(() => setSecondsLeft((value) => Math.max(0, value - 1)), 1000);
    return () => clearInterval(interval);
  }, [timerRunning]);

  useEffect(() => {
    if (secondsLeft !== 0 || !timerRunning) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reacción única al llegar a cero
    setTimerRunning(false);
    setTimerDone(true);
    setPromptChoice(true);
    setChoiceMessage(null);
    playCue("end");
  }, [secondsLeft, timerRunning, playCue]);

  if (!task) {
    return (
      <div className="space-y-4">
        <ScreenTitle title="Tarea no encontrada" subtitle="Puede que la hayas eliminado." />
        <EmptyState
          title="Esta tarea ya no existe"
          text="Vuelve a Hoy para ver los bloques del día."
          action={
            <Link href="/today" className="btn btn-primary">
              Ir a Hoy
            </Link>
          }
        />
      </div>
    );
  }

  const pendingStep = task.steps.find((step) => !step.done);
  const paddedEstimate = task.bufferAdded ? Math.round(task.estimateMin * 1.25) : task.estimateMin;

  function saveBasics() {
    updateTask(task!.id, {
      title: title.trim() || task!.title,
      doneWhen: doneWhen.trim() || task!.doneWhen,
    });
    showToast("Tarea guardada.", { tone: "calm" });
  }

  return (
    <div className="space-y-4">
      <Link href="/today" className="btn btn-quiet btn-sm">
        <Icon name="flecha-izq" size={16} />
        Volver a Hoy
      </Link>

      <ScreenTitle title="Ficha de la tarea" subtitle="Aquí se define qué significa estar terminada." />

      <Card className="space-y-3">
        <Field label="Título" htmlFor="detail-title">
          <input id="detail-title" className="field" value={title} onChange={(event) => setTitle(event.target.value)} />
        </Field>
        <Field label="Terminado cuando…" htmlFor="detail-done" hint="Una frase explícita. Se muestra en la vista Ahora.">
          <textarea
            id="detail-done"
            className="field field-area"
            value={doneWhen}
            onChange={(event) => setDoneWhen(event.target.value)}
          />
        </Field>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={saveBasics}>
            Guardar cambios
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              void getAIService()
                .compileBrainDump([task.title])
                .then((result) => {
                  const suggestion =
                    result.value[0]?.doneWhen ?? `«${task.title}» está hecho y lo puedo dejar aquí.`;
                  setDoneWhen(suggestion);
                });
            }}
          >
            Sugerir “terminado cuando”
          </Button>
        </div>
      </Card>

      <Card className="space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-[1.05rem] font-bold" style={{ color: "var(--text)" }}>
              {t("task.estimateLabel")}
            </h2>
            <p className="hint">{t("task.estimateNote")}</p>
          </div>
          <span className="chip">
            {task.estimateSource === "user" ? t("task.estimateSourceUser") : t("task.estimateSourceSuggested")}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="number"
            min={5}
            max={240}
            step={5}
            className="field max-w-[110px]"
            value={task.estimateMin}
            onChange={(event) => updateTask(task.id, { estimateMin: Number(event.target.value), estimateSource: "user" })}
            aria-label={t("task.estimateLabel")}
          />
          <span className="text-[0.95rem]" style={{ color: "var(--text)" }}>
            {t("labels.minutes")}
          </span>
          <span className="chip">
            {t("task.withBuffer")}: {durationText(paddedEstimate)}
          </span>
        </div>
        <Toggle
          checked={task.bufferAdded}
          onChange={(value) => updateTask(task.id, { bufferAdded: value })}
          label="Añadir 25 % de margen"
          description={`Se usará ${durationText(paddedEstimate)} para el bloque del día.`}
        />
        {estimateSuggestion ? (
          <Button
            size="sm"
            variant="secondary"
            onClick={() => updateTask(task.id, { estimateMin: estimateSuggestion, estimateSource: "suggested" })}
          >
            Usar sugerencia: {estimateSuggestion} min
          </Button>
        ) : null}
      </Card>

      <Card className="space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-[1.05rem] font-bold" style={{ color: "var(--text)" }}>
              {t("task.steps")}
            </h2>
            <p className="hint">{t("task.stepsRule")}</p>
          </div>
          <span className="chip">
            {task.steps.filter((step) => step.done).length}/{task.steps.length}
          </span>
        </div>

        <p className="hint" style={{ color: "var(--accent-strong)" }}>
          <span className="font-semibold">{t("task.stepSource")}: </span>
          {stepSource
            ? stepSource.source === "template" && stepSource.templateTitle
              ? t("task.fromTemplateNamed", { n: stepSource.templateTitle })
              : t("task.fromPattern")
            : t("task.noSource")}
        </p>

        {task.steps.length === 0 ? (
          <EmptyState
            title="Todavía no hay pasos"
            text="Puedes dividir la tarea en pasos con una sola pulsación."
            action={
              <Button onClick={() => breakIntoSteps(task.id, detail)} icon="rayo">
                Dividir en pasos
              </Button>
            }
          />
        ) : (
          <ul className="space-y-2">
            {task.steps.map((step, index) => (
              <li key={step.id} className="border-b border-line pb-2 last:border-b-0">
                <label className="flex items-start gap-2.5">
                  <input
                    type="checkbox"
                    checked={step.done}
                    onChange={() => toggleStep(task.id, step.id)}
                    className="mt-1 h-5 w-5 accent-[var(--accent)]"
                    aria-label={`Paso ${index + 1}: ${step.text}`}
                  />
                  <span className="min-w-0 flex-1">
                    <span className={`block text-[0.95rem] leading-snug ${step.done ? "text-muted line-through" : "text-ink"}`}>
                      {step.text}
                    </span>
                    <span className="hint">{step.estimateMin} min</span>
                  </span>
                </label>
                <div className="mt-1 flex flex-wrap gap-1 pl-8">
                  <Button variant="quiet" size="sm" onClick={() => splitStep(task.id, step.id)}>
                    <Icon name="bajar" size={15} />
                    {t("task.simplify")}
                  </Button>
                  <Button variant="quiet" size="sm" onClick={() => removeStep(task.id, step.id)}>
                    <Icon name="basura" size={15} />
                    Quitar
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}

        <div className="space-y-2">
          <StepDetailSlider
            value={detail}
            onChange={(value) => {
              setDetail(value);
              updateSettings({ stepDetailDefault: value });
            }}
            id="step-detail"
          />
          <Button block variant="secondary" onClick={() => breakIntoSteps(task.id, detail)}>
            <Icon name="rayo" size={18} />
            {task.steps.length > 0 ? "Volver a dividir en pasos" : "Dividir en pasos"}
          </Button>
          <p className="hint">Los pasos actuales se sustituirán. Puedes deshacerlo desde el aviso.</p>
        </div>

        <div className="card-soft space-y-2">
          <Field label="Añadir un paso propio" htmlFor="new-step">
            <input
              id="new-step"
              className="field"
              value={newStep}
              onChange={(event) => setNewStep(event.target.value)}
              placeholder="Abrir el documento"
            />
          </Field>
          <div className="flex items-end gap-2">
            <div className="w-24">
              <Field label="Minutos" htmlFor="new-step-min">
                <input
                  id="new-step-min"
                  type="number"
                  min={1}
                  max={90}
                  className="field"
                  value={newMinutes}
                  onChange={(event) => setNewMinutes(Number(event.target.value))}
                />
              </Field>
            </div>
            <Button
              variant="ghost"
              onClick={() => {
                addStep(task.id, newStep, newMinutes);
                setNewStep("");
              }}
              disabled={!newStep.trim()}
            >
              <Icon name="mas" size={18} />
              Añadir paso
            </Button>
          </div>
        </div>
      </Card>

      {settings.startTwoMinutes ? (
        <Card className="space-y-2">
          <h2 className="text-[1.05rem] font-bold text-ink">Empezar 2 minutos</h2>
          {timerDone && !promptChoice ? (
            <p className="font-semibold" style={{ color: "var(--accent-strong)" }}>
              {choiceMessage ?? t("task.twoMinutesDone")}
            </p>
          ) : timerDone && promptChoice ? (
            <p className="font-semibold" style={{ color: "var(--text)" }}>
              {t("task.twoMinutesQuestion")}
            </p>
          ) : (
            <p className="hint">
              {timerRunning ? `Quedan ${secondsText(secondsLeft)}.` : t("task.twoMinutesHint")}
            </p>
          )}
          {timerDone && promptChoice ? (
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                onClick={() => {
                  setPromptChoice(false);
                  setChoiceMessage(t("task.twoMinutesContinued"));
                }}
              >
                {t("task.twoMinutesContinue")}
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setPromptChoice(false);
                  setChoiceMessage(t("task.twoMinutesStopped"));
                }}
              >
                {t("task.twoMinutesStop")}
              </Button>
            </div>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <Button
              onClick={() => {
                setTimerDone(false);
                setSecondsLeft(120);
                setTimerRunning(true);
                playCue("start");
              }}
            >
              <Icon name="reloj" size={18} />
              {timerRunning ? "Reiniciar 2 minutos" : "Empezar 2 minutos"}
            </Button>
            {timerRunning ? (
              <Button variant="ghost" onClick={() => setTimerRunning(false)}>
                Pausar
              </Button>
            ) : null}
            {settings.show.focus ? (
              <Link href={`/focus?minutes=${estimateSuggestion ?? 15}`} className="btn btn-ghost">
                <Icon name="reloj" size={18} />
                {t("task.longTimer")}
              </Link>
            ) : null}
            {settings.show.library ? (
              <Link href="/library" className="btn btn-ghost">
                <Icon name="lista" size={18} />
                {t("task.openLibrary")}
              </Link>
            ) : null}
            <HelpFab screen="task" />
          </div>
        </Card>
      ) : null}

      <Card className="space-y-2">
        <h2 className="text-[1.05rem] font-bold" style={{ color: "var(--text)" }}>
          {t("task.actions")}
        </h2>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            onClick={() => {
              setTaskStatus(task.id, "done");
              showToast("Tarea terminada. Está registrada.", { tone: "calm" });
            }}
          >
            <Icon name="check" size={18} />
            Marcar terminada
          </Button>
          <Button
            variant="ghost"
            onClick={() => {
              addBlock({ type: "task", taskId: task.id, durationMin: paddedEstimate });
              setTaskStatus(task.id, "today");
              showToast("Añadida al día de hoy.", { undoLabel: "Deshacer" });
            }}
          >
            <Icon name="hoy" size={18} />
            Añadir a hoy
          </Button>
          <Button variant="ghost" onClick={() => setConfigOpen(true)}>
            <Icon name="ajustes" size={18} />
            Nivel de detalle por defecto
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              deleteTask(task.id);
              router.push("/today");
            }}
          >
            <Icon name="basura" size={18} />
            Eliminar tarea
          </Button>
        </div>
      </Card>

      <Sheet open={configOpen} onClose={() => setConfigOpen(false)} title="Nivel de detalle por defecto">
        <p className="hint">
          Se guarda en tus ajustes. Nivel 3 es el valor inicial. Nivel 5 crea acciones muy pequeñas.
        </p>
        <StepDetailSlider
          value={settings.stepDetailDefault}
          onChange={(value) => updateSettings({ stepDetailDefault: value })}
        />
        <Button block onClick={() => setConfigOpen(false)}>
          Guardar y cerrar
        </Button>
      </Sheet>

      {pendingStep ? (
        <p className="hint">
          Siguiente paso pendiente: {pendingStep.text} · {durationText(pendingStep.estimateMin)}
        </p>
      ) : null}
      {task.notes ? <p className="hint">Notas: {task.notes}</p> : null}
    </div>
  );
}
