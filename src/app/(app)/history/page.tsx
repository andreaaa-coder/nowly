"use client";

import Link from "next/link";
import { usePlanner } from "@/components/planner-provider";
import { HelpFab } from "@/components/help";
import { Button, Card, EmptyState, Icon, ScreenTitle } from "@/components/ui";

export default function HistoryPage() {
  const { data, t, undoStack, undoChange } = usePlanner();
  const undoable = new Set(undoStack.map((item) => item.id));

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-2">
        <ScreenTitle title={t("history.title")} subtitle={t("history.subtitle")} />
        <HelpFab screen="history" />
      </div>

      <Link href="/today" className="btn btn-quiet btn-sm">
        <Icon name="flecha-izq" size={16} />
        {t("nav.today")}
      </Link>

      {data.changeLog.length === 0 ? (
        <EmptyState illustration="dia" title={t("history.empty")} text={t("history.emptyText")} />
      ) : (
        <ol className="space-y-3">
          {data.changeLog.map((entry) => {
            const canUndo = undoable.has(entry.id);
            return (
              <li key={entry.id}>
                <Card className="space-y-1.5" soft>
                  <p className="text-[0.95rem] font-semibold leading-snug" style={{ color: "var(--text)" }}>
                    {entry.what}
                  </p>
                  <p className="hint">{entry.why}</p>
                  <p className="caption" style={{ fontVariantNumeric: "tabular-nums" }}>
                    {t("history.at")} {new Date(entry.createdAt).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" })}
                    {entry.date ? ` · ${entry.date}` : ""}
                  </p>
                  {canUndo ? (
                    <Button size="sm" variant="secondary" onClick={() => undoChange(entry.id)} icon="arriba">
                      {t("history.undo")}
                    </Button>
                  ) : (
                    <p className="hint">{t("history.noUndo")}</p>
                  )}
                </Card>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
