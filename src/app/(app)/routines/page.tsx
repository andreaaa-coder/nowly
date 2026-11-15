"use client";

import { useState } from "react";
import { usePlanner } from "@/components/planner-provider";
import { HelpFab } from "@/components/help";
import { Button, Card, EmptyState, Field, Icon, ScreenTitle, Sheet, type IconName } from "@/components/ui";
import { durationText, type Routine } from "@/lib/model";

const ICONS: Array<{ value: string; label: string; icon: IconName }> = [
  { value: "sol", label: "Mañana", icon: "sol" },
  { value: "escritorio", label: "Trabajo", icon: "escritorio" },
  { value: "luna", label: "Noche", icon: "luna" },
];

function RoutineIcon({ value }: { value: string }) {
  const found = ICONS.find((item) => item.value === value) ?? ICONS[0];
  return <Icon name={found.icon} size={22} />;
}

export default function RoutinesPage() {
  const planner = usePlanner();
  const { data, startRoutineAt, addRoutine, updateRoutine, deleteRoutine, addRoutineStep, updateRoutineStep, removeRoutineStep, moveRoutineStep, showToast, t, locale } = planner;
  const [editorId, setEditorId] = useState<string | "new" | null>(null);
  const [name, setName] = useState("");
  const [icon, setIcon] = useState("sol");
  const [newStepText, setNewStepText] = useState("");
  const [newStepMinutes, setNewStepMinutes] = useState(5);
  const [initialSteps, setInitialSteps] = useState<Array<{ text: string; durationMin: number }>>([]);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [chosenStart, setChosenStart] = useState("09:00");
  const previewRoutine = previewId ? data.routines.find((routine) => routine.id === previewId) : undefined;

  const editing: Routine | undefined = editorId && editorId !== "new" ? data.routines.find((routine) => routine.id === editorId) : undefined;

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
    setInitialSteps([]);
  }

  function close() {
    setEditorId(null);
    setNewStepText("");
  }

  return (
    <div className="space-y-4">
      <ScreenTitle
        title="Rutinas"
        subtitle="Listas de pasos con orden fijo. Al empezar una rutina, sus pasos se añaden al día de hoy."
      >
        <div className="pt-1">
          <Button size="sm" onClick={openNew} icon="mas">
            Nueva rutina
          </Button>
        </div>
      </ScreenTitle>
<div className="flex justify-end"><HelpFab screen="routines" /></div>

      {data.routines.length === 0 ? (
        <EmptyState
          title="No hay rutinas"
          text="Puedes crear una rutina con tres pasos. Por ejemplo: levantarse, beber agua, vestirse."
          action={<Button onClick={openNew}>Crear una rutina</Button>}
        />
      ) : (
        <ul className="space-y-3">
          {data.routines.map((routine) => {
            const total = routine.steps.reduce((sum, step) => sum + step.durationMin, 0);
            return (
              <li key={routine.id}>
                <Card className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent-strong">
                        <RoutineIcon value={routine.icon} />
                      </span>
                      <div className="min-w-0">
                        <p className="text-[1.05rem] font-bold leading-tight text-ink">{routine.name}</p>
                        <p className="hint">
                          {routine.steps.length} pasos · {durationText(total)}
                        </p>
                      </div>
                    </div>
                  </div>
                  <ol className="space-y-0.5">
                    {routine.steps.slice(0, 3).map((step, index) => (
                      <li key={step.id} className="text-[0.88rem] text-muted">
                        {index + 1}. {step.text} · {step.durationMin} min
                      </li>
                    ))}
                    {routine.steps.length > 3 ? (
                      <li className="hint">y {routine.steps.length - 3} pasos más</li>
                    ) : null}
                  </ol>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <Button size="sm" onClick={() => setPreviewId(routine.id)}>
                      <Icon name="flecha" size={16} />
                      {t("routines.start")}
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => openEdit(routine)}>
                      <Icon name="lapiz" size={16} />
                      Editar
                    </Button>
                  </div>
                </Card>
              </li>
            );
          })}
        </ul>
      )}

      <Card soft>
        <p className="text-[0.92rem] font-semibold text-ink">Plantillas editables</p>
        <p className="hint mt-1">
          Las tres rutinas de ejemplo se pueden editar, reordenar o eliminar. No hay rutinas bloqueadas.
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
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl" style={{ backgroundColor: "var(--accent-soft)", color: "var(--accent-strong)" }}>
                <RoutineIcon value={previewRoutine.icon} />
              </span>
              <div className="min-w-0">
                <p className="title" style={{ color: "var(--text)" }}>
                  {previewRoutine.name}
                </p>
                <p className="hint">
                  {previewRoutine.steps.length} {t("routines.steps")} ·{" "}
                  {durationText(previewRoutine.steps.reduce((sum, step) => sum + step.durationMin, 0))}
                </p>
              </div>
            </div>

            <p className="label">{t("routines.previewSteps")}</p>
            <ol className="space-y-1">
              {previewRoutine.steps.map((step, index) => (
                <li key={step.id} className="text-[0.92rem]" style={{ color: "var(--text)" }}>
                  {index + 1}. {step.text} · {step.durationMin} {t("labels.minutes")}
                </li>
              ))}
            </ol>

            <p className="hint">{t("routines.previewNote")}</p>

            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                variant={chosenStart === "now" ? "primary" : "ghost"}
                onClick={() => setChosenStart("now")}
              >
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
        title={editorId === "new" ? "Nueva rutina" : "Editar rutina"}
        footer={
          <div className="flex flex-col gap-2">
            {editorId === "new" ? (
              <Button
                block
                onClick={() => {
                  addRoutine({ name, icon, color: "sage", steps: initialSteps });
                  close();
                }}
                disabled={!name.trim()}
              >
                Crear rutina
              </Button>
            ) : (
              <Button
                block
                onClick={() => {
                  if (editing) updateRoutine(editing.id, { name: name.trim() || editing.name, icon });
                  showToast("Rutina guardada.", { tone: "calm" });
                  close();
                }}
              >
                Guardar nombre e icono
              </Button>
            )}
            <Button block variant="quiet" onClick={close}>
              Cerrar
            </Button>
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
          <div className="space-y-2">
            <p className="label">Pasos en orden</p>
            {initialSteps.map((step, index) => (
              <div key={index} className="flex items-end gap-2">
                <div className="flex-1">
                  <Field label={`Paso ${index + 1}`} htmlFor={`new-step-${index}`}>
                    <input
                      id={`new-step-${index}`}
                      className="field"
                      value={step.text}
                      onChange={(event) => {
                        const next = [...initialSteps];
                        next[index] = { ...step, text: event.target.value };
                        setInitialSteps(next);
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
                        const next = [...initialSteps];
                        next[index] = { ...step, durationMin: Number(event.target.value) };
                        setInitialSteps(next);
                      }}
                    />
                  </Field>
                </div>
              </div>
            ))}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setInitialSteps([...initialSteps, { text: "", durationMin: 5 }])}
            >
              <Icon name="mas" size={16} />
              Añadir otro paso
            </Button>
          </div>
        ) : editing ? (
          <div className="space-y-2">
            <p className="label">Pasos en orden</p>
            <ul className="space-y-2">
              {editing.steps.map((step, index) => (
                <li key={step.id} className="card-soft space-y-1">
                  <Field label={`Paso ${index + 1}`} htmlFor={`step-${step.id}`}>
                    <input
                      id={`step-${step.id}`}
                      className="field"
                      value={step.text}
                      onChange={(event) => updateRoutineStep(editing.id, step.id, { text: event.target.value })}
                    />
                  </Field>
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
                            updateRoutineStep(editing.id, step.id, { durationMin: Number(event.target.value) })
                          }
                        />
                      </Field>
                    </div>
                    <Button variant="quiet" size="sm" onClick={() => moveRoutineStep(editing.id, step.id, -1)}>
                      <Icon name="arriba" size={15} />
                      Subir
                    </Button>
                    <Button variant="quiet" size="sm" onClick={() => moveRoutineStep(editing.id, step.id, 1)}>
                      <Icon name="abajo" size={15} />
                      Bajar
                    </Button>
                    <Button variant="quiet" size="sm" onClick={() => removeRoutineStep(editing.id, step.id)}>
                      <Icon name="basura" size={15} />
                      Quitar
                    </Button>
                  </div>
                </li>
              ))}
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
                  addRoutineStep(editing.id, newStepText, newStepMinutes);
                  setNewStepText("");
                }}
                disabled={!newStepText.trim()}
              >
                Añadir
              </Button>
            </div>
            <Button
              variant="danger"
              block
              onClick={() => {
                deleteRoutine(editing.id);
                close();
              }}
            >
              <Icon name="basura" size={18} />
              Eliminar rutina
            </Button>
          </div>
        ) : null}
      </Sheet>
    </div>
  );
}
