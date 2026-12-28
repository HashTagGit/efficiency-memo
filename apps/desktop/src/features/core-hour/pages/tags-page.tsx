import React, { useEffect, useState } from "react";
import { Button, PageHeader } from "@memo/ui";
import { useTags } from "../hooks/use-tags";
import { useI18n } from "../../../lib/i18n";

const PRESET_COLORS = [
  "#d6a24a",
  "#7ec8e3",
  "#8ad49f",
  "#65b9e7",
  "#d9a6d8",
  "#a7a3e8",
  "#e8c97a",
  "#f7a4a4",
] as const;

export default function TagsPage({ userId }: { userId: string }) {
  const { t } = useI18n();
  const { tags, loadTags, addTag, updateTag, archiveTag, unarchiveTag } = useTags();
  const [name, setName] = useState("");
  const [color, setColor] = useState<string>(PRESET_COLORS[0]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");
  const [editingColor, setEditingColor] = useState<string>(PRESET_COLORS[0]);

  useEffect(() => { void loadTags(userId); }, [loadTags, userId]);

  async function createTag(event?: React.FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    await addTag(trimmed, color, userId);
    setName("");
  }

  async function saveEdit() {
    if (!editingId || !editingName.trim()) return;
    await updateTag(editingId, editingName.trim(), editingColor);
    setEditingId(null);
  }

  const activeList = tags.filter((tag) => !tag.is_archived);
  const archivedList = tags.filter((tag) => tag.is_archived);

  return (
    <div className="mx-auto max-w-6xl space-y-6" data-testid="ch-tags-page">
      <PageHeader title={t("coreHour.tags")} subtitle={t("coreHour.tagsSubtitle")} />

      <div className="max-w-2xl space-y-6">
        <form onSubmit={(event) => void createTag(event)} className="rounded-xl border border-border bg-surface p-4 space-y-3">
          <div className="flex flex-wrap items-end gap-3">
            <label className="min-w-48 flex-1 text-sm font-medium text-foreground">
              {t("coreHour.newTag")}
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                className="mt-1.5 w-full rounded-lg border border-control-border bg-background px-3 py-2 text-foreground placeholder:text-muted focus:border-transparent focus:outline-none focus:ring-2 focus:ring-focus-ring"
                placeholder={t("coreHour.deepWork")}
              />
            </label>
            <label className="text-sm font-medium text-foreground">
              {t("coreHour.color")}
              <input
                type="color"
                value={color}
                onChange={(event) => setColor(event.target.value)}
                className="mt-1.5 block h-10 w-12 cursor-pointer rounded-lg border border-control-border bg-background p-0.5 focus:outline-none focus:ring-2 focus:ring-focus-ring"
              />
            </label>
            <Button type="submit" disabled={!name.trim()}>{t("coreHour.addTag")}</Button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={t("coreHour.presetColors")}>
            {PRESET_COLORS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setColor(preset)}
                aria-label={preset}
                aria-pressed={color.toLowerCase() === preset}
                className={`h-6 w-6 rounded-full border transition-transform focus:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring ${color.toLowerCase() === preset ? "scale-110 border-foreground ring-2 ring-focus-ring/50" : "border-border hover:scale-105"}`}
                style={{ backgroundColor: preset }}
              />
            ))}
          </div>
        </form>

        {tags.length === 0 ? (
          <p className="text-sm text-muted">{t("coreHour.createTagBefore")}</p>
        ) : (
          <ul className="divide-y divide-border rounded-xl border border-border bg-surface">
            {activeList.map((tag) => (
              <li key={tag.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                {editingId === tag.id ? (
                  <>
                    <input
                      type="color"
                      aria-label={t("coreHour.color")}
                      value={editingColor}
                      onChange={(event) => setEditingColor(event.target.value)}
                      className="h-8 w-9 cursor-pointer rounded-md border border-control-border bg-background p-0.5 focus:outline-none focus:ring-2 focus:ring-focus-ring"
                    />
                    <input
                      autoFocus
                      value={editingName}
                      onChange={(event) => setEditingName(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" && !event.nativeEvent.isComposing) {
                          event.preventDefault();
                          void saveEdit();
                        } else if (event.key === "Escape") {
                          event.preventDefault();
                          setEditingId(null);
                        }
                      }}
                      className="min-w-40 flex-1 rounded-lg border border-control-border bg-background px-2.5 py-1.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-focus-ring"
                    />
                    <div className="flex items-center gap-2">
                      <Button type="button" size="sm" disabled={!editingName.trim()} onClick={() => void saveEdit()}>{t("coreHour.save")}</Button>
                      <Button type="button" variant="ghost" size="sm" onClick={() => setEditingId(null)}>{t("coreHour.cancel")}</Button>
                    </div>
                  </>
                ) : (
                  <>
                    <span className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: tag.color }} aria-hidden="true" />
                    <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">{tag.name}</span>
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          setEditingId(tag.id);
                          setEditingName(tag.name);
                          setEditingColor(tag.color);
                        }}
                      >
                        {t("coreHour.rename")}
                      </Button>
                      <Button type="button" variant="ghost" size="sm" onClick={() => void archiveTag(tag.id)}>
                        {t("coreHour.archive")}
                      </Button>
                    </div>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}

        {archivedList.length > 0 && (
          <details className="rounded-xl border border-border bg-surface px-4 py-3">
            <summary className="cursor-pointer select-none text-sm font-medium text-muted hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring">
              {t("coreHour.archivedTags", { count: archivedList.length })}
            </summary>
            <ul className="mt-3 divide-y divide-border border-t border-border">
              {archivedList.map((tag) => (
                <li key={tag.id} className="flex items-center gap-3 py-2.5">
                  <span className="h-3 w-3 shrink-0 rounded-full opacity-60" style={{ backgroundColor: tag.color }} aria-hidden="true" />
                  <span className="min-w-0 flex-1 truncate text-sm text-muted">{tag.name}</span>
                  <Button type="button" variant="secondary" size="sm" onClick={() => void unarchiveTag(tag.id)}>
                    {t("coreHour.unarchive")}
                  </Button>
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>
    </div>
  );
}
