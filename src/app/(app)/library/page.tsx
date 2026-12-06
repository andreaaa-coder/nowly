"use client";

import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { usePlanner } from "@/components/planner-provider";
import { HelpFab } from "@/components/help";
import {
  TEMPLATE_CATEGORIES,
  duplicateTemplate,
  emptyTemplate,
  getTemplates,
  searchTemplates,
  stepsFromTemplate,
  type Template,
  type TemplateCategoryId,
} from "@/lib/templates";
import { Button, Card, EmptyState, Field, Icon, OptionGroup, ScreenTitle, Sheet } from "@/components/ui";
import { durationText, type Level } from "@/lib/model";

export default function LibraryPage() {
  const { t, locale, data, settings, saveTemplate, deleteTemplate, importTemplates, exportTemplates, addTask, addBlock, showToast } =
    usePlanner();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<TemplateCategoryId | "all">("all");
  const [energy, setEnergy] = useState<Level | "any">("any");
  const [sensory, setSensory] = useState<Level | "any">("any");
  const [preview, setPreview] = useState<Template | null>(null);
  const [editing, setEditing] = useState<Template | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const templates = useMemo(() => getTemplates(), []);
  const results = useMemo(
    () => searchTemplates({ query, category, energy, sensory, templates }),
    [query, category, energy, sensory, templates],
  );
  const own = useMemo(() => templates.filter((item) => item.own), [templates]);
  const categoryLabel = (id: TemplateCategoryId | "all") =>
    TEMPLATE_CATEGORIES.find((item) => item.id === id)?.[locale === "es" ? "es" : "en"] ?? id;

  function addTemplateToToday(template: Template) {
    const id = addTask(
      {
        title: template.title,
        doneWhen: template.doneWhen,
        estimateMin: template.estimateMin,
        estimateSource: "suggested",
        status: "today",
      },
      { schedule: true },
    );
    addBlock({ type: "task", taskId: id, durationMin: template.estimateMin });
    showToast(t("library.used"), { tone: "calm" });
  }

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-2">
        <ScreenTitle
          title={t("library.title")}
          subtitle={`${t("library.subtitle")} (${templates.length} ${t("library.results")})`}
        />
        <HelpFab screen="library" />
      </div>

      <Card className="space-y-3">
        <Field label={t("library.search")} htmlFor="library-search">
          <input
            id="library-search"
            className="field"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t("library.search")}
          />
        </Field>
        <div>
          <p className="label">{t("library.category")}</p>
          <div className="flex flex-wrap gap-2">
            {TEMPLATE_CATEGORIES.map((item) => (
              <Button
                key={item.id}
                size="sm"
                variant={category === item.id ? "primary" : "ghost"}
                onClick={() => setCategory(item.id)}
              >
                {item[locale === "es" ? "es" : "en"]}
              </Button>
            ))}
          </div>
        </div>
        <OptionGroup<Level | "any">
          label={t("library.energy")}
          value={energy}
          onChange={setEnergy}
          options={[
            { value: "any", label: t("library.any") },
            { value: "low", label: t("library.low") },
            { value: "medium", label: t("library.medium") },
            { value: "high", label: t("library.high") },
          ]}
        />
        <OptionGroup<Level | "any">
          label={t("library.sensory")}
          value={sensory}
          onChange={setSensory}
          options={[
            { value: "any", label: t("library.any") },
            { value: "low", label: t("library.low") },
            { value: "medium", label: t("library.medium") },
            { value: "high", label: t("library.high") },
          ]}
        />
      </Card>

      {results.length === 0 ? (
        <EmptyState
          illustration="tarea"
          title={t("library.empty")}
          text={t("library.emptyText")}
          action={<Button onClick={() => setEditing(emptyTemplate())}>{t("library.createOwn")}</Button>}
        />
      ) : (
        <ul className="space-y-3">
          {results.map((template) => (
            <li key={template.id}>
              <Card className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="title" style={{ color: "var(--text)" }}>
                      {template.title}
                    </p>
                    <p className="hint">
                      {categoryLabel(template.category)} · {t("library.estimate")} {durationText(template.estimateMin)}
                    </p>
                  </div>
                  {template.own ? <span className="chip">{t("library.mine")}</span> : null}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <span className="chip">
                    <Icon name="energia" size={13} />
                    {t("library.energy")}: {template.tags.energy === "low" ? t("library.low") : template.tags.energy === "medium" ? t("library.medium") : t("library.high")}
                  </span>
                  <span className="chip">
                    <Icon name="sensor" size={13} />
                    {t("library.sensory")}: {template.tags.sensory === "low" ? t("library.low") : template.tags.sensory === "medium" ? t("library.medium") : t("library.high")}
                  </span>
                </div>
                <p className="hint">Terminado cuando: {template.doneWhen}</p>
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" onClick={() => addTemplateToToday(template)} icon="check">
                    {t("action.useToday")}
                  </Button>
                  <Button size="sm" variant="secondary" onClick={() => setPreview(template)} icon="lista">
                    {t("action.preview")}
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setEditing(duplicateTemplate(template))} icon="lapiz">
                    {t("action.duplicate")}
                  </Button>
                  {template.own ? (
                    <Button size="sm" variant="danger" onClick={() => deleteTemplate(template.id)} icon="basura">
                      {t("library.deleteOwn")}
                    </Button>
                  ) : null}
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}

      <Card className="space-y-2">
        <h2 className="title">{t("library.mine")}</h2>
        {own.length === 0 ? (
          <p className="hint">{t("library.ownEmpty")}</p>
        ) : (
          <p className="hint">
            {own.length} {t("library.results")}
          </p>
        )}
        <Button block variant="secondary" onClick={() => setEditing(emptyTemplate())} icon="mas">
          {t("library.createOwn")}
        </Button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json"
          className="sr-only"
          onChange={async (event) => {
            const file = event.target.files?.[0];
            if (!file) return;
            importTemplates(await file.text());
            if (fileRef.current) fileRef.current.value = "";
          }}
        />
        <Button block variant="ghost" onClick={() => fileRef.current?.click()} icon="captura">
          {t("library.import")}
        </Button>
        <Button block variant="ghost" onClick={exportTemplates} icon="bajar">
          {t("library.export")}
        </Button>
      </Card>

      <Link href="/routines" className="btn btn-ghost btn-sm">
        <Icon name="flecha-izq" size={16} />
        {t("routines.title")}
      </Link>

      <Sheet
        open={preview !== null}
        onClose={() => setPreview(null)}
        title={preview?.title ?? ""}
        footer={
          <Button
            block
            onClick={() => {
              if (preview) addTemplateToToday(preview);
              setPreview(null);
            }}
          >
            {t("action.useToday")}
          </Button>
        }
      >
        {preview ? (
          <div className="space-y-3">
            <p className="hint">{preview.doneWhen}</p>
            {(["broad", "medium", "tiny"] as const).map((level) => (
              <div key={level} className="card-soft">
                <p className="label mb-0">
                  {level === "broad" ? t("library.broad") : level === "medium" ? t("library.mediumSteps") : t("library.tiny")}
                </p>
                <ol className="mt-1 space-y-1">
                  {stepsFromTemplate(preview, level === "broad" ? 2 : level === "medium" ? 3 : 5).map((step, index) => (
                    <li key={step.text} className="text-[0.92rem]" style={{ color: "var(--text)" }}>
                      {index + 1}. {step.text} · {step.estimateMin} {t("labels.minutes")}
                    </li>
                  ))}
                </ol>
              </div>
            ))}
            <p className="hint">
              {t("library.stepsAt")} {t("task.detailDefault")}: {settings.stepDetailDefault}
            </p>
          </div>
        ) : null}
      </Sheet>

      <Sheet
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={t("library.createOwn")}
        footer={
          <Button
            block
            onClick={() => {
              if (editing) saveTemplate(editing);
              setEditing(null);
            }}
          >
            {t("action.save")}
          </Button>
        }
      >
        {editing ? (
          <div className="space-y-3">
            <Field label={t("task.titleField")} htmlFor="tpl-title">
              <input
                id="tpl-title"
                className="field"
                value={editing.title}
                onChange={(event) => setEditing({ ...editing, title: event.target.value })}
              />
            </Field>
            <Field label={t("task.doneWhenField")} htmlFor="tpl-done">
              <input
                id="tpl-done"
                className="field"
                value={editing.doneWhen}
                onChange={(event) => setEditing({ ...editing, doneWhen: event.target.value })}
              />
            </Field>
            <Field label={t("task.estimate")} htmlFor="tpl-estimate">
              <input
                id="tpl-estimate"
                type="number"
                min={5}
                max={240}
                className="field"
                value={editing.estimateMin}
                onChange={(event) => setEditing({ ...editing, estimateMin: Number(event.target.value) })}
              />
            </Field>
            <OptionGroup<TemplateCategoryId>
              label={t("library.category")}
              value={editing.category}
              onChange={(value) => setEditing({ ...editing, category: value })}
              options={TEMPLATE_CATEGORIES.filter((item) => item.id !== "all").map((item) => ({
                value: item.id as TemplateCategoryId,
                label: item[locale === "es" ? "es" : "en"],
              }))}
            />
            {(["broad", "medium", "tiny"] as const).map((level) => (
              <div key={level}>
                <p className="label">
                  {level === "broad" ? t("library.broad") : level === "medium" ? t("library.mediumSteps") : t("library.tiny")}
                </p>
                <textarea
                  className="field field-area"
                  value={editing.steps[level].join("\n")}
                  onChange={(event) =>
                    setEditing({
                      ...editing,
                      steps: { ...editing.steps, [level]: event.target.value.split("\n") },
                    })
                  }
                  aria-label={
                    level === "broad" ? t("library.broad") : level === "medium" ? t("library.mediumSteps") : t("library.tiny")
                  }
                />
                <p className="hint mt-1">{t("task.stepsRule")}</p>
              </div>
            ))}
          </div>
        ) : null}
      </Sheet>
    </div>
  );
}
