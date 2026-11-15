"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { blockLabel, todayBlocks, usePlanner } from "@/components/planner-provider";
import { HelpFab } from "@/components/help";
import { Button, Card, Icon, ScreenTitle } from "@/components/ui";

export default function ReviewPage() {
  const { data, today, finishDay, saveGoodThing, t } = usePlanner();
  const blocks = useMemo(() => todayBlocks(data, today), [data, today]);
  const doneBlocks = blocks.filter((block) => block.done);
  const pendingBlocks = blocks.filter((block) => !block.done);
  const progress = data.progress.find((entry) => entry.date === today)?.completedCount ?? doneBlocks.length;
  const savedGoodThing = data.reviews.find((item) => item.date === today)?.goodThing;
  const [goodThing, setGoodThing] = useState(savedGoodThing ?? "");

  return (
    <div className="space-y-4">
      <Link href="/now" className="btn btn-quiet btn-sm">
        <Icon name="flecha-izq" size={16} />
        {t("focus.enRoute")}
      </Link>

      <ScreenTitle
        title="Revisión del día"
        subtitle="Es opcional. Puedes cerrar el día o dejarlo como está sin hacer nada."
      />
      <div className="flex justify-end"><HelpFab screen="review" /></div>

      <Card className="space-y-2">
        <p className="text-[1.02rem] font-semibold" style={{ color: "var(--text)" }}>
          {t("review.completed", { n: progress, plural: progress === 1 ? t("review.block") : t("review.blocks") })}
        </p>
        {doneBlocks.length > 0 ? (
          <ul className="space-y-1">
            {doneBlocks.map((block) => (
              <li key={block.id} className="flex items-start gap-2 text-[0.92rem] text-ink">
                <Icon name="check" size={16} />
                <span>
                  {blockLabel(data, block)} · {block.startTime}–{block.endTime}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="hint">{t("review.noneDone")}</p>
        )}
      </Card>

      <Card className="space-y-2">
        <p className="text-[1.02rem] font-semibold" style={{ color: "var(--text)" }}>
          {pendingBlocks.length === 0
            ? t("review.noPending")
            : t("review.pending", { n: pendingBlocks.length })}
        </p>
        {pendingBlocks.length > 0 ? (
          <>
            <ul className="space-y-1">
              {pendingBlocks.map((block) => (
                <li key={block.id} className="text-[0.92rem] text-muted">
                  · {blockLabel(data, block)} · {block.startTime}–{block.endTime}
                </li>
              ))}
            </ul>
            <p className="hint">{t("review.finishNote")}</p>
            <Button block onClick={finishDay}>
              {t("review.finish")}
            </Button>
          </>
        ) : null}
        <Link href="/now" className="btn btn-ghost btn-block">
          {t("review.skip")}
        </Link>
      </Card>

      <Card className="space-y-2">
        <p className="text-[1.02rem] font-semibold" style={{ color: "var(--text)" }}>
          {t("review.goodTitle")}
        </p>
        <p className="hint">{t("review.goodHint")}</p>
        <input
          className="field"
          value={goodThing}
          onChange={(event) => setGoodThing(event.target.value)}
          placeholder={t("review.goodPlaceholder")}
          aria-label={t("review.goodTitle")}
        />
        <Button block onClick={() => saveGoodThing(goodThing)} disabled={!goodThing.trim()}>
          {t("review.goodSave")}
        </Button>
        {savedGoodThing ? <p className="hint">{t("review.goodSaved")}</p> : null}
      </Card>

      <p className="hint">{t("review.noStreaks")}</p>
    </div>
  );
}
