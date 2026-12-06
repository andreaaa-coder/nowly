"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { blockLabel, todayBlocks, usePlanner } from "@/components/planner-provider";
import { HelpFab } from "@/components/help";
import { AddTaskSheet, ChangeBanner, TYPE_META, blockMinutes } from "@/components/parts";
import { Block, Button, Card, EmptyState, Icon, ScreenTitle, Sheet, Timeline, TimelineItem, Toggle } from "@/components/ui";
import { sharedNavigate } from "@/lib/motion";
import { clockText, hhmmToMinutes, longDate } from "@/lib/model";
import { useRouter } from "next/navigation";
import { useRef } from "react";

export default function TodayPage() {
  const planner = usePlanner();
  const plannerRouter = useRouter();
  const { data, today, now, settings, completeBlock, moveBlock, reorderBlocks, removeBlock, updateBlock, togglePriority, updateTask, t } = planner;
  const [addOpen, setAddOpen] = useState(false);
  const [optionsId, setOptionsId] = useState<string | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const touchTarget = useRef<string | null>(null);

  const allBlocks = useMemo(() => todayBlocks(data, today), [data, today]);
  const blocks = useMemo(
    () => (settings.showBuffers ? allBlocks : allBlocks.filter((block) => block.type === "task" || block.type === "routine")),
    [allBlocks, settings.showBuffers],
  );
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const pending = allBlocks.filter((block) => !block.done && hhmmToMinutes(block.endTime) > nowMinutes);
  const visibleBlocks = settings.lowDemand ? pending.slice(0, 2) : blocks;
  const hiddenCount = settings.lowDemand ? Math.max(0, blocks.length - 2) : 0;
  const priorities = data.tasks.filter((task) => task.priority && task.status !== "done");
  const selected = optionsId ? allBlocks.find((block) => block.id === optionsId) : undefined;
  const selectedTask = selected?.taskId ? data.tasks.find((task) => task.id === selected.taskId) : undefined;
  const firstFuture = blocks.find((block) => hhmmToMinutes(block.startTime) > nowMinutes);

  return (
    <div className="space-y-4">
      <ScreenTitle title="Hoy" subtitle={`${longDate(now)} · ${clockText(now)} · ${blocks.length} bloques`}>
        <div className="flex flex-wrap gap-2 pt-1">
          <Button size="sm" onClick={() => setAddOpen(true)} icon="mas">
            Añadir tarea
          </Button>
          <Link href="/capture" className="btn btn-ghost btn-sm">
            <Icon name="captura" size={16} />
            Capturar
          </Link>
        </div>
      </ScreenTitle>
<div className="flex justify-end"><HelpFab screen="today" /></div>

      {settings.lowDemand ? (
        <Card soft>
          <p className="text-[0.92rem] font-semibold text-ink">Modo de baja demanda</p>
          <p className="hint mt-0.5">
            Se muestran solo los próximos 2 bloques. Puedes salir del modo cuando quieras.
          </p>
        </Card>
      ) : null}

      <ChangeBanner />

      {priorities.length > 0 ? (
        <div className="card-soft">
          <p className="text-[0.72rem] font-bold uppercase tracking-[0.08em] text-muted">Prioridades de hoy</p>
          <ul className="mt-1.5 space-y-1">
            {priorities.map((task) => (
              <li key={task.id} className="flex items-center gap-2 text-[0.92rem] text-ink">
                <Icon name="estrella" size={16} />
                <Link className="underline" href={`/task?id=${task.id}`}>
                  {task.title}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="hint">Puedes marcar hasta 3 prioridades. Ahora mismo no hay ninguna.</p>
      )}

      {blocks.length === 0 ? (
        <EmptyState
          illustration="dia"
          title="Hoy no tiene bloques"
          text="Un día vacío es válido. Si quieres, añade una sola tarea pequeña."
          action={<Button onClick={() => setAddOpen(true)}>Añadir una tarea</Button>}
        />
      ) : (
        <Timeline>
          {visibleBlocks.map((block) => {
            const meta = TYPE_META[block.type];
            const task = block.taskId ? data.tasks.find((item) => item.id === block.taskId) : undefined;
            const isNow = nowMinutes >= hhmmToMinutes(block.startTime) && nowMinutes < hhmmToMinutes(block.endTime);
            const showMarker = firstFuture?.id === block.id;
            const tone =
              block.type === "routine" ? "routine" : block.type === "rest" ? "rest" : block.type === "buffer" ? "buffer" : "accent";
            return (
              <TimelineItem
                key={block.id}
                dotTone={tone}
                marker={
                  showMarker ? (
                    <div className="flex items-center gap-2 py-1" aria-label={`Ahora son las ${clockText(now)}`}>
                      <span
                        className="chip"
                        style={{ backgroundColor: "var(--accent-soft)", color: "var(--accent-strong)", fontWeight: 700 }}
                      >
                        <Icon name="ahora" size={13} />
                        Ahora · {clockText(now)}
                      </span>
                    </div>
                  ) : null
                }
              >
                <div
                  data-block-id={block.id}
                  draggable
                  onDragStart={() => setDragId(block.id)}
                  onDragEnd={() => setDragId(null)}
                  onDragOver={(event) => event.preventDefault()}
                  onDrop={(event) => {
                    event.preventDefault();
                    if (dragId) reorderBlocks(dragId, block.id);
                    setDragId(null);
                  }}
                  onTouchStart={() => {
                    setDragId(block.id);
                    touchTarget.current = null;
                  }}
                  onTouchMove={(event) => {
                    const touch = event.touches[0];
                    if (!touch) return;
                    const element = document
                      .elementFromPoint(touch.clientX, touch.clientY)
                      ?.closest("[data-block-id]");
                    const targetId = element?.getAttribute("data-block-id");
                    if (targetId && targetId !== block.id) touchTarget.current = targetId;
                  }}
                  onTouchEnd={() => {
                    if (dragId && touchTarget.current) reorderBlocks(dragId, touchTarget.current);
                    touchTarget.current = null;
                    setDragId(null);
                  }}
                  style={{ opacity: dragId === block.id ? 0.6 : 1 }}
                >
                  <Block
                    tone={tone}
                    icon={meta.icon}
                    label={meta.label}
                    time={`${block.startTime}–${block.endTime} · ${blockMinutes(block)} min`}
                    title={blockLabel(data, block)}
                    now={isNow}
                    done={block.done}
                    lifted={dragId === block.id}
                    onSummary={() => setOptionsId(block.id)}
                    footer={
                      <>
                        {!block.done ? (
                          <Button variant="secondary" size="sm" onClick={() => completeBlock(block.id)}>
                            <Icon name="check" size={16} />
                            Marcar hecho
                          </Button>
                        ) : null}
                        {task ? (
                          <Link href={`/task?id=${task.id}`} className="btn btn-ghost btn-sm">
                            <Icon name="flecha" size={16} />
                            Pasos
                          </Link>
                        ) : null}
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            const node = document.querySelector(
                              `[data-block-id="${block.id}"] .block-card`,
                            ) as HTMLElement | null;
                            sharedNavigate(plannerRouter.push, "/now", node, "foco-now", settings.motion);
                          }}
                        >
                          <Icon name="ahora" size={16} />
                          Abrir en Ahora
                        </Button>
                      </>
                    }
                  >
                    {task?.doneWhen ? (
                      <p className="hint mt-1">Terminado cuando: {task.doneWhen}</p>
                    ) : null}
                    {block.essential || task?.priority ? (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {block.essential ? (
                          <span className="chip">
                            <Icon name="corazon" size={13} />
                            Esencial
                          </span>
                        ) : null}
                        {task?.priority ? (
                          <span className="chip">
                            <Icon name="estrella" size={13} />
                            Prioridad
                          </span>
                        ) : null}
                      </div>
                    ) : null}
                  </Block>
                </div>
              </TimelineItem>
            );
          })}
        </Timeline>
      )}

      {hiddenCount > 0 ? (
        <p className="hint">
          Hay {hiddenCount} bloques más que no se muestran en modo de baja demanda.
        </p>
      ) : null}

      <Card soft className="space-y-2">
        <p className="text-[0.92rem] font-semibold text-ink">Mover bloques</p>
        <p className="hint">
          Puedes arrastrar un bloque con el ratón o usar los botones Subir y Bajar en Opciones. La app explica
          el cambio y puedes deshacerlo.
        </p>
        <Toggle
          checked={settings.showBuffers}
          onChange={(value) => planner.updateSettings({ showBuffers: value })}
          label="Mostrar tiempo libre y descansos"
          description="Los huecos forman parte del plan."
        />
        {settings.show.review ? (
          <Link href="/review" className="btn btn-ghost btn-sm">
            <Icon name="lista" size={16} />
            {t("today.review")}
          </Link>
        ) : null}
        {settings.show.history ? (
          <Link href="/history" className="btn btn-ghost btn-sm">
            <Icon name="rutina" size={16} />
            {t("today.history")}
          </Link>
        ) : null}
      </Card>

      <Sheet open={Boolean(selected)} onClose={() => setOptionsId(null)} title="Opciones del bloque">
        {selected ? (
          <div className="space-y-2">
            <p className="text-[0.95rem] font-semibold text-ink">{blockLabel(data, selected)}</p>
            <p className="hint">
              {selected.startTime}–{selected.endTime} · {blockMinutes(selected)} min
            </p>
            <Button
              block
              variant="secondary"
              onClick={() => {
                moveBlock(selected.id, -1);
                setOptionsId(null);
              }}
            >
              Subir un bloque
            </Button>
            <Button
              block
              variant="secondary"
              onClick={() => {
                moveBlock(selected.id, 1);
                setOptionsId(null);
              }}
            >
              Bajar un bloque
            </Button>
            <Button
              block
              variant="ghost"
              onClick={() => {
                updateBlock(selected.id, { done: !selected.done });
                setOptionsId(null);
              }}
            >
              {selected.done ? "Marcar como no hecho" : "Marcar como hecho"}
            </Button>
            <Button
              block
              variant="ghost"
              onClick={() => {
                updateBlock(selected.id, { essential: !selected.essential });
                setOptionsId(null);
              }}
            >
              {selected.essential ? "Quitar marca de esencial" : "Marcar como esencial"}
            </Button>
            <Button
              block
              variant="ghost"
              onClick={() => {
                updateBlock(selected.id, { reminders: selected.reminders === false });
                setOptionsId(null);
              }}
            >
              {selected.reminders === false ? t("today.remindersOn") : t("today.remindersOff")}
            </Button>
            {selectedTask ? (
              <>
                <Button
                  block
                  variant="ghost"
                  onClick={() => {
                    togglePriority(selectedTask.id);
                    setOptionsId(null);
                  }}
                >
                  {selectedTask.priority ? "Quitar prioridad" : "Marcar como prioridad"}
                </Button>
                <Button
                  block
                  variant="ghost"
                  onClick={() => {
                    updateTask(selectedTask.id, { bufferAdded: !selectedTask.bufferAdded });
                    setOptionsId(null);
                  }}
                >
                  {selectedTask.bufferAdded ? "Quitar margen del 25%" : "Añadir margen del 25%"}
                </Button>
              </>
            ) : null}
            <Button
              block
              variant="danger"
              onClick={() => {
                removeBlock(selected.id);
                setOptionsId(null);
              }}
            >
              <Icon name="basura" size={18} />
              Quitar el bloque del día
            </Button>
            <Button block variant="quiet" onClick={() => setOptionsId(null)}>
              Cerrar sin cambios
            </Button>
          </div>
        ) : null}
      </Sheet>

      <AddTaskSheet open={addOpen} onClose={() => setAddOpen(false)} />
    </div>
  );
}
