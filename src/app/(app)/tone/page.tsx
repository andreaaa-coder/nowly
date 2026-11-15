"use client";

import Link from "next/link";
import { useState } from "react";
import { usePlanner } from "@/components/planner-provider";
import { Button, Card, Field, Icon, ScreenTitle } from "@/components/ui";
import { getAIService, type ToneReading } from "@/lib/ai-service";
import { failureMessage } from "@/lib/ai-remote";

export default function TonePage() {
  const { settings, updateSettings, t, locale } = usePlanner();
  const [message, setMessage] = useState("");
  const [reading, setReading] = useState<ToneReading | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  // La herramienta solo funciona con una conexión de IA activada.
  const connectionOn = settings.ai.enabled && settings.checkToneEnabled;

  return (
    <div className="space-y-4">
      <Link href="/settings" className="btn btn-quiet btn-sm">
        <Icon name="flecha-izq" size={16} />
        Volver a Ajustes
      </Link>

      <ScreenTitle
        title="Revisar el tono de un mensaje"
        subtitle="Herramienta opcional. Escribe o pega un mensaje y obtén una lectura literal de su tono probable."
      />

      {!settings.checkToneEnabled ? (
        <Card className="space-y-2">
          <p className="text-[1rem] font-semibold" style={{ color: "var(--text)" }}>
            {t("tone.disabled")}
          </p>
          <p className="hint">{t("tone.disabledHint")}</p>
          <Button onClick={() => updateSettings({ checkToneEnabled: true })}>{t("tone.enable")}</Button>
        </Card>
      ) : !connectionOn ? (
        <Card className="space-y-2">
          <p className="text-[1rem] font-semibold" style={{ color: "var(--text)" }}>
            {t("tone.needsConnection")}
          </p>
          <p className="hint">{t("tone.needsConnectionText")}</p>
          <Link href="/settings" className="btn btn-ghost btn-sm">
            <Icon name="ajustes" size={16} />
            {t("settings.title")}
          </Link>
        </Card>
      ) : (
        <>
          <Card className="space-y-3">
            <Field label="Mensaje recibido" htmlFor="tone-message" hint="El texto no se guarda al analizarlo.">
              <textarea
                id="tone-message"
                className="field field-area"
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                placeholder="Pega aquí el mensaje"
              />
            </Field>
            <Button
              block
              onClick={() => {
                setNotice(null);
                void getAIService()
                  .readTone(message)
                  .then((result) => {
                    // Sin conexión o ante un fallo no se muestra ninguna lectura falsa.
                    if (!result) {
                      setReading(null);
                      setNotice(t("tone.noResult"));
                      return;
                    }
                    setReading(result.value);
                    setNotice(
                      result.notice
                        ? failureMessage("network", locale)
                        : null,
                    );
                  });
              }}
              disabled={message.trim().length < 3}
            >
              {t("tone.analyze")}
            </Button>
          </Card>

          {reading ? (
            <Card className="space-y-2">
              <p className="text-[0.72rem] font-bold uppercase tracking-[0.08em]" style={{ color: "var(--accent-strong)" }}>
                {t("tone.reading")}: {reading.label}
              </p>
              <p className="text-[1rem] leading-snug" style={{ color: "var(--text)" }}>
                {reading.summary}
              </p>
              {reading.signals.length > 0 ? (
                <ul className="space-y-1">
                  {reading.signals.map((signal) => (
                    <li key={signal} className="hint">
                      · {signal}
                    </li>
                  ))}
                </ul>
              ) : null}
              {notice ? <p className="hint">{notice}</p> : null}
              <p className="card-soft text-[0.88rem] font-semibold" style={{ color: "var(--text)" }}>
                {t("tone.disclaimer")}
              </p>
            </Card>
          ) : null}

          <p className="hint">{t("tone.method")}</p>
          <Button variant="ghost" block onClick={() => updateSettings({ checkToneEnabled: false })}>
            {t("tone.disable")}
          </Button>
        </>
      )}
    </div>
  );
}
