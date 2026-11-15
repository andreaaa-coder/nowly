"use client";

import Link from "next/link";
import { usePlanner } from "@/components/planner-provider";
import { HelpFab } from "@/components/help";
import { Card, Icon, ScreenTitle } from "@/components/ui";

const APP_VERSION = "1.1.0";
const SOURCE_URL = "https://example.invalid/nowly/source";
const CONTACT_URL = "https://example.invalid/nowly/contact";
const LICENSE = "AGPL-3.0-or-later (pendiente de confirmar)";

const CHANGELOG = [
  {
    version: "1.1.0",
    items: [
      "Centro de ayuda, página de privacidad y página acerca de.",
      "Biblioteca de plantillas en archivos JSON con búsqueda y filtros.",
      "Idioma español e inglés con formato de fecha y hora.",
      "Conexión de IA opcional con clave propia y aviso de errores.",
      "Avisos de transición con límite de un aviso cada 9 minutos.",
      "Manifest completo con iconos maskable y flujo de actualización.",
    ],
  },
  {
    version: "1.0.0",
    items: [
      "Pantalla Ahora, Hoy, Capturar, Rutinas y Ajustes.",
      "Pasos con nivel de detalle de 1 a 5.",
      "Modo de baja demanda, registro diario y revisión del día.",
      "Cuatro paletas y tres niveles de movimiento.",
    ],
  },
];

export default function AboutPage() {
  const { t, locale } = usePlanner();
  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-2">
        <ScreenTitle title={t("about.title")} subtitle={t("settings.version", { v: APP_VERSION })} />
        <HelpFab screen="about" />
      </div>

      <Card className="space-y-2">
        <p className="label">{t("about.version")}</p>
        <p className="text-[1.1rem] font-bold" style={{ color: "var(--text)" }}>
          Nowly {APP_VERSION}
        </p>
        <p className="hint">{t("privacy.none4")}</p>
      </Card>

      <Card className="space-y-3">
        <h2 className="title">{t("about.changelog")}</h2>
        {CHANGELOG.map((entry) => (
          <div key={entry.version}>
            <p className="text-[0.98rem] font-semibold" style={{ color: "var(--text)" }}>
              {entry.version}
            </p>
            <ul className="mt-1 space-y-1">
              {entry.items.map((item) => (
                <li key={item} className="hint">
                  · {item}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </Card>

      <Card className="space-y-2">
        <p className="label">{t("about.license")}</p>
        <p className="text-[0.95rem]" style={{ color: "var(--text)" }}>
          {LICENSE}
        </p>
        <p className="label">{t("about.source")}</p>
        <a
          href={SOURCE_URL}
          className="text-[0.95rem] underline"
          style={{ color: "var(--accent-strong)" }}
          rel="noreferrer noopener"
          target="_blank"
        >
          {SOURCE_URL}
        </a>
        <p className="label">{t("about.contact")}</p>
        <a
          href={CONTACT_URL}
          className="text-[0.95rem] underline"
          style={{ color: "var(--accent-strong)" }}
          rel="noreferrer noopener"
          target="_blank"
        >
          {CONTACT_URL}
        </a>
        <p className="hint">
          Los enlaces de código fuente y contacto son marcadores de posición hasta que se definan.
        </p>
      </Card>

      <Card soft className="space-y-1">
        <p className="text-[0.95rem] font-semibold" style={{ color: "var(--text)" }}>
          {locale === "es" ? t("about.disclaimerEs") : t("about.disclaimer")}
        </p>
        <p className="hint">{t("about.disclaimer")}</p>
      </Card>

      <Link href="/help" className="btn btn-ghost btn-sm">
        <Icon name="flecha-izq" size={16} />
        {t("settings.helpCenter")}
      </Link>
    </div>
  );
}
