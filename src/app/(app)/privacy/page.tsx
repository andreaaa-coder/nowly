"use client";

import { useRef } from "react";
import { usePlanner } from "@/components/planner-provider";
import { HelpFab } from "@/components/help";
import { Button, Card, Icon, ScreenTitle } from "@/components/ui";

export default function PrivacyPage() {
  const { t, exportData, importData, clearAll, data, settings } = usePlanner();
  const fileRef = useRef<HTMLInputElement>(null);
  const onDevice = [
    t("settings.profile"),
    `${data.tasks.length} · ${t("task.title")}`,
    `${data.routines.length} · ${t("routines.title")}`,
    `${data.blocks.length} · ${t("today.blocks")}`,
    `${data.captures.length} · ${t("capture.inbox")}`,
    `${data.checkins.length} · ${t("checkin.title")}`,
    `${data.settings.ownTemplates.length} · ${t("library.mine")}`,
  ];

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-2">
        <ScreenTitle title={t("privacy.title")} subtitle={t("settings.profileNote")} />
      </div>
      <HelpFab screen="privacy" />

      <Card className="space-y-2">
        <h2 className="title">{t("privacy.onDevice")}</h2>
        <ul className="space-y-1">
          {onDevice.map((item) => (
            <li key={item} className="hint">
              · {item}
            </li>
          ))}
        </ul>
        <p className="hint">
          {settings.ai.enabled ? t("ai.keyHint") : t("ai.off")}
        </p>
      </Card>

      <Card className="space-y-2">
        <h2 className="title">{t("privacy.leaves")}</h2>
        <p className="text-[0.95rem] leading-relaxed" style={{ color: "var(--text)" }}>
          {t("privacy.leavesNothing")}
        </p>
        <p className="hint">{t("privacy.leavesText")}</p>
        <p className="hint">
          {t("ai.previewNote")} · {t("ai.preview")}: {settings.ai.preview ? t("ai.on") : t("ai.offLabel")}
        </p>
      </Card>

      <Card className="space-y-1.5">
        <h2 className="title">{t("privacy.none")}</h2>
        <ul className="space-y-1">
          <li className="hint">· {t("privacy.none1")}</li>
          <li className="hint">· {t("privacy.none2")}</li>
          <li className="hint">· {t("privacy.none3")}</li>
          <li className="hint">· {t("privacy.none4")}</li>
        </ul>
      </Card>

      <Card className="space-y-2">
        <h2 className="title">{t("privacy.dataButtons")}</h2>
        <Button block variant="secondary" onClick={exportData} icon="bajar">
          {t("action.export")}
        </Button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json"
          className="sr-only"
          onChange={async (event) => {
            const file = event.target.files?.[0];
            if (!file) return;
            importData(await file.text());
            if (fileRef.current) fileRef.current.value = "";
          }}
        />
        <Button block variant="ghost" onClick={() => fileRef.current?.click()} icon="captura">
          {t("action.import")}
        </Button>
        <Button block variant="danger" onClick={clearAll} icon="basura">
          {t("action.deleteAll")}
        </Button>
        <p className="hint">{t("privacy.exportNote")}</p>
        <p className="hint">{t("privacy.deleteNote")}</p>
      </Card>

      <p className="flex items-center gap-2 hint">
        <Icon name="corazon" size={14} />
        {t("about.disclaimer")}
      </p>
    </div>
  );
}
