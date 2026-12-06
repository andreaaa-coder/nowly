"use client";

import Link from "next/link";
import { useState } from "react";
import { usePlanner } from "@/components/planner-provider";
import { Button, Card, Field, Icon, Illustration, OptionGroup, ScreenTitle, Skeleton, Toggle } from "@/components/ui";
import { FEATURES } from "@/lib/features";
import { LOCALES, type Locale } from "@/lib/i18n";
import type { MotionLevel } from "@/lib/model";

const PRESETS: Array<{
  value: "autism" | "adhd" | "both";
  labelEs: string;
  labelEn: string;
  lineEs: string;
  lineEn: string;
}> = [
  {
    value: "autism",
    labelEs: "Orientado al autismo",
    labelEn: "Autism-focused",
    lineEs: "Aviso previo de cada cambio, siempre con explicación. Menos movimiento.",
    lineEn: "Every change is announced and explained. Less motion.",
  },
  {
    value: "adhd",
    labelEs: "Orientado al TDAH",
    labelEn: "ADHD-focused",
    lineEs: "Botón de empezar 2 minutos y sugerencia de qué viene después.",
    lineEn: "A start-for-2-minutes button and a suggestion of what comes next.",
  },
  {
    value: "both",
    labelEs: "Combinado",
    labelEn: "Both",
    lineEs: "Diseño estable, explicaciones activadas y avisos suaves.",
    lineEn: "Stable layout, explanations on, gentle cues.",
  },
];

export default function OnboardingPage() {
  const { ready, settings, applyPreset, updateSettings, showToast, addRoutine, data, t, locale, completeOnboarding } = usePlanner();
  const [step, setStep] = useState(1);
  const [previewTheme, setPreviewTheme] = useState(settings.theme);
  const [previewMotion, setPreviewMotion] = useState<MotionLevel>(settings.motion);

  function applyPreview() {
    updateSettings({ theme: previewTheme, motion: previewMotion });
    completeOnboarding();
  }

  function addMorningTemplate() {
    addRoutine({
      name: "Empezar la mañana",
      icon: "sol",
      color: "sage",
      steps: [
        { text: "Beber agua", durationMin: 2 },
        { text: "Vestirse", durationMin: 8 },
        { text: "Desayunar", durationMin: 10 },
      ],
    });
    showToast(t("onboarding.routineAdded"), { tone: "calm" });
    completeOnboarding();
    setStep(3);
  }

  if (!ready) {
    return (
      <div className="space-y-4">
        <Skeleton reduced={settings.motion === "off"} lines={4} />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <p className="caption">
          Paso {step} de 3 · Es opcional
        </p>
        <Link href="/now" className="btn btn-quiet btn-sm" onClick={completeOnboarding}>
          <Icon name="cerrar" size={15} />
          {t("onboarding.skip")}
        </Link>
      </div>

      <ScreenTitle
        title={step === 1 ? t("onboarding.step1Title") : step === 2 ? t("onboarding.step2Title") : t("onboarding.step3Title")}
        subtitle={
          step === 1
            ? t("onboarding.step1Sub")
            : step === 2
              ? t("onboarding.step2Sub")
              : t("onboarding.step3Sub")
        }
      />

      {step === 1 ? (
        <div className="space-y-2">
          <Card className="space-y-2">
            <p className="label">{t("settings.language")}</p>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(LOCALES) as Locale[]).map((code) => (
                <Button
                  key={code}
                  size="sm"
                  variant={settings.language === code ? "primary" : "ghost"}
                  onClick={() => updateSettings({ language: code, hourFormat: settings.hourFormat })}
                >
                  {LOCALES[code].name}
                </Button>
              ))}
            </div>
          </Card>
          {PRESETS.map((preset) => (
            <Card key={preset.value} className="space-y-2">
              <p className="title" style={{ color: "var(--text)" }}>
                {locale === "es" ? preset.labelEs : preset.labelEn}
              </p>
              <p className="hint">{locale === "es" ? preset.lineEs : preset.lineEn}</p>
              <Button
                block
                variant={settings.preset === preset.value ? "secondary" : "ghost"}
                onClick={() => {
                  applyPreset(preset.value);
                  completeOnboarding();
                  setStep(2);
                }}
              >
                {t("onboarding.choose")}
              </Button>
            </Card>
          ))}
          <Card soft>
            <p className="hint">
              También puedes saltarte este paso y usar los ajustes iniciales.
            </p>
            <Link href="/now" className="btn btn-ghost btn-block mt-2" onClick={completeOnboarding}>
              {t("onboarding.skipAll")}
            </Link>
          </Card>
        </div>
      ) : null}

      {step === 2 ? (
        <div className="space-y-4">
          <Card className="space-y-1">
            <p className="title" style={{ color: "var(--text)" }}>
              Qué verás en la app
            </p>
            <p className="hint">
              Ya viene preparado según tu perfil. Quita lo que no te sirva; lo puedes recuperar en Ajustes.
            </p>
            {FEATURES.map((feature) => (
              <Toggle
                key={feature.key}
                checked={settings.show[feature.key]}
                onChange={(value) => updateSettings({ show: { ...settings.show, [feature.key]: value } })}
                label={feature.label}
                description={feature.description}
              />
            ))}
          </Card>
          <Card className="space-y-3">
            <OptionGroup
              label="Paleta"
              value={previewTheme}
              onChange={setPreviewTheme}
              options={[
                { value: "light", label: "Claro" },
                { value: "dark", label: "Oscuro" },
                { value: "warm", label: "Cálido" },
                { value: "contrast", label: "Contraste" },
              ]}
            />
            <OptionGroup<MotionLevel>
              label={t("settings.motion")}
              value={previewMotion}
              onChange={setPreviewMotion}
              options={[
                { value: "off", label: "Sin movimiento" },
                { value: "subtle", label: "Sutil" },
                { value: "vivo", label: "Vivo" },
              ]}
            />
            <Button block onClick={applyPreview}>
              {t("onboarding.applyPreview")}
            </Button>
          </Card>

          <div
            style={{
              borderRadius: "var(--radius)",
              border: "1px solid var(--line)",
              backgroundColor: "var(--surface-raised)",
              padding: "var(--s-4)",
              boxShadow: "var(--shadow-soft)",
            }}
          >
            <p className="label">{t("onboarding.previewBlock")}</p>
            <div
              className="block-card p-4"
              style={{ borderInlineStart: "5px solid var(--accent)" }}
            >
              <div className="flex flex-wrap gap-2">
                <span className="chip" style={{ backgroundColor: "var(--accent-soft)", color: "var(--accent-strong)" }}>
                  <Icon name="check" size={13} />
                  Tarea
                </span>
                <span className="chip">
                  <Icon name="reloj" size={13} />
                  09:00 · 45 min
                </span>
              </div>
              <p className="title mt-2" style={{ color: "var(--text)" }}>
                Escribir el informe semanal
              </p>
              <div className="mt-3 flex gap-2">
                <Button size="sm" onClick={() => {}}>
                  Empezar
                </Button>
                <Button size="sm" variant="ghost" onClick={() => {}}>
                  Opciones
                </Button>
              </div>
            </div>
          </div>
          <Button block variant="secondary" onClick={() => setStep(3)}>
            {t("action.continue")}
          </Button>
        </div>
      ) : null}

      {step === 3 ? (
        <div className="space-y-4">
          <Card soft className="text-center">
            <Illustration name="rutinas" />
            <p className="title mt-2" style={{ color: "var(--text)" }}>
              {locale === "es" ? "Una rutina de tres pasos" : "A three-step routine"}
            </p>
            <p className="hint mx-auto mt-1 max-w-sm">
              {locale === "es"
                ? "Beber agua, vestirse y desayunar. Se puede editar o borrar en Rutinas."
                : "Drink water, get dressed, have breakfast. Editable in Routines."}
            </p>
          </Card>
          <Button block onClick={addMorningTemplate}>
            {t("onboarding.addRoutine")}
          </Button>
          <Link href="/now" className="btn btn-ghost btn-block" onClick={completeOnboarding}>
            {t("onboarding.noRoutine")}
          </Link>
          <p className="hint">
            {data.tasks.length > 0 ? t("onboarding.seedLoaded") : t("onboarding.emptyAhead")}
          </p>
        </div>
      ) : null}

      <Card soft>
        <p className="hint">{t("onboarding.free")}</p>
        <Field label={t("settings.name")} htmlFor="onboarding-name" hint={t("settings.profileNote")}>
          <input
            id="onboarding-name"
            className="field"
            defaultValue={settings.profileName}
            onBlur={(event) => updateSettings({ profileName: event.target.value.trim() })}
          />
        </Field>
      </Card>
    </div>
  );
}
