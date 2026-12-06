"use client";

import Link from "next/link";
import { useState } from "react";
import { usePlanner } from "@/components/planner-provider";
import { Card, Icon, ScreenTitle } from "@/components/ui";
import helpContent from "@/data/help.json";

type HelpEntry = { screen: string; es: { whatIs: string; whatCan: string }; en: { whatIs: string; whatCan: string } };
type GlossaryEntry = { term: { es: string; en: string }; definition: { es: string; en: string } };

const SCREENS: Array<{ id: string; href: string; labelKey: string }> = [
  { id: "now", href: "/now", labelKey: "nav.now" },
  { id: "today", href: "/today", labelKey: "nav.today" },
  { id: "capture", href: "/capture", labelKey: "nav.capture" },
  { id: "routines", href: "/routines", labelKey: "nav.routines" },
  { id: "library", href: "/library", labelKey: "library.title" },
  { id: "checkin", href: "/checkin", labelKey: "checkin.title" },
  { id: "focus", href: "/focus", labelKey: "focus.title" },
  { id: "review", href: "/review", labelKey: "review.title" },
  { id: "settings", href: "/settings", labelKey: "settings.title" },
];

export function HelpFab({ screen }: { screen: string }) {
  const { t } = usePlanner();
  return (
    <Link href={`/help?screen=${screen}`} className="btn btn-quiet btn-sm" aria-label={t("a11y.help")}>
      <Icon name="alerta" size={16} />
      {t("a11y.help")}
    </Link>
  );
}

export function HelpPage({ initialScreen }: { initialScreen?: string }) {
  const { t, locale } = usePlanner();
  const [openScreen, setOpenScreen] = useState<string | null>(initialScreen ?? null);
  const quick = helpContent.quickStart as Array<{ step: number; es: { title: string; body: string }; en: { title: string; body: string } }>;
  const screens = helpContent.screens as HelpEntry[];
  const glossary = helpContent.glossary as GlossaryEntry[];

  return (
    <div className="space-y-4">
      <ScreenTitle title={t("help.title")} subtitle={t("help.subtitle")} />

      <Card className="space-y-3">
        <h2 className="title">{t("help.quickStart")}</h2>
        <ol className="space-y-3">
          {quick.map((item) => {
            const text = locale === "es" ? item.es : item.en;
            return (
              <li key={item.step} className="flex gap-3">
                <span
                  aria-hidden="true"
                  className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-[0.9rem] font-bold"
                  style={{ backgroundColor: "var(--accent-soft)", color: "var(--accent-strong)" }}
                >
                  {item.step}
                </span>
                <span>
                  <span className="block text-[1rem] font-semibold" style={{ color: "var(--text)" }}>
                    {text.title}
                  </span>
                  <span className="block hint">{text.body}</span>
                </span>
              </li>
            );
          })}
        </ol>
      </Card>

      <Card className="space-y-2">
        <h2 className="title">{t("help.screens")}</h2>
        <ul className="space-y-2">
          {screens.map((entry) => {
            const text = locale === "es" ? entry.es : entry.en;
            const target = SCREENS.find((item) => item.id === entry.screen);
            const isOpen = openScreen === entry.screen;
            return (
              <li key={entry.screen} className="border-b border-line pb-2 last:border-b-0">
                <button
                  type="button"
                  className="tap flex w-full items-center justify-between gap-2 text-left"
                  aria-expanded={isOpen}
                  onClick={() => setOpenScreen(isOpen ? null : entry.screen)}
                >
                  <span className="text-[1rem] font-semibold" style={{ color: "var(--text)" }}>
                    {target ? t(target.labelKey) : entry.screen}
                  </span>
                  <Icon name={isOpen ? "arriba" : "abajo"} size={18} />
                </button>
                {isOpen ? (
                  <div className="mt-2 space-y-2">
                    <div className="card-soft">
                      <p className="label">{t("help.whatIs")}</p>
                      <p className="text-[0.95rem] leading-relaxed" style={{ color: "var(--text)" }}>
                        {text.whatIs}
                      </p>
                    </div>
                    <div className="card-soft">
                      <p className="label">{t("help.whatCan")}</p>
                      <p className="text-[0.95rem] leading-relaxed" style={{ color: "var(--text)" }}>
                        {text.whatCan}
                      </p>
                    </div>
                    {target ? (
                      <Link href={target.href} className="btn btn-ghost btn-sm">
                        <Icon name="flecha" size={16} />
                        {target ? t(target.labelKey) : ""}
                      </Link>
                    ) : null}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      </Card>

      <Card className="space-y-2">
        <h2 className="title">{t("help.glossary")}</h2>
        <dl className="space-y-2">
          {glossary.map((entry) => (
            <div key={entry.term.es} className="border-b border-line pb-2 last:border-b-0">
              <dt className="text-[0.98rem] font-semibold" style={{ color: "var(--text)" }}>
                {locale === "es" ? entry.term.es : entry.term.en}
              </dt>
              <dd className="hint">{locale === "es" ? entry.definition.es : entry.definition.en}</dd>
            </div>
          ))}
        </dl>
      </Card>

      <Card soft className="space-y-2">
        <p className="title">{t("help.related")}</p>
        <div className="flex flex-wrap gap-2">
          <Link href="/privacy" className="btn btn-ghost btn-sm">
            <Icon name="corazon" size={16} />
            {t("help.privacy")}
          </Link>
          <Link href="/about" className="btn btn-ghost btn-sm">
            <Icon name="lista" size={16} />
            {t("help.about")}
          </Link>
          <Link href="/support" className="btn btn-ghost btn-sm">
            <Icon name="energia" size={16} />
            {t("help.support")}
          </Link>
          <Link href="/settings" className="btn btn-ghost btn-sm">
            <Icon name="ajustes" size={16} />
            {t("help.settings")}
          </Link>
        </div>
      </Card>
    </div>
  );
}
