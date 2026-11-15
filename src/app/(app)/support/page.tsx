"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { usePlanner } from "@/components/planner-provider";
import { HelpFab } from "@/components/help";
import resourcesData from "@/data/resources.json";
import { Button, Card, EmptyState, Icon, ScreenTitle } from "@/components/ui";

type Resource = {
  country: string;
  name: string;
  description: string;
  link?: string;
  phone?: string;
  verifiedDate: string;
};

export default function SupportPage() {
  const { t, settings, locale } = usePlanner();
  const [country, setCountry] = useState<string>(resourcesData.countries[0]?.code ?? "");
  const all = resourcesData.resources as Resource[];
  const list = useMemo(() => all.filter((item) => item.country === country), [all, country]);

  if (!settings.resourcesEnabled) {
    return (
      <div className="space-y-4">
        <ScreenTitle title={t("support.title")} subtitle={t("checkin.supportHint")} />
        <Card className="space-y-2">
          <p className="text-[1rem] font-semibold" style={{ color: "var(--text)" }}>
            {t("tone.disabled")}
          </p>
          <p className="hint">{t("settings.supportResourcesNote")}</p>
          <Link href="/settings" className="btn btn-primary btn-sm">
            <Icon name="ajustes" size={16} />
            {t("settings.title")}
          </Link>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-2">
        <ScreenTitle title={t("support.title")} subtitle={t("support.subtitle")} />
        <HelpFab screen="support" />
      </div>

      <Card soft>
        <p className="label">{resourcesData.disclaimer}</p>
      </Card>

      {resourcesData.countries.length > 1 ? (
        <div className="flex flex-wrap gap-2">
          {resourcesData.countries.map((item) => (
            <Button
              key={item.code}
              size="sm"
              variant={country === item.code ? "primary" : "ghost"}
              onClick={() => setCountry(item.code)}
            >
              {locale === "es" ? item.name : item.name}
            </Button>
          ))}
        </div>
      ) : null}

      {list.length === 0 ? (
        <EmptyState illustration="bandeja" title={t("support.empty")} text={t("support.emptyText")} />
      ) : (
        <ul className="space-y-3">
          {list.map((item) => (
            <li key={`${item.country}-${item.name}`}>
              <Card className="space-y-1.5">
                <p className="title" style={{ color: "var(--text)" }}>
                  {item.name}
                </p>
                <p className="hint">{item.description}</p>
                {item.phone ? (
                  <a href={`tel:${item.phone.replace(/\s/g, "")}`} className="btn btn-secondary btn-sm">
                    <Icon name="voz" size={16} />
                    {t("support.call")}: {item.phone}
                  </a>
                ) : null}
                {item.link ? (
                  <a
                    href={item.link}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="btn btn-ghost btn-sm"
                  >
                    <Icon name="flecha" size={16} />
                    {t("support.open")}
                  </a>
                ) : null}
                <p className="hint">
                  {t("support.verified")} {item.verifiedDate}
                </p>
              </Card>
            </li>
          ))}
        </ul>
      )}

      <p className="hint">{t("about.disclaimer")}</p>
    </div>
  );
}
