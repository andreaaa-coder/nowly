"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { blockLabel, currentBlock, nextAfter, usePlanner } from "@/components/planner-provider";
import { AddTaskSheet, blockMinutes, TYPE_META } from "@/components/parts";
import { HelpFab } from "@/components/help";
import { Block, Button, Card, EmptyState, Icon, Ring, ScreenTitle, Sheet } from "@/components/ui";
import { celebrate, sharedNavigate } from "@/lib/motion";
import { clockText, hhmmToMinutes, longDate, minutesToHHMM, secondsText } from "@/lib/model";

export default function NowPage() {
  const planner = usePlanner();
  const {
    data,
    today,
    now,
    settings,
    completeBlock,
    startBlock,
    breakIntoSteps,
    reduceToTwoMinutes,
    moveBlockToLater,
    setLowDemand,
    addBlock,
    addTask,
    showToast,
  } = planner;
  const router = useRouter();
  const [stuckOpen, setStuckOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  // Se guarda el identificador del bloque descartado, así no hace falta
  // reiniciar el estado con un efecto cuando cambia el bloque.
  const [dismissedKey, setDismissedKey] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const cardRef = useRef<HTMLDivElement>(null);

  // El anillo se actualiza cada segundo con una transición lineal: nunca salta.
  useEffect(() => {
    const timer = setInterval(() => setTick((value) => value + 1), 1000);
    return () => clearInterval(timer);
  }, []);

  const pick = useMemo(() => currentBlock(data, today, now), [data, today, now]);
  const block = pick.block;
  const task = block?.taskId ? data.tasks.find((item) => item.id === block.taskId) : undefined;
  const next = block ? nextAfter(data, today, block.id) : null;
  const nextTask = next?.taskId ? data.tasks.find((item) => item.id === next.taskId) : undefined;

  const startedAt = block ? hhmmToMinutes(block.startTime) : 0;
  const endsAt = block ? hhmmToMinutes(block.endTime) : 0;
  const nowSeconds = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();
  const totalSeconds = block ? blockMinutes(block) * 60 : 1;
  const elapsedSeconds = Math.max(0, Math.min(totalSeconds, nowSeconds - startedAt * 60));
  const remainingSeconds = Math.max(0, endsAt * 60 - nowSeconds);
  const progress = block ? Math.min(1, elapsedSeconds / Math.max(1, totalSeconds)) : 0;
  const hasCheckin = data.checkins.some((checkin) => checkin.date === today);
  void tick;

  const warnings = [
    settings.warning10 ? 10 : null,
    settings.warning5 ? 5 : null,
    settings.warning2 ? 2 : null,
    settings.warning0 ? 0 : null,
  ].filter((value): value is number => value !== null);
  const nowMinute = Math.floor(nowSeconds / 60);
  const activeWarning = warnings.find((value) => remainingSeconds / 60 <= value + 0.5 && remainingSeconds / 60 > value - 0.5);
  const isQuietHour = useMemo(() => {
    if (!settings.quietHoursEnabled) return false;
    const [fromH, fromM] = settings.quietFrom.split(":").map(Number);
    const [toH, toM] = settings.quietTo.split(":").map(Number);
    const from = fromH * 60 + fromM;
    const to = toH * 60 + toM;
    return from <= to ? nowMinute >= from && nowMinute < to : nowMinute >= from || nowMinute < to;
  }, [settings.quietHoursEnabled, settings.quietFrom, settings.quietTo, nowMinute]);

  const warningVisible =
    block !== null &&
    activeWarning !== undefined &&
    dismissedKey !== block.id &&
    !isQuietHour &&
    !settings.lowDemand &&
    (settings.essentialOnly ? block.essential : true);

  if (!block) {
    return (
      <div className="space-y-5">
        <ScreenTitle title="Ahora" subtitle={`${longDate(now)} · ${clockText(now)}`} />
      <div className="flex justify-end"><HelpFab screen="now" /></div>
        <EmptyState
          illustration="dia"
          title="No hay más bloques para hoy"
          text="El día está libre. Puedes añadir una tarea pequeña o revisar lo que hiciste."
          action={
            <Button onClick={() => setAddOpen(true)} icon="mas">
              Añadir una tarea
            </Button>
          }
        />
        <div className="flex flex-wrap gap-2">
          {settings.show.review ? (
            <Link href="/review" className="btn btn-ghost">
              <Icon name="lista" size={18} />
              Revisión del día
            </Link>
          ) : null}
          {settings.show.focus ? (
            <Link href="/focus" className="btn btn-ghost">
              <Icon name="reloj" size={18} />
              Temporizador
            </Link>
          ) : null}
        </div>
        <AddTaskSheet open={addOpen} onClose={() => setAddOpen(false)} />
      </div>
    );
  }

  const meta = TYPE_META[block.type];
  const isTaskBlock = Boolean(block.taskId);
  const isDoing = task?.status === "doing";
  // Los bloques de rutina se hacen en modo guiado: un paso cada vez.
  const routineForBlock = block.routineId ? data.routines.find((item) => item.id === block.routineId) : undefined;
  const isGuided = Boolean(routineForBlock && !block.done && routineForBlock.steps.length > 0);
  const runInProgress = routineForBlock
    ? data.runs.find((run) => run.blockId === block.id && !run.finishedAt)
    : undefined;

  function onPrimary() {
    if (!block) return;
    if (isGuided && routineForBlock) {
      router.push(
        runInProgress
          ? `/routine-run?run=${runInProgress.id}`
          : `/routine-run?routine=${routineForBlock.id}&block=${block.id}`,
      );
      return;
    }
    if (!isTaskBlock || isDoing || block.done) {
      celebrate(cardRef.current, settings.motion);
      completeBlock(block.id);
      if (settings.lowDemand) setLowDemand(false);
    } else {
      startBlock(block.id);
    }
  }

  const remainingLabel =
    nowSeconds < startedAt * 60
      ? `Empieza a las ${block.startTime} · dura ${blockMinutes(block)} min`
      : settings.showElapsedRemaining && settings.countdownVisuals
        ? `${secondsText(elapsedSeconds)} transcurridos · ${secondsText(remainingSeconds)} restantes`
        : settings.showElapsedRemaining
          ? `${secondsText(elapsedSeconds)} transcurridos`
          : `Dura ${blockMinutes(block)} min`;

  return (
    <div className="space-y-4">
      <ScreenTitle title="Ahora" subtitle={`${longDate(now)} · ${clockText(now)}`} />

      {warningVisible ? (
        <Card soft className="border-s-4" style={{ borderInlineStartColor: "var(--warning)" }} >
          <p className="text-[0.95rem] font-semibold" style={{ color: "var(--text)" }}>
            {activeWarning === 0
              ? "Este bloque termina ahora. No hay prisa por cambiar."
              : `Quedan ${activeWarning} minutos de este bloque.`}
          </p>
          <p className="hint mt-0.5">
            {next
              ? `Después: ${next.label ?? (nextTask?.title ?? "siguiente bloque")}, ${next.startTime}.`
              : "Después no hay otro bloque."}
          </p>
          <Button
            variant="ghost"
            size="sm"
            className="mt-2"
            onClick={() => setDismissedKey(block.id)}
          >
            Entendido
          </Button>
        </Card>
      ) : null}

      {/* Tarjeta focal única, centrada */}
      <div ref={cardRef} data-celebrate-id={block.taskId ?? block.id} className="mx-auto w-full" style={{ viewTransitionName: "foco-now" }}>
        <Block
          tone={block.type === "routine" ? "routine" : block.type === "rest" ? "rest" : block.type === "buffer" ? "buffer" : "accent"}
          icon={meta.icon}
          label={meta.label}
          time={`${block.startTime}–${block.endTime} · ${blockMinutes(block)} min`}
          title={blockLabel(data, block)}
          now={pick.state === "now"}
          done={block.done}
          sharedName={undefined}
          footer={
            <div className="w-full flex-col gap-2">
              <div className="mt-3 flex flex-col gap-2">
                <Button size="lg" block onClick={onPrimary}>
                  <Icon name={isGuided || (isTaskBlock && !isDoing && !block.done) ? "flecha" : "check"} size={20} />
                  {isGuided
                    ? runInProgress
                      ? "Seguir la rutina paso a paso"
                      : "Empezar paso a paso"
                    : isTaskBlock
                      ? isDoing
                        ? "Hecho"
                        : "Empezar"
                      : "Hecho"}
                </Button>
                {isGuided ? (
                  <button
                    type="button"
                    className="btn btn-quiet btn-block"
                    onClick={() => {
                      celebrate(cardRef.current, settings.motion);
                      completeBlock(block.id);
                    }}
                  >
                    <Icon name="check" size={18} />
                    Ya la he hecho
                  </button>
                ) : null}
                <button type="button" className="btn btn-ghost btn-block" onClick={() => setStuckOpen(true)}>
                  <Icon name="alerta" size={18} />
                  Estoy bloqueado/a
                </button>
              </div>
            </div>
          }
        >
          <div className="mt-4">
            <Ring value={progress} size={172}>
              <div>
                <p
                  className="tabular-nums"
                  style={{ fontSize: "1.7rem", fontWeight: 700, lineHeight: 1.1, color: "var(--text)" }}
                  aria-live="polite"
                >
                  {nowSeconds < startedAt * 60 ? block.startTime : secondsText(remainingSeconds)}
                </p>
                <p className="caption mt-1">
                  {nowSeconds < startedAt * 60 ? "Hora de inicio" : "Tiempo restante"}
                </p>
              </div>
            </Ring>
            <p className="hint mt-2 text-center" style={{ fontVariantNumeric: "tabular-nums" }}>
              {remainingLabel}
            </p>
          </div>

          {task?.doneWhen ? (
            <div className="mt-4 rounded-[var(--radius-sm)] p-3.5" style={{ backgroundColor: "var(--accent-soft)" }}>
              <p className="caption font-bold" style={{ color: "var(--accent-strong)" }}>
                Terminado cuando
              </p>
              <p className="mt-0.5 text-[0.98rem] leading-snug" style={{ color: "var(--text)" }}>
                {task.doneWhen}
              </p>
            </div>
          ) : (
            <p className="hint mt-3">Este bloque no tiene definición de terminado.</p>
          )}

          {task && task.steps.length > 0 ? (
            <div className="mt-3 rounded-[var(--radius-sm)] border border-line p-3.5">
              <p className="caption font-bold" style={{ color: "var(--text-muted)" }}>
                Primer paso pendiente
              </p>
              <p className="mt-0.5 text-[0.95rem] leading-snug" style={{ color: "var(--text)" }}>
                {task.steps.find((step) => !step.done)?.text ?? "Todos los pasos están hechos."}
              </p>
              <Link href={`/task?id=${task.id}`} className="mt-2 inline-flex font-semibold underline" style={{ color: "var(--accent-strong)" }}>
                Ver los pasos de esta tarea
              </Link>
            </div>
          ) : null}

          {settings.lowDemand ? (
            <Button
              variant="secondary"
              block
              className="mt-3"
              onClick={() => {
                addBlock({
                  type: "rest",
                  label: "Descanso",
                  durationMin: 10,
                  startTime: minutesToHHMM(Math.max(nowMinute, endsAt)),
                });
                showToast("Descanso de 10 minutos añadido al día.", { tone: "calm" });
              }}
            >
              Descansar 10 minutos
            </Button>
          ) : null}
        </Block>
      </div>

      {settings.showWhatNext && next && !settings.lowDemand ? (
        <Card soft className="mx-auto w-full">
          <p className="caption font-bold" style={{ color: "var(--text-muted)" }}>
            Después
          </p>
          <p className="title mt-1" style={{ color: "var(--text)" }}>
            {next.label ?? (nextTask?.title ?? "Siguiente bloque")}
          </p>
          <p className="hint mt-0.5" style={{ fontVariantNumeric: "tabular-nums" }}>
            {next.startTime} · {blockMinutes(next)} min
          </p>
          {settings.suggestNext ? <p className="hint mt-1">No hace falta decidir nada más ahora.</p> : null}
        </Card>
      ) : null}

      {!settings.lowDemand ? (
        <div className="space-y-3">
          {!hasCheckin && settings.show.checkin ? (
            <button
              type="button"
              className="card flex w-full items-center justify-between gap-3 text-left"
              onClick={() => sharedNavigate(router.push, "/checkin", null, "foco-now", settings.motion)}
            >
              <span>
                <span className="block text-[0.95rem] font-semibold" style={{ color: "var(--text)" }}>
                  ¿Cómo estás hoy?
                </span>
                <span className="block hint">Registro de 3 toques. Es opcional.</span>
              </span>
              <Icon name="energia" size={22} />
            </button>
          ) : null}

          <div className="flex flex-wrap gap-2">
            {settings.show.focus ? (
              <Link href="/focus" className="btn btn-ghost btn-sm">
                <Icon name="reloj" size={16} />
                Temporizador
              </Link>
            ) : null}
            {settings.show.review ? (
              <Link href="/review" className="btn btn-ghost btn-sm">
                <Icon name="lista" size={16} />
                Revisión del día
              </Link>
            ) : null}
            {settings.show.lowDemand ? (
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setLowDemand(true)}>
                <Icon name="corazon" size={16} />
                Modo de baja demanda
              </button>
            ) : null}
          </div>
        </div>
      ) : null}

      <Sheet open={stuckOpen} onClose={() => setStuckOpen(false)} title="Estoy bloqueado/a">
        <p className="hint">Elige una opción. Solo hay tres. Puedes deshacer cualquiera de ellas.</p>
        <div className="flex flex-col gap-2">
          <Button
            block
            variant="secondary"
            onClick={() => {
              reduceToTwoMinutes(block.id);
              setStuckOpen(false);
            }}
          >
            Hacer una versión de 2 minutos
          </Button>
          <Button
            block
            variant="secondary"
            onClick={() => {
              if (task) {
                breakIntoSteps(task.id);
                setStuckOpen(false);
                router.push(`/task?id=${task.id}`);
                return;
              }
              const id = addTask(
                {
                  title: blockLabel(data, block),
                  doneWhen: "El bloque está terminado.",
                  estimateMin: blockMinutes(block),
                  estimateSource: "user",
                },
                { schedule: true, startTime: block.startTime },
              );
              breakIntoSteps(id);
              setStuckOpen(false);
              router.push(`/task?id=${id}`);
            }}
          >
            Dividir en pasos pequeños
          </Button>
          <Button
            block
            variant="secondary"
            onClick={() => {
              moveBlockToLater(block.id);
              setStuckOpen(false);
            }}
          >
            Mover a Más tarde
          </Button>
        </div>
        <Button block variant="quiet" onClick={() => setStuckOpen(false)}>
          Cerrar sin cambiar nada
        </Button>
      </Sheet>

      <AddTaskSheet open={addOpen} onClose={() => setAddOpen(false)} defaultTime={minutesToHHMM(nowMinute + 5)} />
    </div>
  );
}
