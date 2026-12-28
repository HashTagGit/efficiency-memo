"use client";

import React, { useMemo, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { Shell, type SidebarToolBadge } from "@memo/ui";
import type { ToolManifest } from "@memo/shared";
import { getRegisteredTools } from "../lib/tool-registry/registry";
import { currentLocaleLabel, useI18n } from "../lib/i18n";
import { localizedToolCopy } from "../lib/tool-registry/presentation";
import { useAppearance } from "../lib/appearance";
import { useOptionalCoreHourStatus } from "../features/core-hour/runtime";
import { useOptionalPauseHydrate } from "../features/pause-hydrate/context";

const SIDEBAR_COLLAPSED_KEY = "efficiency-memo-sidebar-collapsed";

function readInitialSidebarCollapsed(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === "1";
  } catch {
    return false;
  }
}

function formatCompactElapsed(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainder = seconds % 60;
  if (hours > 0) {
    return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
  }
  return `${String(minutes).padStart(2, "0")}:${String(remainder).padStart(2, "0")}`;
}

function getActiveToolId(pathname: string): string {
  const toolMatch = pathname.match(/^\/tools\/([^/]+)/);
  if (toolMatch) return toolMatch[1];
  if (pathname.startsWith("/dashboard")) return "home";
  if (pathname.startsWith("/settings")) return "settings";
  return "";
}

const toolAccentClasses: Record<string, string> = {
  "core-hour": "tool-accent-focus",
  "pause-hydrate": "tool-accent-hydration",
  settings: "tool-accent-privacy",
};

export function ShellLayout({ children }: { children: React.ReactNode }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [isCollapsed, setIsCollapsed] = useState(readInitialSidebarCollapsed);
  const { locale, toggleLocale, t } = useI18n();
  const { theme, toggleTheme } = useAppearance();
  const coreHourStatus = useOptionalCoreHourStatus();
  const pauseHydrate = useOptionalPauseHydrate();

  const tools = getRegisteredTools().filter((tool) => tool.enabled);
  const activeToolId = getActiveToolId(location.pathname);

  const handleToggleSidebar = () => {
    setIsCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SIDEBAR_COLLAPSED_KEY, next ? "1" : "0");
      } catch {
        // Ignore storage errors in restricted environments.
      }
      return next;
    });
  };

  const handleToolSelect = (toolId: string) => {
    if (toolId === "home") {
      navigate("/dashboard");
      return;
    }
    if (toolId === "settings") {
      navigate("/settings");
      return;
    }
    const tool = tools.find((item) => item.id === toolId);
    if (tool?.routes[0]) {
      navigate(tool.routes[0]);
    }
  };

  const toolBadges = useMemo<Record<string, SidebarToolBadge | undefined>>(() => {
    const badges: Record<string, SidebarToolBadge | undefined> = {};
    if (coreHourStatus && !coreHourStatus.loading && !coreHourStatus.loadError && coreHourStatus.activeSession) {
      const { timer, pendingCheckIn } = coreHourStatus;
      const elapsedText = formatCompactElapsed(timer.elapsed);
      if (timer.uncertainInterval) {
        badges["core-hour"] = {
          text: elapsedText,
          tone: "attention",
          label: `${t("coreHour.uncertainStatus")} · ${elapsedText}`,
        };
      } else if (pendingCheckIn) {
        badges["core-hour"] = {
          text: elapsedText,
          tone: "attention",
          label: `${t("coreHour.checkInDue")} · ${elapsedText}`,
        };
      } else if (timer.isPaused) {
        badges["core-hour"] = {
          text: elapsedText,
          tone: "paused",
          label: `${t("coreHour.paused")} · ${elapsedText}`,
        };
      } else {
        badges["core-hour"] = {
          text: elapsedText,
          tone: "running",
          label: `${t("coreHour.running")} · ${elapsedText}`,
        };
      }
    }
    const reminders = pauseHydrate?.state?.reminders;
    if (reminders && (reminders.break.pendingAt || reminders.hydration.pendingAt)) {
      badges["pause-hydrate"] = {
        text: t("dashboard.dueNow"),
        tone: "attention",
        label: t("dashboard.dueNow"),
      };
    }
    return badges;
  }, [coreHourStatus, pauseHydrate?.state?.reminders, t]);

  // Convert RegisteredTool[] to ToolManifest[] for Shell
  const toolManifests: ToolManifest[] = tools.map((tool) => ({
    ...tool,
    ...localizedToolCopy(tool, t),
  }));

  // Append Settings as a synthetic tool in the sidebar
  const allManifests: ToolManifest[] = [
    ...toolManifests,
    {
      id: "settings",
      name: t("nav.settings"),
      icon: "settings",
      description: "Sync and app settings",
      routes: ["/settings"],
      enabled: true,
    },
  ];

  return (
    <Shell
      className={toolAccentClasses[activeToolId] ? `tool-accent-scope ${toolAccentClasses[activeToolId]}` : undefined}
      tools={allManifests}
      activeToolId={activeToolId}
      onToolSelect={handleToolSelect}
      isCollapsed={isCollapsed}
      onToggle={handleToggleSidebar}
      theme={theme}
      onThemeToggle={toggleTheme}
      toolBadges={toolBadges}
      labels={{
        appName: t("app.name"),
        home: t("dashboard.title"),
        tools: t("nav.tools"),
        settings: t("nav.settings"),
        lightMode: t("nav.lightMode"),
        darkMode: t("nav.darkMode"),
        switchToLight: t("nav.switchToLight"),
        switchToDark: t("nav.switchToDark"),
        collapseSidebar: t("nav.collapseSidebar"),
        expandSidebar: t("nav.expandSidebar"),
        language: t("nav.language"),
        openHome: t("nav.openHome"),
        openMenu: t("nav.openMenu"),
        workspace: t("nav.workspace"),
      }}
      localeLabel={currentLocaleLabel(locale)}
      localeAriaLabel={t("nav.switchLanguage")}
      onLocaleToggle={toggleLocale}
    >
      {children}
    </Shell>
  );
}
