"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { usePlanner } from "@/components/planner-provider";
import { Button, Card, Icon, ScreenTitle, Toggle } from "@/components/ui";
import {
  getReminderService,
  isNativePlatform,
  scheduleTestReminder,
  type ExactAlarmStatus,
  type ReminderPermission,
} from "@/lib/reminders";
import { PROVIDER_DEFAULTS, detectProvider, type AiProvider } from "@/lib/ai";
import { listModels } from "@/lib/assistant";
import { failureMessage, testRemoteConnection } from "@/lib/ai-remote";
import { LOCALES, type Locale } from "@/lib/i18n";
import { PALETTES, PALETTE_GROUPS } from "@/lib/palettes";

/* ------------------------------ Idioma ------------------------------ */

export function LanguageSection() {
  const { settings, updateSettings, t } = usePlanner();
  return (
    <div className="space-y-3">
      <div>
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
      </div>
      <div>
        <p className="label">{t("settings.hourFormat")}</p>
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant={settings.hourFormat === "24h" ? "primary" : "ghost"}
            onClick={() => updateSettings({ hourFormat: "24h" })}
          >
            {t("settings.hour24")}
          </Button>
          <Button
            size="sm"
            variant={settings.hourFormat === "12h" ? "primary" : "ghost"}
            onClick={() => updateSettings({ hourFormat: "12h" })}
          >
            {t("settings.hour12")}
          </Button>
        </div>
      </div>
      <p className="hint">Ejemplo: {new Date().toLocaleDateString(LOCALES[settings.language].tag, { weekday: "long", day: "numeric", month: "long" })} · {new Date().toLocaleTimeString(LOCALES[settings.language].tag, { hour: "2-digit", minute: "2-digit", hour12: settings.hourFormat === "12h" })}</p>
    </div>
  );
}

/* --------------------------- Recordatorios --------------------------- */

export function RemindersSection() {
  const { settings, updateSettings, t, reminderCount, reminderEngine, showToast } = usePlanner();
  const [native, setNative] = useState(false);
  const [permission, setPermission] = useState<ReminderPermission>("prompt");
  const [exact, setExact] = useState<ExactAlarmStatus>("unsupported");

  // El estado de los permisos se lee del sistema, fuera del render.
  const refresh = useCallback(async () => {
    const service = getReminderService();
    setNative(service.name === "native");
    setPermission(await service.permission());
    setExact(await service.exactAlarm());
  }, []);

  useEffect(() => {
    const first = window.setTimeout(() => void refresh(), 0);
    // Al volver de los ajustes del sistema se vuelve a comprobar.
    const onVisible = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearTimeout(first);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [refresh]);

  const permissionLabel =
    permission === "granted"
      ? t("reminders.granted")
      : permission === "denied"
        ? t("reminders.denied")
        : permission === "unsupported"
          ? t("reminders.unsupported")
          : t("reminders.prompt");
  const exactLabel =
    exact === "granted" ? t("reminders.granted") : exact === "denied" ? t("reminders.denied") : t("reminders.exactUnknown");

  async function ask() {
    const result = await getReminderService().requestPermission();
    setPermission(result);
    showToast(result === "granted" ? t("reminders.permissionOk") : t("reminders.permissionNo"), { tone: "calm" });
  }

  async function open(action: "notifications" | "exact" | "battery") {
    const service = getReminderService();
    const opened =
      action === "notifications"
        ? await service.openNotificationSettings()
        : action === "exact"
          ? await service.openExactAlarmSettings()
          : await service.openBatterySettings();
    if (!opened) showToast(t("reminders.openFailed"), { tone: "calm" });
    void refresh();
  }

  async function test() {
    await scheduleTestReminder("Nowly", t("reminders.testBody"));
    showToast(t("reminders.testSent"), { tone: "calm" });
  }

  return (
    <div className="space-y-3">
      <p className="card-soft text-[0.95rem] font-semibold" style={{ color: "var(--text)" }}>
        {native ? t("reminders.honestNative") : t("reminders.honest")}
      </p>

      <Toggle
        checked={settings.inAppReminders}
        onChange={(value) => updateSettings({ inAppReminders: value })}
        label={t("reminders.enable")}
        description={t("reminders.enableNote")}
      />

      <div className="card-soft space-y-1">
        <p className="label mb-0">{t("reminders.engine")}</p>
        <p className="text-[0.95rem]" style={{ color: "var(--text)" }}>
          {reminderEngine === "native" || native ? t("reminders.engineNative") : t("reminders.engineWeb")}
        </p>
        <p className="hint">
          {reminderCount > 0 ? t("reminders.pendingCount", { n: reminderCount }) : t("reminders.nonePending")}
        </p>
        <p className="hint">{t("reminders.spacing")}</p>
        <p className="hint">{t("reminders.rebuild")}</p>
      </div>

      <div className="card-soft space-y-2">
        <p className="label mb-0">{t("reminders.permission")}</p>
        <p className="text-[0.95rem] font-semibold" style={{ color: "var(--text)" }}>
          {permissionLabel}
        </p>
        <div className="flex flex-col gap-2">
          {permission !== "granted" && permission !== "unsupported" ? (
            <Button variant="secondary" onClick={ask} icon="alerta">
              {t("reminders.ask")}
            </Button>
          ) : null}
          {native ? (
            <Button variant="ghost" onClick={() => open("notifications")} icon="ajustes">
              {t("reminders.openNotifications")}
            </Button>
          ) : null}
        </div>
      </div>

      {native ? (
        <>
          <div className="card-soft space-y-2">
            <p className="label mb-0">{t("reminders.exactAlarm")}</p>
            <p className="text-[0.95rem] font-semibold" style={{ color: "var(--text)" }}>
              {exactLabel}
            </p>
            <p className="hint">{t("reminders.exactNote")}</p>
            <Button variant="ghost" onClick={() => open("exact")} icon="reloj">
              {t("reminders.openExact")}
            </Button>
          </div>

          <div className="card-soft space-y-2">
            <p className="label mb-0">{t("reminders.checklistTitle")}</p>
            <ul className="space-y-1.5">
              <li className="hint">· {t("reminders.check1")}</li>
              <li className="hint">· {t("reminders.check2")}</li>
              <li className="hint">· {t("reminders.samsung")}</li>
              <li className="hint">· {t("reminders.motorola")}</li>
              <li className="hint">· {t("reminders.xiaomi")}</li>
              <li className="hint">· {t("reminders.pixel")}</li>
            </ul>
            <Button variant="ghost" onClick={() => open("battery")} icon="energia">
              {t("reminders.openBattery")}
            </Button>
            <p className="text-[0.9rem] font-semibold" style={{ color: "var(--text)" }}>
              {t("reminders.check3")}
            </p>
          </div>
        </>
      ) : (
        <p className="hint">{t("reminders.nativeOnly")}</p>
      )}

      <Button variant="secondary" block onClick={test} icon="reloj">
        {t("reminders.test")}
      </Button>
      <p className="hint">{t("reminders.perBlock")}</p>
    </div>
  );
}

/* ------------------------------ IA (BYOK) ------------------------------ */

export function AiSection() {
  const { settings, updateSettings, t, data, showToast, locale } = usePlanner();
  const ai = settings.ai;
  const [key, setKey] = useState(ai.key);
  const [testing, setTesting] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [models, setModels] = useState<string[] | null>(null);
  const [modelFilter, setModelFilter] = useState("");
  const [modelsError, setModelsError] = useState<string | null>(null);
  const [aboutMe, setAboutMe] = useState(ai.aboutMe);

  function patch(next: Partial<typeof ai>) {
    updateSettings({ ai: { ...ai, ...next } });
  }

  async function loadModels() {
    setModelsError(null);
    setModels(null);
    try {
      setModels(await listModels({ provider: ai.provider, key: key || ai.key, baseUrl: ai.baseUrl }));
    } catch (error) {
      setModelsError(
        error instanceof Error && error.message === "invalidKey"
          ? "El proveedor no acepta la clave."
          : "No se ha podido pedir la lista. Puedes escribir el nombre del modelo a mano.",
      );
    }
  }

  async function runTest() {
    setTesting(true);
    setResult(null);
    // La prueba usa la clave escrita aunque aún no se haya guardado.
    const outcome = await testRemoteConnection({ ...ai, key });
    setTesting(false);
    setResult(
      outcome.ok
        ? t("ai.testOk", { p: PROVIDER_DEFAULTS[ai.provider].label[locale] })
        : failureMessage(outcome.failure ?? "network", locale),
    );
    showToast(t("ai.test"), { tone: "calm" });
  }

  return (
    <div className="space-y-3">
      <p className="hint">{t("ai.off")}</p>

      <Toggle
        checked={ai.enabled}
        onChange={(value) => patch({ enabled: value, key: key || ai.key })}
        label={t("ai.enable")}
        description={t("ai.title")}
      />

      {!ai.enabled ? (
        <div className="card-soft space-y-1.5">
          <p className="label mb-0">{t("ai.warnings")}</p>
          <ul className="space-y-1">
            <li className="hint">· {t("ai.warn1")}</li>
            <li className="hint">· {t("ai.warn2")}</li>
            <li className="hint">· {t("ai.warn3")}</li>
          </ul>
        </div>
      ) : (
        <>
          <div className="card-soft space-y-3">
            <div>
              <p className="label">{t("ai.provider")}</p>
              <div className="flex flex-wrap gap-2">
                {(Object.keys(PROVIDER_DEFAULTS) as AiProvider[]).map((provider) => (
                  <Button
                    key={provider}
                    size="sm"
                    variant={ai.provider === provider ? "primary" : "ghost"}
                    onClick={() => {
                      patch({ provider, model: PROVIDER_DEFAULTS[provider].model });
                      setModels(null);
                    }}
                  >
                    {PROVIDER_DEFAULTS[provider].label[locale]}
                  </Button>
                ))}
              </div>
              {ai.provider === "custom" ? <p className="hint mt-1">{t("ai.customNote")}</p> : null}
            </div>

            <div>
              <p className="label">{t("ai.model")}</p>
              <div className="flex gap-2">
                <input
                  className="field"
                  value={ai.model}
                  onChange={(event) => patch({ model: event.target.value })}
                  aria-label={t("ai.model")}
                />
                <Button variant="secondary" onClick={loadModels} disabled={!(key || ai.key) && ai.provider !== "custom"}>
                  Ver modelos
                </Button>
              </div>
              <p className="hint mt-1">Los modelos cambian a menudo. «Ver modelos» pide al proveedor la lista actual.</p>
              {modelsError ? <p className="hint mt-1">{modelsError}</p> : null}
              {models ? (
                <div className="card-soft mt-2 space-y-2">
                  {models.length > 12 ? (
                    <input
                      className="field"
                      value={modelFilter}
                      onChange={(event) => setModelFilter(event.target.value)}
                      placeholder="Buscar (por ejemplo: flash, mini, haiku)"
                      aria-label="Buscar modelo"
                    />
                  ) : null}
                  <div className="flex max-h-48 flex-wrap gap-1.5 overflow-y-auto">
                    {models
                      .filter((model) => model.toLowerCase().includes(modelFilter.toLowerCase()))
                      .slice(0, 80)
                      .map((model) => (
                        <button
                          key={model}
                          type="button"
                          className={`btn btn-sm ${ai.model === model ? "btn-primary" : "btn-ghost"}`}
                          onClick={() => patch({ model })}
                        >
                          {model}
                        </button>
                      ))}
                  </div>
                  {models.length === 0 ? <p className="hint">El proveedor no ha devuelto modelos.</p> : null}
                </div>
              ) : null}
            </div>

            {ai.provider === "custom" ? (
              <div>
                <p className="label">{t("ai.baseUrl")}</p>
                <input
                  className="field"
                  value={ai.baseUrl}
                  onChange={(event) => patch({ baseUrl: event.target.value })}
                  placeholder="https://mi-servidor.com/v1"
                  aria-label={t("ai.baseUrl")}
                />
                <p className="hint mt-1">{t("ai.baseUrlHint")}</p>
              </div>
            ) : null}

            <div>
              <p className="label">{t("ai.key")}</p>
              <input
                className="field"
                type="password"
                value={key}
                onChange={(event) => setKey(event.target.value.replace(/\s+/g, ""))}
                onBlur={() => patch({ key })}
                autoComplete="off"
                aria-label={t("ai.key")}
              />
              <p className="hint mt-1">{t("ai.keyHint")}</p>
              {(() => {
                const guess = detectProvider(key);
                if (!guess || guess === ai.provider || ai.provider === "custom") return null;
                return (
                  <div className="card-soft mt-2 space-y-2">
                    <p className="hint">
                      Esta clave parece de {PROVIDER_DEFAULTS[guess].label[locale]}, pero está elegido{" "}
                      {PROVIDER_DEFAULTS[ai.provider].label[locale]}.
                    </p>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        patch({ provider: guess, model: PROVIDER_DEFAULTS[guess].model, key });
                        setModels(null);
                      }}
                    >
                      Cambiar a {PROVIDER_DEFAULTS[guess].label[locale]}
                    </Button>
                  </div>
                );
              })()}
              {PROVIDER_DEFAULTS[ai.provider].keyUrl ? (
                <a href={PROVIDER_DEFAULTS[ai.provider].keyUrl} target="_blank" rel="noreferrer" className="hint underline">
                  Conseguir una clave de {PROVIDER_DEFAULTS[ai.provider].label[locale]}
                </a>
              ) : null}
            </div>

            <Toggle
              checked={ai.keyInExport}
              onChange={(value) => patch({ keyInExport: value })}
              label={t("ai.keyInExport")}
              description={t("ai.keyInExportWarning")}
            />

            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" onClick={runTest} disabled={testing} icon="rayo">
                {t("ai.test")}
              </Button>
              <Button
                variant="ghost"
                onClick={() => {
                  setKey("");
                  patch({ key: "", enabled: false });
                  showToast(t("action.removeKey"), { tone: "calm" });
                }}
                icon="basura"
              >
                {t("action.removeKey")}
              </Button>
            </div>
            {result ? <p className="hint">{result}</p> : null}
          </div>

          <div className="card-soft space-y-2">
            <p className="label mb-0">Asistente</p>
            <Toggle
              checked={ai.features.assistant}
              onChange={(value) => patch({ features: { ...ai.features, assistant: value } })}
              label="Asistente con chat"
              description="El botón «Asistente»: opciones rápidas según tu perfil y escribir con tus palabras. Propone cambios y tú decides."
            />
            <div>
              <label className="label" htmlFor="ai-about-me">
                Lo que quieres que sepa de ti (opcional)
              </label>
              <textarea
                id="ai-about-me"
                className="field field-area"
                value={aboutMe}
                onChange={(event) => setAboutMe(event.target.value)}
                onBlur={() => patch({ aboutMe: aboutMe.trim() })}
                placeholder={"Trabajo de 9 a 17. Me cuesta empezar a ducharme.\nPrefiero que me hables sin rodeos.\nLos ruidos fuertes me saturan."}
                maxLength={1200}
              />
              <p className="hint mt-1">
                Se envía al proveedor con cada mensaje para adaptar las respuestas. No pongas datos médicos ni contraseñas.
              </p>
            </div>
          </div>

          <div className="card-soft space-y-2">
            <p className="label mb-0">{t("ai.features")}</p>
            <Toggle
              checked={ai.features.breakdown}
              onChange={(value) => patch({ features: { ...ai.features, breakdown: value } })}
              label={t("ai.fBreakdown")}
            />
            <Toggle
              checked={ai.features.compile}
              onChange={(value) => patch({ features: { ...ai.features, compile: value } })}
              label={t("ai.fCompile")}
            />
            <Toggle
              checked={ai.features.estimate}
              onChange={(value) => patch({ features: { ...ai.features, estimate: value } })}
              label={t("ai.fEstimates")}
            />
            <Toggle
              checked={ai.features.tone}
              onChange={(value) => patch({ features: { ...ai.features, tone: value } })}
              label={t("ai.fTone")}
            />
          </div>

          <div className="card-soft space-y-2">
            <Toggle
              checked={ai.preview}
              onChange={(value) => patch({ preview: value })}
              label={t("ai.preview")}
              description={t("ai.previewNote")}
            />
            <div>
              <p className="label">{t("ai.dailyLimit")}</p>
              <input
                type="number"
                min={1}
                max={500}
                className="field max-w-[110px]"
                value={ai.dailyLimit}
                onChange={(event) => patch({ dailyLimit: Number(event.target.value) })}
                aria-label={t("ai.dailyLimit")}
              />
            </div>
            <p className="hint">
              {t("ai.usage")}: {data.aiUsage.date === new Date().toISOString().slice(0, 10) ? data.aiUsage.count : 0} / {ai.dailyLimit}
            </p>
          </div>
        </>
      )}
    </div>
  );
}

/* ----------------------------- Paletas ----------------------------- */

/**
 * Selector de paletas. Cada opción lleva muestras de color Y su nombre escrito,
 * porque nunca se transmite información solo con el color. Está agrupado en
 * tres bloques (claras, oscuras y alto contraste) para que no aparezcan las 16
 * opciones juntas como una lista plana.
 */
export function PalettePicker() {
  const { settings, updateSettings, t, locale } = usePlanner();
  const groups = PALETTE_GROUPS;

  return (
    <div className="space-y-3">
      {groups.map((group) => {
        const list = PALETTES.filter((palette) => palette.group === group.id);
        return (
          <div key={group.id}>
            <p className="label">
              {locale === "es" ? group.es : group.en} · {list.length}
            </p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3" role="group" aria-label={t("settings.palette")}>
              {list.map((palette) => {
                const active = settings.theme === palette.id;
                const label = locale === "es" ? palette.labelEs : palette.labelEn;
                return (
                  <button
                    key={palette.id}
                    type="button"
                    onClick={() => updateSettings({ theme: palette.id })}
                    aria-pressed={active}
                    aria-label={label}
                    className="tap flex items-center gap-2 rounded-[var(--radius-sm)] border p-2 text-left"
                    style={{
                      borderColor: active ? "var(--accent)" : "var(--line)",
                      borderWidth: active ? 2 : 1,
                      backgroundColor: active ? "var(--accent-soft)" : "var(--surface-raised)",
                      transition: "border-color var(--t-fast) var(--ease), background-color var(--t-fast) var(--ease)",
                    }}
                  >
                    <span
                      aria-hidden="true"
                      className="grid shrink-0 place-items-center overflow-hidden rounded-full"
                      style={{ width: 30, height: 30, border: "1px solid var(--line)" }}
                    >
                      {palette.swatch.map((color) => (
                        <span key={color} style={{ backgroundColor: color, width: 8, height: 30, display: "block" }} />
                      ))}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[0.82rem] font-semibold leading-tight" style={{ color: "var(--text)" }}>
                        {label}
                      </span>
                      <span
                        className="flex items-center gap-1"
                        style={{ color: active ? "var(--accent-strong)" : "var(--text-muted)" }}
                      >
                        <Icon name={active ? "check" : "tema"} size={13} />
                        <span className="text-[0.7rem]">
                          {active ? t("settings.active") : t("settings.inactive")}
                        </span>
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
      <p className="hint">{t("settings.paletteNote2")}</p>
    </div>
  );
}

/* --------------------------- Instalación PWA --------------------------- */

export function InstallSection() {
  const { t } = usePlanner();
  const [native, setNative] = useState(false);
  const [installEvent, setInstallEvent] = useState<{ prompt: () => void } | null>(null);

  useEffect(() => {
    const first = window.setTimeout(() => setNative(isNativePlatform()), 0);
    const handler = (event: Event) => {
      event.preventDefault();
      setInstallEvent({ prompt: () => (event as Event & { prompt?: () => void }).prompt?.() });
    };
    window.addEventListener("beforeinstallprompt", handler);
    return () => {
      window.clearTimeout(first);
      window.removeEventListener("beforeinstallprompt", handler);
    };
  }, []);

  // Dentro de la app instalada no hace falta ofrecer la instalación.
  if (native) return <p className="hint">{t("settings.installedNative")}</p>;

  return (
    <div className="space-y-2">
      <p className="hint">{t("settings.installNote")}</p>
      <ul className="space-y-1">
        <li className="hint">· {t("settings.installAndroid")}</li>
        <li className="hint">· {t("settings.installIos")}</li>
      </ul>
      {installEvent ? (
        <Button variant="secondary" onClick={() => installEvent.prompt()} icon="bajar">
          {t("settings.install")}
        </Button>
      ) : null}
      <a href="https://github.com/andreaaa-coder/nowly/releases/latest" target="_blank" rel="noreferrer" className="btn btn-ghost btn-sm">
        <Icon name="bajar" size={16} />
        {t("settings.apkDownload")}
      </a>
      <p className="hint">{t("settings.apkNote")}</p>
    </div>
  );
}

/* --------------------------- Aviso de versión --------------------------- */

/**
 * Registra el service worker (solo web de producción; dentro del APK los
 * archivos ya están en el teléfono) y avisa, sin insistir, cuando hay una
 * versión nueva esperando. Nunca se actualiza sola: decide la persona.
 */
export function UpdateBanner() {
  const { t } = usePlanner();
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
    if (process.env.NODE_ENV !== "production") return;
    if (isNativePlatform()) return;

    let reloading = false;
    const onControllerChange = () => {
      if (reloading) return;
      reloading = true;
      window.location.reload();
    };

    navigator.serviceWorker
      .register("/sw.js")
      .then((registration) => {
        // Solo hay "versión nueva" si ya había una versión controlando la página.
        if (registration.waiting && navigator.serviceWorker.controller) setWaiting(registration.waiting);
        registration.addEventListener("updatefound", () => {
          const installing = registration.installing;
          if (!installing) return;
          installing.addEventListener("statechange", () => {
            if (installing.state === "installed" && navigator.serviceWorker.controller) {
              setWaiting(installing);
            }
          });
        });
      })
      .catch(() => {
        // Sin service worker la app sigue funcionando.
      });

    navigator.serviceWorker.addEventListener("controllerchange", onControllerChange);
    return () => navigator.serviceWorker.removeEventListener("controllerchange", onControllerChange);
  }, []);

  if (!waiting || dismissed) return null;
  return (
    <div className="mx-auto mb-4 w-full max-w-[680px]" role="status">
      <Card className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[0.92rem] font-semibold" style={{ color: "var(--text)" }}>
          {t("update.available")}
        </p>
        <div className="flex gap-2">
          <Button
            size="sm"
            onClick={() => {
              // El service worker nuevo se activa y "controllerchange" recarga la página.
              waiting.postMessage({ type: "SKIP_WAITING" });
              setDismissed(true);
            }}
          >
            {t("update.reload")}
          </Button>
          <Button size="sm" variant="quiet" onClick={() => setDismissed(true)}>
            {t("update.dismiss")}
          </Button>
        </div>
      </Card>
    </div>
  );
}

/* ------------------------------- Enlaces ------------------------------- */

export function InfoLinks() {
  const { t } = usePlanner();
  return (
    <div className="flex flex-wrap gap-2">
      <Link href="/help" className="btn btn-ghost btn-sm">
        <Icon name="alerta" size={16} />
        {t("settings.helpCenter")}
      </Link>
      <Link href="/privacy" className="btn btn-ghost btn-sm">
        <Icon name="corazon" size={16} />
        {t("settings.privacy")}
      </Link>
      <Link href="/about" className="btn btn-ghost btn-sm">
        <Icon name="lista" size={16} />
        {t("settings.about")}
      </Link>
      <Link href="/support" className="btn btn-ghost btn-sm">
        <Icon name="energia" size={16} />
        {t("checkin.support")}
      </Link>
    </div>
  );
}
