"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { usePlanner } from "@/components/planner-provider";
import { HelpFab } from "@/components/help";
import { Button, Card, EmptyState, Field, Icon, OptionGroup, ScreenTitle, Sheet, Toggle, type IconName } from "@/components/ui";
import { durationText, type Routine, type RoutineSchedule, type RoutineSupport } from "@/lib/model";
import {
  PROFILE_LABEL,
  WEEKDAYS,
  activeRunToday,
  activeSteps,
  isRelevant,
  orderedSteps,
  profileOf,
  scheduleText,
  supportFor,
  totalMinutes,
} from "@/lib/routine-support";

const ICONS: Array<{ value: string; label: string; icon: IconName }> = [
  { value: "sol", label: "Mañana", icon: "sol" },
  { value: "escritorio", label: "Trabajo", icon: "escritorio" },
  { value: "luna", label: "Noche", icon: "luna" },
  { value: "descanso", label: "Descanso", icon: "descanso" },
  { value: "energia", label: "Energía", icon: "energia" },
  { value: "corazon", label: "Cuidarse", icon: "corazon" },
  { value: "lista", label: "Tareas", icon: "lista" },
  { value: "estrella", label: "Especial", icon: "estrella" },
];

function RoutineIcon({ value }: { value: string }) {
  const found = ICONS.find((item) => item.value === value) ?? ICONS[0];
  return <Icon name={found.icon} size={22} />;
}

const DEFAULT_SCHEDULE: RoutineSchedule = { enabled: true, days: [1, 2, 3, 4, 5], time: "08:00", autoAdd: false };

export default function RoutinesPage() {
  const planner = usePlanner();
  const { data, settings, today, startRoutineAt, addRoutine, updateRoutine, showToast, t, locale } = planner;
  const [editorId, setEditorId] = useState<string | "new" | null>(null);
  const [name, setName] = useState("");
  const [icon, setIcon] = useState("sol");
  const [initialSteps, setInitialSteps] = useState<Array<{ text: string; durationMin: number }>>([]);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [chosenStart, setChosenStart] = useState("09:00");
  const previewRoutine = previewId ? data.routines.find((routine) => routine.id === previewId) : undefined;
  const editing: Routine | undefined =
    editorId && editorId !== "new" ? data.routines.find((routine) => routine.id === editorId) : undefined;
  const profileLabel = PROFILE_LABEL[profileOf(settings.preset)];

  function openNew() {
    setEditorId("new");
    setName("");
    setIcon("sol");
    setInitialSteps([{ text: "", durationMin: 5 }]);
  }

  function openEdit(routine: Routine) {
    setEditorId(routine.id);
    setName(routine.name);
    setIcon(routine.icon);
  }

  function close() {
    if (editing && (name.trim() !== editing.name || icon !== editing.icon)) {
      updateRoutine(editing.id, { name: name.trim() || editing.name, icon });
    }
    setEditorId(null);
  }

  return (
    <div className="space-y-4">
      <ScreenTitle
        title="Rutinas"
        subtitle="Pasos en orden fijo. Puedes hacerlas paso a paso, con avisos y ayudas a tu medida."
      >
        <div className="pt-1">
          <Button size="sm" onClick={openNew} icon="mas">
            Nueva rutina
          </Button>
        </div>
      </ScreenTitle>
      <div className="flex justify-end">
        <HelpFab screen="routines" />
      </div>

      {data.routines.length === 0 ? (
        <EmptyState
          title="No hay rutinas"
          text="Puedes crear una rutina con tres pasos. Por ejemplo: levantarse, beber agua, vestirse."
          action={<Button onClick={openNew}>Crear una rutina</Button>}
        />
      ) : (
        <ul className="space-y-3">
          {data.routines.map((routine) => {
            const support = supportFor(routine, settings.preset);
            const steps = orderedSteps(routine);
            const total = totalMinutes(steps, support.bufferMin);
            const when = scheduleText(routine);
            const run = activeRunToday(data.runs, routine.id, today);
            const runSteps = run ? activeSteps(routine, run.minimal) : [];
            return (
              <li key={routine.id}>
                <Card className="space-y-2">
                  <div className="flex items-start gap-2.5">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent-strong">
                      <RoutineIcon value={routine.icon} />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[1.05rem] font-bold leading-tight text-ink">{routine.name}</p>
                      <p className="hint">
                        {steps.length} pasos · {durationText(total)}
                        {steps.some((step) => step.optional) ? ` · mínima: ${activeSteps(routine, true).length} pasos` : ""}
                      </p>
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        {when ? (
                          <span className="chip">
                            <Icon name="reloj" size={13} />
                            {when}
                            {routine.schedule?.autoAdd ? " · entra sola en Hoy" : ""}
                          </span>
                        ) : null}
                        <span className="chip">
                          {routine.support ? "Ayudas a tu medida" : `Ayudas del perfil (${profileLabel})`}
                        </span>
                      </div>
                    </div>
                  </div>
                  <ol className="space-y-0.5">
                    {steps.slice(0, 3).map((step, index) => (
                      <li key={step.id} className="text-[0.88rem] text-muted">
                        {index + 1}. {step.text} · {step.durationMin} min{step.optional ? " · opcional" : ""}
                      </li>
                    ))}
                    {steps.length > 3 ? <li className="hint">y {steps.length - 3} pasos más</li> : null}
                  </ol>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {run ? (
                      <Link href={`/routine-run?run=${run.id}`} className="btn btn-primary btn-sm">
                        <Icon name="flecha" size={16} />
                        Seguir (paso {Math.min(run.stepIndex + 1, runSteps.length)} de {runSteps.length})
                      </Link>
                    ) : (
                      <Link href={`/routine-run?routine=${routine.id}`} className="btn btn-primary btn-sm">
                        <Icon name="flecha" size={16} />
                        Hacer paso a paso
                      </Link>
                    )}
                    <Button size="sm" variant="ghost" onClick={() => setPreviewId(routine.id)}>
                      <Icon name="hoy" size={16} />
                      Añadir a Hoy
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => openEdit(routine)}>
                      <Icon name="lapiz" size={16} />
                      Editar y ajustar
                    </Button>
                  </div>
                </Card>
              </li>
            );
          })}
        </ul>
      )}

      <Card soft>
        <p className="text-[0.92rem] font-semibold text-ink">A tu medida</p>
        <p className="hint mt-1">
          Cada rutina usa las ayudas recomendadas para tu perfil ({profileLabel}). En «Editar y ajustar» puedes cambiar
          cuándo se repite, qué avisos recibes y cómo se ve el tiempo. Nada está bloqueado.
        </p>
      </Card>

      {/* Vista previa antes de añadir nada al día */}
      <Sheet
        open={previewId !== null}
        onClose={() => setPreviewId(null)}
        title={t("routines.previewTitle")}
        footer={
          <div className="flex flex-col gap-2">
            <Button
              block
              onClick={() => {
                if (previewRoutine) startRoutineAt(previewRoutine.id, chosenStart);
                setPreviewId(null);
              }}
            >
              {t("routines.previewConfirm")}
            </Button>
            <Button block variant="quiet" onClick={() => setPreviewId(null)}>
              {t("action.closeNoChange")}
            </Button>
          </div>
        }
      >
        {previewRoutine ? (
          <div className="space-y-3">
            <div className="card-soft flex items-center gap-2.5">
              <span
                className="grid h-10 w-10 shrink-0 place-items-center rounded-xl"
                style={{ backgroundColor: "var(--accent-soft)", color: "var(--accent-strong)" }}
              >
                <RoutineIcon value={previewRoutine.icon} />
              </span>
              <div className="min-w-0">
                <p className="title" style={{ color: "var(--text)" }}>
                  {previewRoutine.name}
                </p>
                <p className="hint">
                  {previewRoutine.steps.length} {t("routines.steps")} ·{" "}
                  {durationText(totalMinutes(previewRoutine.steps, supportFor(previewRoutine, settings.preset).bufferMin))}
                </p>
              </div>
            </div>

            <p className="label">{t("routines.previewSteps")}</p>
            <ol className="space-y-1">
              {orderedSteps(previewRoutine).map((step, index) => (
                <li key={step.id} className="text-[0.92rem]" style={{ color: "var(--text)" }}>
                  {index + 1}. {step.text} · {step.durationMin} {t("labels.minutes")}
                </li>
              ))}
            </ol>

            <p className="hint">{t("routines.previewNote")}</p>

            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant={chosenStart === "now" ? "primary" : "ghost"} onClick={() => setChosenStart("now")}>
                {t("routines.previewNow")}
              </Button>
            </div>
            <Field label={t("routines.previewAt")} htmlFor="routine-start">
              <input
                id="routine-start"
                type="time"
                className="field"
                value={chosenStart === "now" ? "" : chosenStart}
                onChange={(event) => setChosenStart(event.target.value || "now")}
                aria-label={t("routines.previewAt")}
              />
            </Field>
            <p className="hint">{locale === "es" ? "Nada se añade hasta que confirmes." : "Nothing is added until you confirm."}</p>
          </div>
        ) : null}
      </Sheet>

      <Sheet
        open={editorId !== null}
        onClose={close}
        title={editorId === "new" ? "Nueva rutina" : "Editar y ajustar"}
        footer={
          <div className="flex flex-col gap-2">
            {editorId === "new" ? (
              <Button
                block
                onClick={() => {
                  const id = addRoutine({ name, icon, color: "sage", steps: initialSteps });
                  if (id) {
                    // Se abre el editor completo para poder ajustar horario y ayudas.
                    setEditorId(id);
                    showToast("Rutina creada. Ahora puedes ajustar cuándo y cómo te ayuda.", { tone: "calm" });
                  }
                }}
                disabled={!name.trim()}
              >
                Crear rutina
              </Button>
            ) : (
              <Button block onClick={close}>
                Listo
              </Button>
            )}
          </div>
        }
      >
        <Field label="Nombre de la rutina" htmlFor="routine-name">
          <input id="routine-name" className="field" value={name} onChange={(event) => setName(event.target.value)} />
        </Field>

        <div>
          <p className="label">Icono</p>
          <div className="flex flex-wrap gap-2">
            {ICONS.map((item) => (
              <button
                key={item.value}
                type="button"
                onClick={() => setIcon(item.value)}
                aria-pressed={icon === item.value}
                className={`btn btn-sm ${icon === item.value ? "btn-primary" : "btn-ghost"}`}
              >
                <Icon name={item.icon} size={16} />
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {editorId === "new" ? (
          <NewSteps steps={initialSteps} onChange={setInitialSteps} />
        ) : editing ? (
          <RoutineEditor routine={editing} onDeleted={() => setEditorId(null)} />
        ) : null}
      </Sheet>
    </div>
  );
}

/* --------------------------- Rutina nueva --------------------------- */

function NewSteps({
  steps,
  onChange,
}: {
  steps: Array<{ text: string; durationMin: number }>;
  onChange: (steps: Array<{ text: string; durationMin: number }>) => void;
}) {
  return (
    <div className="space-y-2">
      <p className="label">Pasos en orden</p>
      {steps.map((step, index) => (
        <div key={index} className="flex items-end gap-2">
          <div className="flex-1">
            <Field label={`Paso ${index + 1}`} htmlFor={`new-step-${index}`}>
              <input
                id={`new-step-${index}`}
                className="field"
                value={step.text}
                onChange={(event) => {
                  const next = [...steps];
                  next[index] = { ...step, text: event.target.value };
                  onChange(next);
                }}
                placeholder="Beber agua"
              />
            </Field>
          </div>
          <div className="w-20">
            <Field label="Min" htmlFor={`new-min-${index}`}>
              <input
                id={`new-min-${index}`}
                type="number"
                min={1}
                max={90}
                className="field"
                value={step.durationMin}
                onChange={(event) => {
                  const next = [...steps];
                  next[index] = { ...step, durationMin: Number(event.target.value) };
                  onChange(next);
                }}
              />
            </Field>
          </div>
        </div>
      ))}
      <Button variant="ghost" size="sm" onClick={() => onChange([...steps, { text: "", durationMin: 5 }])}>
        <Icon name="mas" size={16} />
        Añadir otro paso
      </Button>
      <p className="hint">Después de crearla podrás elegir cuándo se repite y qué ayudas quieres.</p>
    </div>
  );
}

/* --------------------------- Editor completo --------------------------- */

function EditorSection({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="space-y-2 border-t border-line pt-4">
      <p className="text-[1rem] font-bold text-ink">{title}</p>
      {hint ? <p className="hint">{hint}</p> : null}
      {children}
    </section>
  );
}

function RoutineEditor({ routine, onDeleted }: { routine: Routine; onDeleted: () => void }) {
  const {
    settings,
    updateRoutine,
    deleteRoutine,
    addRoutineStep,
    updateRoutineStep,
    removeRoutineStep,
    moveRoutineStep,
  } = usePlanner();
  const [newStepText, setNewStepText] = useState("");
  const [newStepMinutes, setNewStepMinutes] = useState(5);
  const [openNotes, setOpenNotes] = useState<Record<string, boolean>>({});
  const [confirmDelete, setConfirmDelete] = useState(false);
  const preset = settings.preset;
  const support = supportFor(routine, preset);
  const steps = orderedSteps(routine);
  const schedule = routine.schedule ?? { ...DEFAULT_SCHEDULE, enabled: false };
  const notesRelevant = isRelevant("notes", preset);
  const profileLabel = PROFILE_LABEL[profileOf(preset)];

  function setSupport<K extends keyof RoutineSupport>(key: K, value: RoutineSupport[K]) {
    updateRoutine(routine.id, { support: { ...support, [key]: value } });
  }
  function setSchedule(patch: Partial<RoutineSchedule>) {
    updateRoutine(routine.id, { schedule: { ...schedule, ...patch } });
  }

  // Cada opción de ayuda: las de tu perfil a la vista; el resto, en «Más opciones».
  const controls: Array<{ key: keyof RoutineSupport; node: ReactNode }> = [
    {
      key: "preWarnMin",
      node: (
        <OptionGroup
          label="Aviso antes de empezar"
          value={String(support.preWarnMin)}
          onChange={(value) => setSupport("preWarnMin", Number(value))}
          options={[
            { value: "0", label: "Sin aviso" },
            { value: "5", label: "5 min" },
            { value: "10", label: "10 min" },
            { value: "15", label: "15 min" },
          ]}
        />
      ),
    },
    {
      key: "startNudge",
      node: (
        <Toggle
          checked={support.startNudge}
          onChange={(value) => setSupport("startNudge", value)}
          label="Aviso a la hora de empezar"
          description="Una notificación que te recoge y abre el modo paso a paso."
        />
      ),
    },
    {
      key: "tinyStart",
      node: (
        <Toggle
          checked={support.tinyStart}
          onChange={(value) => setSupport("tinyStart", value)}
          label="Arranque mínimo"
          description="Al empezar solo ves el primer paso. Lo demás, cuando llegues."
        />
      ),
    },
    {
      key: "showSequence",
      node: (
        <Toggle
          checked={support.showSequence}
          onChange={(value) => setSupport("showSequence", value)}
          label="Ver toda la secuencia antes de empezar"
          description="Saber exactamente qué va a pasar y en qué orden."
        />
      ),
    },
    {
      key: "stepCues",
      node: (
        <Toggle
          checked={support.stepCues}
          onChange={(value) => setSupport("stepCues", value)}
          label="Avisos de transición entre pasos"
          description="Un aviso suave 1 minuto antes de acabar un paso y otro al acabar su tiempo, también con el móvil bloqueado."
        />
      ),
    },
    {
      key: "showNext",
      node: (
        <Toggle
          checked={support.showNext}
          onChange={(value) => setSupport("showNext", value)}
          label="Mostrar siempre qué viene después"
          description="Debajo del paso actual: «Después: …»."
        />
      ),
    },
    {
      key: "stepTimer",
      node: (
        <OptionGroup<RoutineSupport["stepTimer"]>
          label="Cómo se ve el tiempo de cada paso"
          value={support.stepTimer}
          onChange={(value) => setSupport("stepTimer", value)}
          options={[
            { value: "countdown", label: "Cuenta atrás" },
            { value: "elapsed", label: "Tiempo que llevas" },
            { value: "calm", label: "Tranquilo (sin números)" },
            { value: "none", label: "Sin tiempo" },
          ]}
        />
      ),
    },
    {
      key: "timeCheck",
      node: (
        <Toggle
          checked={support.timeCheck}
          onChange={(value) => setSupport("timeCheck", value)}
          label="Avisarme si voy con retraso"
          description="«Vas unos 5 min por detrás». Ayuda a notar el tiempo que se escapa."
        />
      ),
    },
    {
      key: "bufferMin",
      node: (
        <OptionGroup
          label="Margen entre pasos"
          value={String(support.bufferMin)}
          onChange={(value) => setSupport("bufferMin", Number(value))}
          options={[
            { value: "0", label: "Sin margen" },
            { value: "2", label: "2 min" },
            { value: "5", label: "5 min" },
          ]}
        />
      ),
    },
    {
      key: "offerMinimal",
      node: (
        <Toggle
          checked={support.offerMinimal}
          onChange={(value) => setSupport("offerMinimal", value)}
          label="Ofrecer la versión mínima"
          description="Sin los pasos opcionales. Se recomienda sola si marcas poca energía o mucha carga sensorial."
        />
      ),
    },
    {
      key: "planB",
      node: (
        <Field
          label="Plan B: qué hacer si algo cambia"
          htmlFor={`planb-${routine.id}`}
          hint="Se ve durante la rutina. Ejemplo: «Si no hay leche, tostadas con aceite»."
        >
          <textarea
            id={`planb-${routine.id}`}
            className="field field-area"
            value={support.planB}
            onChange={(event) => setSupport("planB", event.target.value)}
          />
        </Field>
      ),
    },
    {
      key: "reward",
      node: (
        <Field label="Recompensa al terminar" htmlFor={`reward-${routine.id}`} hint="Algo pequeño que te apetezca. Opcional.">
          <input
            id={`reward-${routine.id}`}
            className="field"
            value={support.reward}
            onChange={(event) => setSupport("reward", event.target.value)}
            placeholder="Un capítulo de mi serie"
          />
        </Field>
      ),
    },
    {
      key: "celebrate",
      node: (
        <Toggle
          checked={support.celebrate}
          onChange={(value) => setSupport("celebrate", value)}
          label="Celebración al terminar"
          description="Una pequeña animación (respeta tu ajuste de movimiento)."
        />
      ),
    },
    {
      key: "variety",
      node: (
        <Toggle
          checked={support.variety}
          onChange={(value) => setSupport("variety", value)}
          label="Frases de ánimo que cambian cada día"
          description="Un poco de novedad para que no se haga aburrido."
        />
      ),
    },
  ];
  const mine = controls.filter((control) => isRelevant(control.key, preset));
  const others = controls.filter((control) => !isRelevant(control.key, preset));

  return (
    <div className="space-y-4">
      <EditorSection title="Pasos en orden">
        <ul className="space-y-2">
          {steps.map((step, index) => {
            const showNote = notesRelevant || Boolean(step.note) || openNotes[step.id];
            return (
              <li key={step.id} className="card-soft space-y-1">
                <Field label={`Paso ${index + 1}`} htmlFor={`step-${step.id}`}>
                  <input
                    id={`step-${step.id}`}
                    className="field"
                    value={step.text}
                    onChange={(event) => updateRoutineStep(routine.id, step.id, { text: event.target.value })}
                  />
                </Field>
                {showNote ? (
                  <Field label="Nota (opcional)" htmlFor={`note-${step.id}`}>
                    <input
                      id={`note-${step.id}`}
                      className="field"
                      value={step.note ?? ""}
                      onChange={(event) => updateRoutineStep(routine.id, step.id, { note: event.target.value })}
                      placeholder="Qué necesitas, dónde está, cómo se hace"
                    />
                  </Field>
                ) : null}
                <Toggle
                  checked={Boolean(step.optional)}
                  onChange={(value) => updateRoutineStep(routine.id, step.id, { optional: value })}
                  label="Paso opcional"
                  description="Se quita en la versión mínima."
                />
                <div className="flex flex-wrap items-end gap-2">
                  <div className="w-24">
                    <Field label="Minutos" htmlFor={`min-${step.id}`}>
                      <input
                        id={`min-${step.id}`}
                        type="number"
                        min={1}
                        max={90}
                        className="field"
                        value={step.durationMin}
                        onChange={(event) =>
                          updateRoutineStep(routine.id, step.id, { durationMin: Math.max(1, Number(event.target.value) || 1) })
                        }
                      />
                    </Field>
                  </div>
                  <Button variant="quiet" size="sm" onClick={() => moveRoutineStep(routine.id, step.id, -1)}>
                    <Icon name="arriba" size={15} />
                    Subir
                  </Button>
                  <Button variant="quiet" size="sm" onClick={() => moveRoutineStep(routine.id, step.id, 1)}>
                    <Icon name="abajo" size={15} />
                    Bajar
                  </Button>
                  {!showNote ? (
                    <Button variant="quiet" size="sm" onClick={() => setOpenNotes({ ...openNotes, [step.id]: true })}>
                      <Icon name="lapiz" size={15} />
                      Nota
                    </Button>
                  ) : null}
                  <Button variant="quiet" size="sm" onClick={() => removeRoutineStep(routine.id, step.id)}>
                    <Icon name="basura" size={15} />
                    Quitar
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
        <div className="flex items-end gap-2">
          <div className="flex-1">
            <Field label="Nuevo paso" htmlFor="routine-new-step">
              <input
                id="routine-new-step"
                className="field"
                value={newStepText}
                onChange={(event) => setNewStepText(event.target.value)}
                placeholder="Preparar la ropa"
              />
            </Field>
          </div>
          <div className="w-20">
            <Field label="Min" htmlFor="routine-new-min">
              <input
                id="routine-new-min"
                type="number"
                min={1}
                max={90}
                className="field"
                value={newStepMinutes}
                onChange={(event) => setNewStepMinutes(Number(event.target.value))}
              />
            </Field>
          </div>
          <Button
            variant="ghost"
            onClick={() => {
              addRoutineStep(routine.id, newStepText, newStepMinutes);
              setNewStepText("");
            }}
            disabled={!newStepText.trim()}
          >
            Añadir
          </Button>
        </div>
      </EditorSection>

      <EditorSection
        title="Cuándo"
        hint="Solo en este móvil. Si se repite, te avisa aunque no abras la app."
      >
        <Toggle
          checked={schedule.enabled}
          onChange={(value) => setSchedule({ enabled: value })}
          label="Se repite"
          description={schedule.enabled ? scheduleText({ ...routine, schedule }) ?? "Elige al menos un día." : "Ahora solo la empiezas tú."}
        />
        {schedule.enabled ? (
          <>
            <div>
              <p className="label">Días</p>
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Días">
                {WEEKDAYS.map((day) => {
                  const on = schedule.days.includes(day.value);
                  return (
                    <button
                      key={day.value}
                      type="button"
                      aria-pressed={on}
                      aria-label={day.long}
                      onClick={() =>
                        setSchedule({
                          days: on ? schedule.days.filter((value) => value !== day.value) : [...schedule.days, day.value],
                        })
                      }
                      className={`btn btn-sm ${on ? "btn-primary" : "btn-ghost"}`}
                      style={{ minWidth: 44 }}
                    >
                      {day.short}
                    </button>
                  );
                })}
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                <Button size="sm" variant="quiet" onClick={() => setSchedule({ days: [1, 2, 3, 4, 5] })}>
                  Lunes a viernes
                </Button>
                <Button size="sm" variant="quiet" onClick={() => setSchedule({ days: [6, 0] })}>
                  Fines de semana
                </Button>
                <Button size="sm" variant="quiet" onClick={() => setSchedule({ days: [0, 1, 2, 3, 4, 5, 6] })}>
                  Todos
                </Button>
              </div>
            </div>
            <Field label="Hora" htmlFor={`time-${routine.id}`}>
              <input
                id={`time-${routine.id}`}
                type="time"
                className="field"
                value={schedule.time}
                onChange={(event) => event.target.value && setSchedule({ time: event.target.value })}
              />
            </Field>
            <Toggle
              checked={schedule.autoAdd}
              onChange={(value) => setSchedule({ autoAdd: value })}
              label="Añadirla sola a Hoy"
              description="Aparece en tu día a esa hora sin tener que hacer nada. Si la quitas un día, ese día no vuelve."
            />
          </>
        ) : null}
      </EditorSection>

      <EditorSection
        title="Cómo te ayuda"
        hint={
          routine.support
            ? "Ayudas personalizadas para esta rutina."
            : `Ahora usa las recomendadas para tu perfil (${profileLabel}). Si cambias algo, solo cambia en esta rutina.`
        }
      >
        {mine.map((control) => (
          <div key={control.key}>{control.node}</div>
        ))}
        {others.length > 0 ? (
          <details className="card-soft rounded-[var(--radius)] p-3">
            <summary className="cursor-pointer font-semibold">Más opciones ({others.length})</summary>
            <p className="hint mt-1">Menos habituales para tu perfil, pero disponibles.</p>
            <div className="mt-2 space-y-2">
              {others.map((control) => (
                <div key={control.key}>{control.node}</div>
              ))}
            </div>
          </details>
        ) : null}
        {routine.support ? (
          <Button variant="ghost" size="sm" onClick={() => updateRoutine(routine.id, { support: undefined })}>
            Volver a las ayudas del perfil
          </Button>
        ) : null}
      </EditorSection>

      <div className="border-t border-line pt-4">
        {confirmDelete ? (
          <div className="card-soft space-y-2">
            <p className="font-semibold text-ink">¿Eliminar «{routine.name}»?</p>
            <Button
              variant="danger"
              block
              onClick={() => {
                deleteRoutine(routine.id);
                onDeleted();
              }}
            >
              Sí, eliminar
            </Button>
            <Button variant="quiet" block onClick={() => setConfirmDelete(false)}>
              Cancelar
            </Button>
          </div>
        ) : (
          <Button variant="danger" block onClick={() => setConfirmDelete(true)}>
            <Icon name="basura" size={18} />
            Eliminar rutina
          </Button>
        )}
      </div>
    </div>
  );
}
