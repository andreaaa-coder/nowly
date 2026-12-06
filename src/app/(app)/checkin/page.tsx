"use client";

import Link from "next/link";
import { useState } from "react";
import { usePlanner } from "@/components/planner-provider";
import { HelpFab } from "@/components/help";
import { Button, Card, Icon, ScreenTitle } from "@/components/ui";
import type { Level } from "@/lib/model";

const LEVELS: Array<{ value: Level; label: string }> = [
  { value: "low", label: "Baja" },
  { value: "medium", label: "Media" },
  { value: "high", label: "Alta" },
];

const MOODS = ["Bien", "Regular", "Mal"];

export default function CheckinPage() {
  const { data, today, saveCheckin, setLowDemand, settings, t } = usePlanner();
  const existing = data.checkins.find((checkin) => checkin.date === today);
  const [energy, setEnergy] = useState<Level | null>(existing?.energy ?? null);
  const [sensory, setSensory] = useState<Level | null>(existing?.sensory ?? null);
  const [mood, setMood] = useState<string | undefined>(existing?.mood);
  const [saved, setSaved] = useState(Boolean(existing));
  const [taps, setTaps] = useState(Boolean(existing) ? 2 : 0);

  const suggestion =
    saved && energy && sensory
      ? energy === "low" || sensory === "high"
        ? "Con estos datos, un día más ligero puede ser suficiente. Puedes mantener tu plan si lo prefieres."
        : "Con estos datos, el plan de hoy parece adecuado."
      : null;

  return (
    <div className="space-y-4">
      <Link href="/now" className="btn btn-quiet btn-sm">
        <Icon name="flecha-izq" size={16} />
        Volver a Ahora
      </Link>

      <ScreenTitle
        title="¿Cómo estás hoy?"
        subtitle="Tres toques como máximo. Es opcional y puedes repetirlo cuando quieras."
      />

      <Card className="space-y-4">
        <div>
          <p className="label">Energía</p>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Nivel de energía">
            {LEVELS.map((level) => (
              <Button
                key={level.value}
                variant={energy === level.value ? "primary" : "ghost"}
                onClick={() => {
                  setEnergy(level.value);
                  setSaved(false);
                  setTaps((value) => (existing ? value : Math.min(3, value + 1)));
                }}
              >
                {level.label}
              </Button>
            ))}
          </div>
        </div>

        <div>
          <p className="label">Carga sensorial</p>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Carga sensorial">
            {LEVELS.map((level) => (
              <Button
                key={level.value}
                variant={sensory === level.value ? "primary" : "ghost"}
                onClick={() => {
                  setSensory(level.value);
                  setSaved(false);
                  setTaps((value) => (existing ? value : Math.min(3, value + 1)));
                }}
              >
                {level.label}
              </Button>
            ))}
          </div>
        </div>

        <div>
          <p className="label">Ánimo (opcional)</p>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Estado de ánimo">
            {MOODS.map((value) => (
              <Button
                key={value}
                variant={mood === value ? "primary" : "ghost"}
                onClick={() => {
                  const nextMood = mood === value ? undefined : value;
                  setMood(nextMood);
                  setSaved(false);
                  setTaps((current) => (existing ? current : Math.min(3, current + 1)));
                  // Tercer toque opcional: se guarda solo, sin pulsar más.
                  if (energy && sensory) saveCheckin({ energy, sensory, mood: nextMood });
                }}
              >
                {t(value.toLowerCase())}
              </Button>
            ))}
          </div>
        </div>

        {/* Con dos toques (energía y carga sensorial) queda guardado.
            El ánimo es un tercer toque opcional que guarda por sí mismo. */}
        {saved ? (
          <p className="font-semibold" style={{ color: "var(--accent-strong)" }}>
            {t("checkin.savedToday")} ({taps}/3)
          </p>
        ) : (
          <Button
            block
            onClick={() => {
              if (!energy || !sensory) return;
              saveCheckin({ energy, sensory, mood });
              setSaved(true);
              setTaps((value) => Math.min(3, value + 1));
            }}
            disabled={!energy || !sensory}
          >
            {t("checkin.save")}
          </Button>
        )}
        {!energy || !sensory ? (
          <p className="hint">
            {t("checkin.needBoth")} ({taps}/3)
          </p>
        ) : null}
      </Card>

      {suggestion ? (
        <Card className="space-y-2">
          <p className="text-[1.02rem] font-semibold text-ink">{suggestion}</p>
          <p className="hint">
            La app solo sugiere. No cambia tu plan sin que lo confirmes.
          </p>
          <div className="flex flex-col gap-2">
            {settings.lowDemand ? (
              <Button block variant="secondary" onClick={() => setLowDemand(false)}>
                {t("checkin.lowDemandOff")}
              </Button>
            ) : (
              <Button block variant="secondary" onClick={() => setLowDemand(true)}>
                {t("checkin.lowDemandOn")}
              </Button>
            )}
            <Link href="/today" className="btn btn-ghost btn-block">
              {t("checkin.keepPlan")}
            </Link>
          </div>
        </Card>
      ) : null}

      {settings.resourcesEnabled ? (
        <Link href="/support" className="card flex items-center justify-between gap-3">
          <span>
            <span className="block text-[0.95rem] font-semibold" style={{ color: "var(--text)" }}>
              {t("checkin.support")}
            </span>
            <span className="block hint">{t("checkin.supportHint")}</span>
          </span>
          <Icon name="energia" size={22} />
        </Link>
      ) : null}

      {existing ? (
        <p className="hint">
          Registro de hoy guardado: energía {existing.energy === "low" ? "baja" : existing.energy === "medium" ? "media" : "alta"}, carga sensorial{" "}
          {existing.sensory === "low" ? "baja" : existing.sensory === "medium" ? "media" : "alta"}
          {existing.mood ? `, ánimo ${existing.mood.toLowerCase()}` : ""}.
        </p>
      ) : null}
    </div>
  );
}
