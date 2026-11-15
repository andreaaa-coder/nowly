"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { currentBlock, usePlanner } from "@/components/planner-provider";
import { HelpFab } from "@/components/help";
import { Button, Card, Field, Icon, ProgressBar, ScreenTitle, Toggle } from "@/components/ui";
import { durationText, secondsText } from "@/lib/model";

export default function FocusPage() {
  const { settings, playCue, showToast, updateSettings, data, today, now, t } = usePlanner();
  // Los minutos de la URL se leen una sola vez, fuera del render.
  const [initialMinutes] = useState(() => {
    if (typeof window === "undefined") return 25;
    const requested = Number(new URLSearchParams(window.location.search).get("minutes"));
    return Number.isFinite(requested) && requested >= 1 && requested <= 180 ? Math.round(requested) : 25;
  });
  const [minutes, setMinutes] = useState(initialMinutes);
  const [secondsLeft, setSecondsLeft] = useState(initialMinutes * 60);
  const [running, setRunning] = useState(false);
  const [finished, setFinished] = useState(false);
  const [hyperfocusOpen, setHyperfocusOpen] = useState(false);
  const [elapsedTotal, setElapsedTotal] = useState(0);
  const hyperfocusShown = useRef(false);
  // Tarea vinculada: el bloque activo de Ahora.
  const current = currentBlock(data, today, now);
  const currentTask = current.block?.taskId
    ? data.tasks.find((item) => item.id === current.block?.taskId)
    : undefined;

  useEffect(() => {
    if (!running) return;
    const interval = setInterval(() => {
      setSecondsLeft((value) => Math.max(0, value - 1));
      setElapsedTotal((value) => value + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [running]);

  // Al llegar a cero se detiene y se avisa. Es una reacción al cambio de estado,
  // no una llamada durante el render.
  useEffect(() => {
    if (secondsLeft > 0 || !running) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reacción única al llegar a cero
    setRunning(false);
    setFinished(true);
    playCue("end");
    showToast(t("focus.end"), { tone: "calm" });
  }, [secondsLeft, running, playCue, showToast, t]);

  useEffect(() => {
    if (!settings.hyperfocusCheck || hyperfocusShown.current) return;
    if (elapsedTotal >= settings.hyperfocusHours * 3600) {
      hyperfocusShown.current = true;
      // eslint-disable-next-line react-hooks/set-state-in-effect -- aviso único de hiperfoco
      setHyperfocusOpen(true);
    }
  }, [elapsedTotal, settings.hyperfocusCheck, settings.hyperfocusHours]);

  function choose(value: number) {
    setMinutes(value);
    setSecondsLeft(value * 60);
    setRunning(false);
    setFinished(false);
  }

  const progress = 1 - secondsLeft / Math.max(1, minutes * 60);

  return (
    <div className="space-y-4">
      <Link href="/now" className="btn btn-quiet btn-sm">
        <Icon name="flecha-izq" size={16} />
        Volver a Ahora
      </Link>

      <ScreenTitle
        title="Temporizador"
        subtitle="Duraciones flexibles. Puedes pausar y parar sin penalización. El aviso final es visual."
      />

      {currentTask ? (
        <Card soft className="space-y-1">
          <p className="label mb-0">{t("focus.linkTask")}</p>
          <p className="text-[0.98rem] font-semibold" style={{ color: "var(--text)" }}>
            {t("focus.linkedTo", { n: currentTask.title })}
          </p>
          <p className="hint">
            {current.block?.startTime}–{current.block?.endTime}
          </p>
        </Card>
      ) : (
        <p className="hint">{t("focus.noCurrent")}</p>
      )}

      <Card className="space-y-4 text-center">
        <p className="text-[2.4rem] font-bold tabular-nums" style={{ color: "var(--text)" }} aria-live="polite">
          {secondsText(secondsLeft)}
        </p>
        <ProgressBar value={progress} label={running ? "En marcha" : finished ? "Terminado" : "En pausa"} />
        {finished ? (
          <p className="text-[0.95rem] font-semibold text-accent-strong">
            Tiempo terminado. No hace falta continuar.
          </p>
        ) : null}
        <div className="flex flex-col gap-2">
          <Button
            size="lg"
            block
            onClick={() => {
              if (finished) {
                choose(minutes);
                return;
              }
              setRunning((value) => !value);
              if (!running) playCue("start");
            }}
          >
            {finished ? "Volver a empezar" : running ? "Pausar" : "Empezar"}
          </Button>
          <Button
            block
            variant="ghost"
            onClick={() => {
              setRunning(false);
              showToast("Temporizador detenido. No hay penalización.", { tone: "calm" });
            }}
          >
            Parar sin más
          </Button>
        </div>
      </Card>

      <Card className="space-y-2">
        <p className="label">{t("focus.duration")}</p>
        <div className="flex flex-wrap gap-2">
          {[5, 15, 25].map((value) => (
            <Button
              key={value}
              size="sm"
              variant={minutes === value ? "primary" : "ghost"}
              onClick={() => choose(value)}
            >
              {value} min
            </Button>
          ))}
        </div>
        <Field label={t("focus.custom")} htmlFor="custom-minutes">
          <div className="flex flex-wrap gap-2">
            <input
              id="custom-minutes"
              type="number"
              min={1}
              max={180}
              className="field"
              style={{ maxWidth: 130 }}
              value={minutes}
              onChange={(event) => setMinutes(Number(event.target.value))}
            />
            <Button variant="secondary" onClick={() => choose(Math.min(180, Math.max(1, minutes)))}>
              {t("focus.use")}
            </Button>
          </div>
        </Field>
        <p className="hint">{t("focus.current")}: {durationText(minutes)}</p>
      </Card>

      <Card>
        <h2 className="text-[1.05rem] font-bold text-ink">Aviso de hiperfoco</h2>
        <p className="hint mt-0.5">
          Está desactivado por defecto. Si lo activas, la app pregunta por comida, agua o descanso después del
          tiempo que elijas.
        </p>
        <Toggle
          checked={settings.hyperfocusCheck}
          onChange={(value) => updateSettings({ hyperfocusCheck: value })}
          label="Activar aviso de hiperfoco"
          description="Una pregunta amable, no una alarma."
        />
        {settings.hyperfocusCheck ? (
          <Field label="Horas antes de preguntar" htmlFor="hyperfocus-hours">
            <input
              id="hyperfocus-hours"
              type="number"
              min={1}
              max={8}
              className="field max-w-[110px]"
              value={settings.hyperfocusHours}
              onChange={(event) => updateSettings({ hyperfocusHours: Number(event.target.value) })}
            />
          </Field>
        ) : null}
        {hyperfocusOpen ? (
          <div className="card-soft mt-2 space-y-2">
            <p className="text-[0.95rem] font-semibold text-ink">¿Necesitas comida, agua o un descanso?</p>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" onClick={() => setHyperfocusOpen(false)}>
                He comido o bebido
              </Button>
              <Button size="sm" variant="secondary" onClick={() => setHyperfocusOpen(false)}>
                Voy a descansar
              </Button>
              <Button size="sm" variant="quiet" onClick={() => setHyperfocusOpen(false)}>
                Ahora no
              </Button>
            </div>
          </div>
        ) : null}
      </Card>

      <p className="hint">
        El temporizador no guarda penalizaciones ni rachas. Parar antes de tiempo es una opción normal.
      </p>
    </div>
  );
}
