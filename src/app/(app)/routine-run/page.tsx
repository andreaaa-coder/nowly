"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { usePlanner } from "@/components/planner-provider";
import { Button, Card, Icon, Ring, Skeleton, type IconName } from "@/components/ui";
import { celebrate } from "@/lib/motion";
import { minutesToHHMM, secondsText, type Routine, type RoutineRun, type RoutineSupport } from "@/lib/model";
import {
  activeRunToday,
  activeSteps,
  behindMinutes,
  encouragement,
  orderedSteps,
  runElapsedMs,
  supportFor,
  totalMinutes,
} from "@/lib/routine-support";

// Modo guiado de una rutina: un paso cada vez, con lo que viene después,
// el tiempo a la vista (o no, según la persona) y sin penalizar saltar o parar.
// Se abre desde Ahora, desde Rutinas o tocando una notificación.

export default function RoutineRunRoute() {
  return (
    <Suspense fallback={<Skeleton reduced lines={4} />}>
      <RoutineRunBody />
    </Suspense>
  );
}

function RoutineRunBody() {
  const params = useSearchParams();
  const { data, today } = usePlanner();
  const runParam = params.get("run");
  const routineParam = params.get("routine");
  const blockParam = params.get("block") ?? undefined;

  // Un progreso concreto, o el que haya en curso hoy para esa rutina.
  const run: RoutineRun | undefined = runParam
    ? data.runs.find((item) => item.id === runParam)
    : routineParam
      ? activeRunToday(data.runs, routineParam, today)
      : undefined;
  const routineId = run?.routineId ?? routineParam;
  const routine = data.routines.find((item) => item.id === routineId);

  if (!routine) {
    return (
      <Card className="flex flex-col gap-3">
        <h1 className="title">No encuentro esta rutina</h1>
        <p className="hint">Puede que se haya borrado. Tus rutinas están en la pestaña Rutinas.</p>
        <Link href="/routines" className="btn btn-primary btn-block">
          <Icon name="rutina" size={18} />
          Ir a Rutinas
        </Link>
      </Card>
    );
  }
  if (run?.finishedAt) return <Finished routine={routine} run={run} />;
  if (run) return <Running routine={routine} run={run} />;
  return <BeforeStart routine={routine} blockId={blockParam} />;
}

/* --------------------------- Antes de empezar --------------------------- */

function BeforeStart({ routine, blockId }: { routine: Routine; blockId?: string }) {
  const { data, today, now, settings, startRun } = usePlanner();
  const router = useRouter();
  const support = supportFor(routine, settings.preset);
  const all = orderedSteps(routine);
  const minimalSteps = activeSteps(routine, true);
  const hasMinimal = support.offerMinimal && minimalSteps.length < all.length;
  // Si hoy hay poca energía o mucha carga sensorial, se recomienda la versión mínima.
  const checkin = [...data.checkins].reverse().find((item) => item.date === today);
  const lowDay = Boolean(checkin && (checkin.energy === "low" || checkin.sensory === "high"));
  const [minimal, setMinimal] = useState(hasMinimal && lowDay);
  const steps = minimal ? minimalSteps : all;
  const total = totalMinutes(steps, support.bufferMin);
  const endAt = minutesToHHMM(Math.min(now.getHours() * 60 + now.getMinutes() + total, 24 * 60 - 1));
  const first = steps[0];

  function begin() {
    const id = startRun(routine.id, { blockId, minimal });
    if (id) router.replace(`/routine-run?run=${id}`);
  }

  if (!first) {
    return (
      <Card className="flex flex-col gap-3">
        <h1 className="title">{routine.name}</h1>
        <p className="hint">Esta rutina todavía no tiene pasos. Añádelos en Rutinas.</p>
        <Link href="/routines" className="btn btn-primary btn-block">
          Ir a Rutinas
        </Link>
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <header className="flex items-center gap-3">
        <span
          className="grid h-12 w-12 place-items-center rounded-[var(--radius)]"
          style={{ backgroundColor: "var(--routine-soft, var(--accent-soft))", color: "var(--accent-strong)" }}
        >
          <Icon name={(routine.icon as IconName) ?? "rutina"} size={24} />
        </span>
        <div className="min-w-0">
          <h1 className="title">{routine.name}</h1>
          <p className="hint">
            {steps.length} pasos · unos {total} min · terminarías hacia las {endAt}
          </p>
        </div>
      </header>

      {hasMinimal ? (
        <Card soft className="flex flex-col gap-2">
          <p className="font-semibold">¿Qué versión hoy?</p>
          {lowDay ? (
            <p className="hint">Hoy marcaste poca energía o mucha carga sensorial: la versión mínima puede ir mejor.</p>
          ) : null}
          <div className="grid grid-cols-2 gap-2">
            <Button variant={minimal ? "secondary" : "primary"} onClick={() => setMinimal(false)} aria-pressed={!minimal}>
              Completa ({all.length})
            </Button>
            <Button variant={minimal ? "primary" : "secondary"} onClick={() => setMinimal(true)} aria-pressed={minimal}>
              Mínima ({minimalSteps.length})
            </Button>
          </div>
          <p className="hint">La mínima deja fuera los pasos marcados como opcionales.</p>
        </Card>
      ) : null}

      {support.showSequence ? (
        <Card className="flex flex-col gap-2">
          <p className="font-semibold">Esto es lo que va a pasar, en este orden</p>
          <ol className="flex flex-col gap-1.5">
            {steps.map((step, index) => (
              <li key={step.id} className="flex items-start gap-2">
                <span className="chip" style={{ minWidth: 28, justifyContent: "center" }}>
                  {index + 1}
                </span>
                <span className="min-w-0 flex-1">
                  {step.text}
                  {step.note ? <span className="hint block">{step.note}</span> : null}
                </span>
                <span className="hint" style={{ fontVariantNumeric: "tabular-nums" }}>
                  {step.durationMin} min
                </span>
              </li>
            ))}
          </ol>
          {support.bufferMin > 0 ? (
            <p className="hint">Entre paso y paso hay {support.bufferMin} min de margen.</p>
          ) : null}
        </Card>
      ) : null}

      <Card soft className="flex flex-col gap-1">
        <p className="caption font-bold" style={{ color: "var(--accent-strong)" }}>
          {support.tinyStart ? "Para arrancar, solo esto" : "Primer paso"}
        </p>
        <p className="text-[1.15rem] font-semibold">{first.text}</p>
        {support.tinyStart ? <p className="hint">Nada más. Lo siguiente ya lo verás cuando llegues.</p> : null}
      </Card>

      <Button size="lg" block icon="flecha" onClick={begin}>
        {support.tinyStart ? "Empiezo con esto" : "Empezar"}
      </Button>
      <Link href="/now" className="btn btn-quiet btn-block">
        Ahora no
      </Link>
    </div>
  );
}

/* ------------------------------ En marcha ------------------------------ */

function Running({ routine, run }: { routine: Routine; run: RoutineRun }) {
  const { settings, updateRun, finishRun, abandonRun, playCue } = usePlanner();
  const router = useRouter();
  const support = supportFor(routine, settings.preset);
  const steps = activeSteps(routine, run.minimal);
  const index = Math.min(run.stepIndex, Math.max(0, steps.length - 1));
  const step = steps[index];
  const next = steps[index + 1];
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [confirmStop, setConfirmStop] = useState(false);
  const cuedRef = useRef<string>("");

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const elapsedMs = runElapsedMs(run, nowMs);
  const plannedMs = (step?.durationMin ?? 1) * 60000;
  const remainingMs = plannedMs - elapsedMs;
  const behind = support.timeCheck ? behindMinutes(run, steps, support.bufferMin, nowMs) : 0;
  const paused = Boolean(run.pausedAt);
  // Si se ha dejado la rutina a medias un buen rato, se ofrece retomarla con calma.
  const leftAlone = !paused && elapsedMs > plannedMs + 15 * 60000;

  // Transiciones anunciadas: un aviso suave al quedar 1 minuto y otro al acabar el tiempo.
  useEffect(() => {
    if (!support.stepCues || paused || !step) return;
    const keyWarn = `${run.id}-${index}-warn`;
    const keyEnd = `${run.id}-${index}-end`;
    if (step.durationMin >= 3 && remainingMs <= 60000 && remainingMs > 0 && cuedRef.current !== keyWarn && cuedRef.current !== keyEnd) {
      cuedRef.current = keyWarn;
      playCue("warn");
    } else if (remainingMs <= 0 && remainingMs > -5000 && cuedRef.current !== keyEnd) {
      cuedRef.current = keyEnd;
      playCue("end");
    }
  }, [support.stepCues, paused, step, remainingMs, run.id, index, playCue]);

  if (!step) {
    return (
      <Card className="flex flex-col gap-3">
        <p className="title">Esta rutina se ha quedado sin pasos</p>
        <Button block onClick={() => finishRun(run.id)}>
          Darla por terminada
        </Button>
      </Card>
    );
  }

  function goTo(nextIndex: number, mark: "done" | "skipped" | "back") {
    const nowIso = new Date().toISOString();
    if (mark !== "back" && nextIndex >= steps.length) {
      updateRun(run.id, {
        done: mark === "done" ? [...run.done, step.id] : run.done,
        skipped: mark === "skipped" ? [...run.skipped, step.id] : run.skipped,
      });
      finishRun(run.id);
      return;
    }
    updateRun(run.id, {
      stepIndex: Math.max(0, nextIndex),
      stepStartedAt: nowIso,
      pausedAt: null,
      pausedMs: 0,
      done: mark === "done" ? [...run.done.filter((id) => id !== step.id), step.id] : run.done,
      skipped: mark === "skipped" ? [...run.skipped.filter((id) => id !== step.id), step.id] : run.skipped,
    });
    if (mark !== "back" && support.stepCues) playCue("start");
  }

  function togglePause() {
    if (run.pausedAt) {
      const extra = Date.now() - new Date(run.pausedAt).getTime();
      updateRun(run.id, { pausedAt: null, pausedMs: run.pausedMs + extra });
    } else {
      updateRun(run.id, { pausedAt: new Date().toISOString() });
    }
  }

  function resumeHere() {
    // El paso vuelve a contar desde ahora, sin arrastrar el tiempo perdido.
    updateRun(run.id, { stepStartedAt: new Date().toISOString(), pausedAt: null, pausedMs: 0 });
  }

  const progress = Math.min(1, elapsedMs / plannedMs);

  return (
    <div className="flex flex-col gap-4">
      <header className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="caption font-bold" style={{ color: "var(--accent-strong)" }}>
            {routine.name}
            {run.minimal ? " · versión mínima" : ""}
          </p>
          <p className="hint">
            Paso {index + 1} de {steps.length}
          </p>
        </div>
        <Button variant="quiet" size="sm" icon="cerrar" onClick={() => setConfirmStop(true)}>
          Parar
        </Button>
      </header>

      {/* Progreso: un punto por paso. Hecho, saltado, actual y pendiente se distinguen por forma, no solo color. */}
      <ol className="flex flex-wrap gap-1.5" aria-label="Progreso de la rutina">
        {steps.map((item, itemIndex) => {
          const isDone = run.done.includes(item.id);
          const isSkipped = run.skipped.includes(item.id);
          const isCurrent = itemIndex === index;
          return (
            <li
              key={item.id}
              aria-label={`${item.text}: ${isCurrent ? "ahora" : isDone ? "hecho" : isSkipped ? "saltado" : "pendiente"}`}
              style={{
                height: 8,
                flex: isCurrent ? 2 : 1,
                minWidth: 14,
                borderRadius: 8,
                backgroundColor: isDone || isCurrent ? "var(--accent)" : "transparent",
                border: `2px ${isSkipped ? "dashed" : "solid"} var(--accent)`,
                opacity: isCurrent || isDone ? 1 : 0.45,
              }}
            />
          );
        })}
      </ol>

      {leftAlone ? (
        <Card soft className="flex flex-col gap-2">
          <p className="font-semibold">Te habías quedado aquí. No pasa nada.</p>
          <p className="hint">Puedes seguir desde este paso o saltarlo.</p>
          <div className="grid grid-cols-2 gap-2">
            <Button onClick={resumeHere}>Seguir desde aquí</Button>
            <Button variant="secondary" onClick={() => goTo(index + 1, "skipped")}>
              Saltar este paso
            </Button>
          </div>
        </Card>
      ) : null}

      <Card className="flex flex-col items-center gap-3 text-center">
        <p className="text-[1.5rem] font-bold leading-tight">{step.text}</p>
        {step.optional ? <span className="chip">Opcional</span> : null}
        {step.note ? <p className="hint">{step.note}</p> : null}
        <StepTimer support={support} remainingMs={remainingMs} elapsedMs={elapsedMs} progress={progress} paused={paused} />
      </Card>

      {support.showNext ? (
        <Card soft className="flex items-center gap-2">
          <Icon name="flecha" size={18} />
          <p className="min-w-0 flex-1">
            {next ? (
              <>
                <span className="hint">Después: </span>
                <span className="font-semibold">{next.text}</span>
                {support.bufferMin > 0 ? <span className="hint"> (con {support.bufferMin} min de margen antes)</span> : null}
              </>
            ) : (
              <span className="font-semibold">Este es el último paso.</span>
            )}
          </p>
        </Card>
      ) : null}

      {support.timeCheck && behind >= 3 ? (
        <Card soft className="flex flex-col gap-1">
          <p className="font-semibold">Vas unos {behind} min por detrás de lo previsto.</p>
          <p className="hint">
            {steps.slice(index + 1).some((item) => item.optional)
              ? "Puedes saltar algún paso opcional para recuperar tiempo."
              : "Puedes seguir igual o saltar algún paso si hace falta."}
          </p>
        </Card>
      ) : null}

      {support.planB ? (
        <details className="card-soft rounded-[var(--radius)] p-3">
          <summary className="cursor-pointer font-semibold">Si algo cambia o no sale</summary>
          <p className="mt-2 whitespace-pre-line">{support.planB}</p>
        </details>
      ) : null}

      <div className="flex flex-col gap-2">
        <Button size="lg" block icon="check" onClick={() => goTo(index + 1, "done")}>
          {next ? "Hecho, siguiente" : "Hecho, terminar"}
        </Button>
        <div className="grid grid-cols-3 gap-2">
          <Button variant="secondary" size="sm" icon="arriba" onClick={() => goTo(index - 1, "back")} disabled={index === 0}>
            Atrás
          </Button>
          <Button variant="secondary" size="sm" icon={paused ? "flecha" : "descanso"} onClick={togglePause}>
            {paused ? "Seguir" : "Pausa"}
          </Button>
          <Button variant="secondary" size="sm" icon="abajo" onClick={() => goTo(index + 1, "skipped")}>
            Saltar
          </Button>
        </div>
      </div>

      <p className="hint text-center">{encouragement(support)}</p>

      {confirmStop ? (
        <Card className="flex flex-col gap-2">
          <p className="font-semibold">¿Parar la rutina?</p>
          <p className="hint">Se queda en Hoy por si la quieres retomar. No se pierde nada.</p>
          <div className="grid grid-cols-2 gap-2">
            <Button
              variant="secondary"
              onClick={() => {
                abandonRun(run.id);
                router.replace("/now");
              }}
            >
              Sí, parar
            </Button>
            <Button onClick={() => setConfirmStop(false)}>Seguir con ella</Button>
          </div>
          <Button variant="quiet" size="sm" onClick={() => finishRun(run.id)}>
            Darla por terminada así
          </Button>
        </Card>
      ) : null}
    </div>
  );
}

function StepTimer({
  support,
  remainingMs,
  elapsedMs,
  progress,
  paused,
}: {
  support: RoutineSupport;
  remainingMs: number;
  elapsedMs: number;
  progress: number;
  paused: boolean;
}) {
  if (support.stepTimer === "none") return paused ? <p className="chip">En pausa</p> : null;
  const over = remainingMs < 0;
  let main: string;
  let sub: string;
  if (support.stepTimer === "countdown") {
    main = secondsText(Math.ceil(Math.abs(remainingMs) / 1000));
    sub = over ? "de más, sin prisa" : "quedan";
  } else if (support.stepTimer === "elapsed") {
    main = secondsText(Math.floor(elapsedMs / 1000));
    sub = "llevas";
  } else {
    // Modo tranquilo: solo el anillo y una frase, sin números que cuenten hacia atrás.
    main = "";
    sub = over ? "Tiempo cumplido. Cuando acabes, sigue." : progress > 0.75 ? "Queda poco para este paso" : "Con calma";
  }
  return (
    <Ring value={progress} size={150}>
      <div className="flex flex-col items-center px-3">
        {paused ? <span className="caption font-bold">En pausa</span> : null}
        {main ? (
          <span className="text-[1.6rem] font-bold" style={{ fontVariantNumeric: "tabular-nums" }}>
            {main}
          </span>
        ) : null}
        <span className="hint">{sub}</span>
      </div>
    </Ring>
  );
}

/* ------------------------------ Terminada ------------------------------ */

function Finished({ routine, run }: { routine: Routine; run: RoutineRun }) {
  const { settings } = usePlanner();
  const support = supportFor(routine, settings.preset);
  const ref = useRef<HTMLDivElement>(null);
  // Esta pantalla solo se muestra con la rutina terminada, así que finishedAt existe.
  const minutes = useMemo(
    () => Math.max(1, Math.round((new Date(run.finishedAt ?? run.startedAt).getTime() - new Date(run.startedAt).getTime()) / 60000)),
    [run.finishedAt, run.startedAt],
  );

  useEffect(() => {
    if (support.celebrate) celebrate(ref.current, settings.motion);
  }, [support.celebrate, settings.motion]);

  return (
    <div className="flex flex-col gap-4">
      <div ref={ref}>
        <Card className="flex flex-col items-center gap-2 text-center">
          <Icon name="check" size={36} />
          <h1 className="title">«{routine.name}» terminada</h1>
          <p className="hint">
            {run.done.length} pasos hechos
            {run.skipped.length ? `, ${run.skipped.length} saltados` : ""} · {minutes} min
          </p>
          {support.reward ? (
            <p className="mt-1 text-[1.05rem] font-semibold">Ahora toca tu recompensa: {support.reward}</p>
          ) : null}
        </Card>
      </div>
      <Link href="/now" className="btn btn-primary btn-block btn-lg">
        <Icon name="ahora" size={20} />
        Volver a Ahora
      </Link>
    </div>
  );
}
