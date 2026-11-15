"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { usePlanner } from "@/components/planner-provider";
import { Button, Field, Sheet, Toggle } from "@/components/ui";
import { getAIService, type TimeEstimate } from "@/lib/ai-service";
import {
  MAX_PRIORITIES,
  hhmmToMinutes,
  minutesToHHMM,
  type Block,
  type BlockType,
} from "@/lib/model";

export const TYPE_META: Record<BlockType, { label: string; icon: "check" | "rutina" | "descanso" | "libre" }> = {
  task: { label: "Tarea", icon: "check" },
  routine: { label: "Rutina", icon: "rutina" },
  rest: { label: "Descanso", icon: "descanso" },
  buffer: { label: "Tiempo libre", icon: "libre" },
};

export function blockTime(block: Block) {
  return `${block.startTime}–${block.endTime}`;
}

export function blockMinutes(block: Block) {
  return Math.max(1, hhmmToMinutes(block.endTime) - hhmmToMinutes(block.startTime));
}

export function ChangeBanner() {
  const { data, undo, undoLabel, settings } = usePlanner();
  const last = data.changeLog[0];
  if (!last || !settings.explainChanges) return null;
  return (
    <div className="card-soft border-l-[5px] border-l-[var(--warm)]" role="status">
      <p className="text-[0.72rem] font-bold uppercase tracking-[0.08em] text-warm">Qué ha cambiado</p>
      <p className="mt-1 text-[0.92rem] font-semibold leading-snug text-ink">{last.what}</p>
      <p className="mt-0.5 hint">{last.why}</p>
      {undoLabel ? (
        <Button variant="ghost" size="sm" className="mt-2" onClick={undo}>
          Deshacer cambio
        </Button>
      ) : null}
    </div>
  );
}

export function nextFreeTime(blocks: Block[], date: string): string {
  const todays = blocks.filter((block) => block.date === date).sort((a, b) => a.startTime.localeCompare(b.startTime));
  if (todays.length === 0) return "09:00";
  const lastEnd = hhmmToMinutes(todays[todays.length - 1].endTime);
  return minutesToHHMM(lastEnd > 21 * 60 ? 9 * 60 : lastEnd + 5);
}

export function AddTaskSheet({
  open,
  onClose,
  defaultTime,
}: {
  open: boolean;
  onClose: () => void;
  defaultTime?: string;
}) {
  const { data, today, settings, addTask, showToast, t } = usePlanner();
  const [title, setTitle] = useState("");
  const [doneWhen, setDoneWhen] = useState("");
  const [estimateMin, setEstimateMin] = useState(20);
  const [estimateSource, setEstimateSource] = useState<"user" | "suggested">("user");
  const [startTime, setStartTime] = useState(defaultTime ?? nextFreeTime(data.blocks, today));
  const [priority, setPriority] = useState(false);
  const [essential, setEssential] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Al abrir la hoja se recalcula la hora libre y se limpia el error previo.
  // Solo en la transición a abierto: si se recalculara en cada cambio de la
  // hora sugerida, se borraría lo que el usuario ya ha escrito.
  const wasOpen = useRef(false);
  const blocksRef = useRef(data.blocks);
  useEffect(() => {
    blocksRef.current = data.blocks;
  }, [data.blocks]);
  useEffect(() => {
    if (!open || wasOpen.current) return;
    wasOpen.current = true;
    setStartTime(defaultTime ?? nextFreeTime(blocksRef.current, today));
    setError(null);
  }, [open, defaultTime, today]);

  // La estimación llega de forma asíncrona desde AIService.
  const [rawEstimate, setEstimate] = useState<TimeEstimate | null>(null);
  const [rawEstimateNotice, setEstimateNotice] = useState<string | null>(null);
  const cleanTitle = title.trim();
  // Si no se pide estimación, se ignora la última recibida (derivado, sin efecto).
  const shouldAsk = settings.estimateSuggestions && cleanTitle.length >= 4;
  const estimate = shouldAsk ? rawEstimate : null;
  const estimateNotice = shouldAsk ? rawEstimateNotice : null;

  useEffect(() => {
    if (!shouldAsk) return;
    let active = true;
    void getAIService()
      .estimateTime(cleanTitle)
      .then((result) => {
        if (!active) return;
        setEstimate(result.value);
        setEstimateNotice(result.notice ?? null);
      });
    return () => {
      active = false;
    };
  }, [shouldAsk, cleanTitle]);

  const suggestion = estimate?.estimateMin ?? null;

  const [rawDoneSuggestion, setDoneSuggestion] = useState<string | null>(null);
  const doneSuggestion = cleanTitle.length >= 4 ? rawDoneSuggestion : null;
  useEffect(() => {
    if (cleanTitle.length < 4) return;
    let active = true;
    void getAIService()
      .compileBrainDump([cleanTitle])
      .then((result) => {
        if (!active) return;
        setDoneSuggestion(result.value[0]?.doneWhen ?? null);
      });
    return () => {
      active = false;
    };
  }, [cleanTitle]);

  const priorityCount = data.tasks.filter((task) => task.priority && task.status !== "done").length;

  function save() {
    if (!title.trim()) {
      setError("Escribe el título de la tarea.");
      return;
    }
    if (priority && priorityCount >= MAX_PRIORITIES) {
      setError(`Ya hay ${MAX_PRIORITIES} prioridades marcadas para hoy.`);
      return;
    }
    const id = addTask(
      {
        title,
        doneWhen:
          doneWhen.trim() ||
          doneSuggestion ||
          `«${title.trim()}» está hecho.`,
        estimateMin,
        estimateSource,
        priority,
        essential,
      },
      { schedule: true, startTime },
    );
    addTaskBufferCheck(id);
    showToast("Tarea añadida al día de hoy.", { tone: "calm" });
    setTitle("");
    setDoneWhen("");
    setError(null);
    onClose();
  }

  function addTaskBufferCheck(_id: string) {
    // El margen del 25% se activa en la ficha de la tarea.
  }

  useEffect(() => {
    if (!open) wasOpen.current = false;
  }, [open]);

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Añadir una tarea"
      footer={
        <div className="flex flex-col gap-2">
          <Button block onClick={save}>
            Añadir al día de hoy
          </Button>
          <Button block variant="quiet" onClick={onClose}>
            Cancelar
          </Button>
        </div>
      }
    >
      <Field label="Título de la tarea" htmlFor="task-title" hint="Una frase corta. Se puede editar después.">
        <input
          id="task-title"
          className="field"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="Llamar a la farmacia"
        />
      </Field>

      <Field
        label="Terminado cuando…"
        htmlFor="task-done"
        hint="Define qué significa que está hecho. Si está vacío, se usa una sugerencia."
      >
        <textarea
          id="task-done"
          className="field field-area"
          value={doneWhen}
          onChange={(event) => setDoneWhen(event.target.value)}
          placeholder="He llamado y he anotado la respuesta."
        />
      </Field>
      {doneSuggestion && !doneWhen ? (
        <Button variant="ghost" size="sm" onClick={() => setDoneWhen(doneSuggestion)}>
          Usar sugerencia de “terminado cuando”
        </Button>
      ) : null}

      <Field label={`${t("task.estimateLabel")} · ${t("labels.minutes")}`} htmlFor="task-estimate" hint={t("task.estimateNote")}>
        <input
          id="task-estimate"
          type="number"
          min={5}
          max={240}
          step={5}
          className="field"
          value={estimateMin}
          onChange={(event) => {
            setEstimateMin(Number(event.target.value));
            setEstimateSource("user");
          }}
        />
      </Field>
      {suggestion ? (
        <div className="card-soft flex flex-wrap items-center justify-between gap-2">
          <p className="hint">
            {estimate?.matchedTemplateTitle
              ? t("task.fromTemplateNamed", { n: estimate.matchedTemplateTitle })
              : t("task.fromPattern")}{" "}
            · {suggestion} {t("labels.minutes")}
          </p>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              setEstimateMin(suggestion);
              setEstimateSource("suggested");
            }}
          >
            Usar {suggestion} min
          </Button>
        </div>
      ) : null}

      <Field label="Hora de inicio" htmlFor="task-start" hint="La app no cambia la hora sin avisarte.">
        <input
          id="task-start"
          type="time"
          className="field"
          value={startTime}
          onChange={(event) => setStartTime(event.target.value)}
        />
      </Field>

      <div className="card-soft">
        <Toggle
          checked={priority}
          onChange={setPriority}
          label="Marcar como prioridad"
          description={`Máximo ${MAX_PRIORITIES} prioridades al día. Ahora hay ${priorityCount}.`}
        />
        <Toggle
          checked={essential}
          onChange={setEssential}
          label="Marcar como esencial"
          description="Solo lo esencial puede avisar en modo de baja demanda."
        />
      </div>

      {error ? (
        <p className="card-soft border-l-[5px] border-l-[var(--warm)] text-[0.9rem] text-ink" role="alert">
          {error}
        </p>
      ) : null}
    </Sheet>
  );
}
