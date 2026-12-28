import React, { useEffect, useState } from "react";
import { PageHeader } from "@memo/ui";
import { PALETTES, useAppearance, type ThemeMode } from "../../lib/appearance";
import { useI18n, type Locale } from "../../lib/i18n";
import { SettingsNavigation } from "./settings-navigation";
import { AppUpdates } from "./app-updates";
import { loadWindowCloseBehavior, saveWindowCloseBehavior, supportsWindowCloseBehavior, type WindowCloseBehavior } from "../../lib/window-close";

const themeModes: ThemeMode[] = ["light", "dark", "system"];
const locales: Locale[] = ["en-US", "zh-CN"];
const closeBehaviors = ["exit", "tray"] as const;
const companionShortcuts = [
  { keys: ["Ctrl", "Shift", "M"], descriptionKey: "appSettings.companionShortcutToggle" },
  { keys: ["Ctrl", "Shift", "Space"], descriptionKey: "appSettings.companionShortcutStartStop" },
];

const segmentedGroupClass = "inline-flex flex-wrap rounded-lg border border-control-border bg-surface p-1";

function CheckIcon() {
  return (
    <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}

export function AppSettingsPage() {
  const { mode, theme, palette, setMode, setPalette } = useAppearance();
  const { locale, setLocale, t } = useI18n();
  const supportsCloseBehavior = supportsWindowCloseBehavior();
  const [closeBehavior, setCloseBehavior] = useState<WindowCloseBehavior | null>(null);
  const [savingCloseBehavior, setSavingCloseBehavior] = useState(false);
  const [closeBehaviorError, setCloseBehaviorError] = useState(false);

  useEffect(() => {
    if (!supportsCloseBehavior) return;
    let active = true;
    void loadWindowCloseBehavior().then((value) => {
      if (active) setCloseBehavior(value);
    }).catch(() => {
      if (active) setCloseBehaviorError(true);
    });
    return () => { active = false; };
  }, [supportsCloseBehavior]);

  async function changeCloseBehavior(value: WindowCloseBehavior) {
    setSavingCloseBehavior(true);
    setCloseBehaviorError(false);
    try {
      await saveWindowCloseBehavior(value);
      setCloseBehavior(value);
    } catch {
      setCloseBehaviorError(true);
    } finally {
      setSavingCloseBehavior(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl" data-testid="app-settings-page">
      <PageHeader title={t("appSettings.title")} subtitle={t("appSettings.subtitle")} />
      <SettingsNavigation />

      <section className="py-6" aria-labelledby="appearance-heading">
        <h2 id="appearance-heading" className="text-base font-semibold text-foreground">{t("appSettings.appearance")}</h2>
        <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted">{t("appSettings.appearanceHint")}</p>

        <div className="mt-5">
          <p className="text-sm font-medium text-foreground">{t("appSettings.mode")}</p>
          <div className={`mt-2 ${segmentedGroupClass}`} role="radiogroup" aria-label={t("appSettings.mode")}>
            {themeModes.map((value) => (
              <label key={value} className={`cursor-pointer rounded-md px-3 py-1.5 text-sm font-medium focus-within:ring-2 focus-within:ring-focus-ring ${mode === value ? "bg-accent text-on-accent" : "text-foreground hover:bg-surface-strong"}`}>
                <input className="sr-only" type="radio" name="appearance-mode" value={value} checked={mode === value} onChange={() => setMode(value)} />
                {t(`appSettings.mode${value[0].toUpperCase()}${value.slice(1)}`)}
              </label>
            ))}
          </div>
        </div>

        <div className="mt-6">
          <p className="text-sm font-medium text-foreground">{t("appSettings.palette")}</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5" role="radiogroup" aria-label={t("appSettings.palette")}>
            {PALETTES.map((value) => {
              const selected = palette === value;
              return (
                <label
                  key={value}
                  data-theme={theme}
                  data-palette={value}
                  className={`relative min-h-24 cursor-pointer rounded-lg border p-4 text-left transition-[border-color,background-color,box-shadow] focus-within:ring-2 focus-within:ring-focus-ring ${selected ? "border-accent bg-active shadow-sm" : "border-control-border bg-surface hover:bg-surface-strong"}`}
                >
                  <input className="sr-only" type="radio" name="appearance-palette" value={value} checked={selected} onChange={() => setPalette(value)} />
                  <span className="flex gap-1.5" aria-hidden="true">
                    <span className="h-3.5 flex-1 rounded-sm bg-accent" />
                    <span className="h-3.5 flex-1 rounded-sm bg-info" />
                    <span className="h-3.5 flex-1 rounded-sm bg-success" />
                  </span>
                  <span className="mt-3 flex items-center justify-between gap-2 text-sm font-semibold text-foreground">
                    <span>{t(`appSettings.palette${value[0].toUpperCase()}${value.slice(1)}`)}</span>
                    {selected && (
                      <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent text-on-accent" aria-hidden="true">
                        <CheckIcon />
                      </span>
                    )}
                  </span>
                  <span className="mt-1 block text-xs leading-relaxed text-muted">{t(`appSettings.palette${value[0].toUpperCase()}${value.slice(1)}Hint`)}</span>
                </label>
              );
            })}
          </div>
        </div>
      </section>

      <section className="border-t border-border py-6" aria-labelledby="language-heading">
        <h2 id="language-heading" className="text-base font-semibold text-foreground">{t("appSettings.language")}</h2>
        <p className="mt-1 text-sm text-muted">{t("appSettings.languageHint")}</p>
        <div className={`mt-4 ${segmentedGroupClass}`} role="radiogroup" aria-label={t("appSettings.language")}>
          {locales.map((value) => (
            <label key={value} className={`cursor-pointer rounded-md px-3 py-1.5 text-sm font-medium focus-within:ring-2 focus-within:ring-focus-ring ${locale === value ? "bg-accent text-on-accent" : "text-foreground hover:bg-surface-strong"}`}>
              <input className="sr-only" type="radio" name="appearance-language" value={value} checked={locale === value} onChange={() => setLocale(value)} />
              {value === "en-US" ? "English" : "简体中文"}
            </label>
          ))}
        </div>
      </section>

      {supportsCloseBehavior && (
        <fieldset className="border-t border-border py-6" aria-labelledby="window-close-heading" disabled={closeBehavior === null || savingCloseBehavior}>
          <h2 id="window-close-heading" className="text-base font-semibold text-foreground">{t("appSettings.closeBehavior")}</h2>
          <div className={`mt-3 ${segmentedGroupClass}`}>
            {closeBehaviors.map((value) => (
              <label key={value} className={`cursor-pointer rounded-md px-3 py-1.5 text-sm font-medium focus-within:ring-2 focus-within:ring-focus-ring ${closeBehavior === value ? "bg-accent text-on-accent" : "text-foreground hover:bg-surface-strong"}`}>
                <input className="sr-only" type="radio" name="close-behavior" checked={closeBehavior === value} onChange={() => void changeCloseBehavior(value)} />
                {t(`appSettings.closeBehavior.${value}`)}
              </label>
            ))}
          </div>
          <p className="mt-2 text-sm text-muted">{t("appSettings.closeBehaviorHint")}</p>
          {closeBehaviorError && <p className="mt-2 text-sm text-danger" role="alert">{t("appSettings.closeBehaviorError")}</p>}
        </fieldset>
      )}

      <AppUpdates />

      <section className="border-t border-border py-6" aria-labelledby="desktop-companion-heading">
        <h2 id="desktop-companion-heading" className="text-base font-semibold text-foreground">{t("appSettings.companion")}</h2>
        <p className="mt-1 text-sm text-muted">{t("appSettings.companionHint")}</p>
        <dl className="mt-4 space-y-3">
          {companionShortcuts.map((shortcut) => (
            <div key={shortcut.descriptionKey} className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-4">
              <dt className="flex shrink-0 items-center gap-1">
                {shortcut.keys.map((key, index) => (
                  <React.Fragment key={key}>
                    {index > 0 ? <span aria-hidden="true" className="text-xs text-muted">+</span> : null}
                    <kbd className="inline-flex items-center rounded-md border border-border bg-surface px-1.5 py-0.5 font-mono text-xs font-medium text-foreground">{key}</kbd>
                  </React.Fragment>
                ))}
              </dt>
              <dd className="text-sm text-foreground">{t(shortcut.descriptionKey)}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
