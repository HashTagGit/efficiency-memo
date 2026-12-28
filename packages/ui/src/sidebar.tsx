'use client';

import React from 'react';
import type { ToolManifest } from '@memo/shared';
import { PetIcon } from './pet-icon';

function HomeIcon() {
  return (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="m3 11 9-8 9 8" />
      <path d="M5 10v10h14V10M9 20v-6h6v6" />
    </svg>
  );
}

function ToolIcon({ name }: { name: string }) {
  if (name === 'paw') return <PetIcon />;
  if (name === 'clock') {
    return <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>;
  }
  if (name === 'droplet') {
    return <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3.5S6.5 9.2 6.5 14a5.5 5.5 0 0 0 11 0C17.5 9.2 12 3.5 12 3.5Z" /><path d="M9.5 15.2a2.8 2.8 0 0 0 2.5 1.6" /></svg>;
  }
  return <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-2.8 2.8-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.6v.2h-4V21a1.7 1.7 0 0 0-1-1.6 1.7 1.7 0 0 0-1.9.3l-.1.1L4.2 17l.1-.1a1.7 1.7 0 0 0 .3-1.9A1.7 1.7 0 0 0 3 14H2.8v-4H3a1.7 1.7 0 0 0 1.6-1 1.7 1.7 0 0 0-.3-1.9L4.2 7 7 4.2l.1.1a1.7 1.7 0 0 0 1.9.3A1.7 1.7 0 0 0 10 3V2.8h4V3a1.7 1.7 0 0 0 1 1.6 1.7 1.7 0 0 0 1.9-.3l.1-.1L19.8 7l-.1.1a1.7 1.7 0 0 0-.3 1.9 1.7 1.7 0 0 0 1.6 1h.2v4H21a1.7 1.7 0 0 0-1.6 1Z" /></svg>;
}

export interface SidebarToolBadge {
  text?: string;
  tone?: 'running' | 'paused' | 'attention';
  label?: string;
}

export interface SidebarProps {
  tools: ToolManifest[];
  activeToolId: string;
  onToolSelect: (toolId: string) => void;
  isCollapsed: boolean;
  onToggle: () => void;
  theme?: 'dark' | 'light';
  onThemeToggle?: () => void;
  localeLabel?: string;
  localeAriaLabel?: string;
  onLocaleToggle?: () => void;
  labels?: Partial<SidebarLabels>;
  toolBadges?: Record<string, SidebarToolBadge | undefined>;
  className?: string;
}

export interface SidebarLabels {
  appName: string;
  home: string;
  tools: string;
  settings: string;
  lightMode: string;
  darkMode: string;
  switchToLight: string;
  switchToDark: string;
  collapseSidebar: string;
  expandSidebar: string;
  language: string;
  openHome: string;
  openMenu: string;
  workspace: string;
}

const defaultLabels: SidebarLabels = {
  appName: 'EfficiencyMemo',
  home: 'Now',
  tools: 'Tools',
  settings: 'Settings',
  lightMode: 'Light mode',
  darkMode: 'Dark mode',
  switchToLight: 'Switch to light mode',
  switchToDark: 'Switch to dark mode',
  collapseSidebar: 'Collapse sidebar',
  expandSidebar: 'Expand sidebar',
  language: 'Language',
  openHome: 'Open Now',
  openMenu: 'Open menu',
  workspace: 'Workspace',
};

function badgeDotClass(tone: SidebarToolBadge['tone']): string {
  if (tone === 'running') return 'bg-success';
  if (tone === 'attention') return 'bg-warning';
  return 'bg-info';
}

export function Sidebar({
  tools,
  activeToolId,
  onToolSelect,
  isCollapsed,
  onToggle,
  theme,
  onThemeToggle,
  localeLabel,
  localeAriaLabel,
  onLocaleToggle,
  labels: labelOverrides,
  toolBadges,
  className,
  ...rest
}: SidebarProps) {
  const labels = { ...defaultLabels, ...labelOverrides };
  const isHomeActive = activeToolId === 'home';
  const themeLabel = theme === 'dark' ? labels.lightMode : labels.darkMode;
  const themeAriaLabel = theme === 'dark' ? labels.switchToLight : labels.switchToDark;

  return (
    <aside
      data-testid="sidebar"
      {...rest}
      className={`
        flex flex-col h-full border-r border-border bg-[var(--color-sidebar)] text-foreground
        transition-all duration-200 ease-in-out
        ${isCollapsed ? 'w-16' : 'w-60'}
        ${className ?? ''}
      `}
    >
      {/* Header / Brand & Toggle */}
      <div className={`flex min-h-12 items-center border-b border-border p-3 ${isCollapsed ? 'justify-center' : 'justify-between gap-2'}`}>
        {!isCollapsed && (
          <span className="truncate px-1 text-sm font-semibold text-foreground">
            {labels.appName}
          </span>
        )}
        <button
          type="button"
          data-testid="sidebar-toggle"
          onClick={onToggle}
          title={isCollapsed ? labels.expandSidebar : labels.collapseSidebar}
          className="rounded-md p-1.5 text-muted transition-colors hover:bg-[var(--color-sidebar-hover)] hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
          aria-label={isCollapsed ? labels.expandSidebar : labels.collapseSidebar}
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className={`transition-transform duration-200 ${isCollapsed ? 'rotate-180' : ''}`}
          >
            <polyline points="15 18 9 12 15 6" />
          </svg>
        </button>
      </div>

      <nav className="scrollbar-hidden flex-1 overflow-y-auto px-2 py-3" aria-label={labels.workspace}>
        <div className="mb-3">
          <button
            type="button"
            data-testid="sidebar-home"
            data-active={isHomeActive}
            aria-current={isHomeActive ? 'page' : undefined}
            aria-label={labels.openHome}
            title={isCollapsed ? labels.home : labels.openHome}
            onClick={() => onToolSelect('home')}
            className={`
              relative flex w-full items-center ${isCollapsed ? 'justify-center px-0' : 'gap-3 px-3'} rounded-md py-2.5 text-left
              transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring
              ${isHomeActive
                ? 'bg-[var(--color-active)] text-foreground before:absolute before:inset-y-2 before:left-0 before:w-0.5 before:rounded-full before:bg-[var(--module-accent)]'
                : 'text-muted hover:bg-[var(--color-sidebar-hover)] hover:text-foreground'
              }
            `}
          >
            <span className="flex h-5 w-5 flex-shrink-0 items-center justify-center">
              <HomeIcon />
            </span>
            <span className={`truncate text-sm font-medium transition-all duration-200 ${isCollapsed ? 'hidden' : 'block'}`}>
              {labels.home}
            </span>
          </button>
        </div>

        {!isCollapsed && (
          <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
            {labels.tools}
          </p>
        )}
        <ul className="space-y-1">
          {tools.filter((tool) => tool.id !== 'settings').map((tool) => {
            const isActive = tool.id === activeToolId;
            const badge = toolBadges?.[tool.id];
            const tooltip = badge?.label ? `${tool.name} (${badge.label})` : tool.name;
            return (
              <li key={tool.id}>
                <button
                  type="button"
                  data-testid={`sidebar-tool-item-${tool.id}`}
                  data-active={isActive}
                  aria-current={isActive ? 'page' : undefined}
                  aria-label={isCollapsed ? tooltip : undefined}
                  title={isCollapsed ? tooltip : badge?.label}
                  onClick={() => onToolSelect(tool.id)}
                  className={`
                    relative flex w-full items-center ${isCollapsed ? 'justify-center px-0' : 'gap-3 px-3'} rounded-md py-2.5 text-left
                    transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring
                    ${isActive
                      ? 'bg-[var(--color-active)] text-foreground before:absolute before:inset-y-2 before:left-0 before:w-0.5 before:rounded-full before:bg-[var(--module-accent)]'
                      : 'text-muted hover:bg-[var(--color-sidebar-hover)] hover:text-foreground'
                    }
                  `}
                >
                  {/* Icon */}
                  <span className="relative flex h-5 w-5 flex-shrink-0 items-center justify-center">
                    <ToolIcon name={tool.icon} />
                    {isCollapsed && badge && (
                      <span
                        data-testid={`sidebar-tool-badge-dot-${tool.id}`}
                        aria-hidden="true"
                        className={`absolute -right-1 -top-1 h-2 w-2 rounded-full ring-2 ring-[var(--color-sidebar)] ${badgeDotClass(badge.tone)}`}
                      />
                    )}
                  </span>

                  {/* Name */}
                  <span
                    data-testid="tool-name"
                    className={`min-w-0 flex-1 truncate text-sm font-medium transition-all duration-200 ${
                      isCollapsed ? 'hidden' : 'block'
                    }`}
                  >
                    {tool.name}
                  </span>

                  {!isCollapsed && badge && (
                    <span
                      data-testid={`sidebar-tool-badge-${tool.id}`}
                      aria-label={badge.label}
                      className="ml-auto inline-flex shrink-0 items-center gap-1.5 rounded-full bg-surface px-2 py-0.5 text-[11px] font-medium tabular-nums text-foreground"
                    >
                      <span
                        aria-hidden="true"
                        className={`h-1.5 w-1.5 rounded-full ${badgeDotClass(badge.tone)}`}
                      />
                      {badge.text ? <span>{badge.text}</span> : null}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="space-y-1 border-t border-border p-2">
        {tools.filter((tool) => tool.id === 'settings').map((tool) => {
          const isActive = tool.id === activeToolId;
          return (
            <button
              key={tool.id}
              type="button"
              data-testid={`sidebar-tool-item-${tool.id}`}
              data-active={isActive}
              aria-current={isActive ? 'page' : undefined}
              aria-label={isCollapsed ? tool.name : undefined}
              title={isCollapsed ? tool.name : undefined}
              onClick={() => onToolSelect(tool.id)}
              className={`relative flex w-full items-center ${isCollapsed ? 'justify-center px-0' : 'gap-3 px-3'} rounded-md py-2.5 text-left transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring ${isActive ? 'bg-[var(--color-active)] text-foreground before:absolute before:inset-y-2 before:left-0 before:w-0.5 before:rounded-full before:bg-[var(--module-accent)]' : 'text-muted hover:bg-[var(--color-sidebar-hover)] hover:text-foreground'}`}
            >
              <span className="flex h-5 w-5 flex-shrink-0 items-center justify-center"><ToolIcon name={tool.icon} /></span>
              <span data-testid="tool-name" className={`truncate text-sm font-medium ${isCollapsed ? 'hidden' : 'block'}`}>{tool.name}</span>
            </button>
          );
        })}
        {onThemeToggle && theme && (
          <button
            data-testid="theme-toggle"
            type="button"
            onClick={onThemeToggle}
            title={isCollapsed ? themeAriaLabel : undefined}
            className={`flex w-full items-center ${isCollapsed ? 'justify-center px-0' : 'gap-3 px-3'} rounded-md py-2.5 text-left text-muted hover:bg-[var(--color-sidebar-hover)] hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring`}
            aria-label={themeAriaLabel}
            aria-pressed={theme === 'light'}
          >
            <span className="flex h-5 w-5 flex-shrink-0 items-center justify-center">
              {theme === 'dark' ? (
                <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.93 4.93l1.42 1.42M17.65 17.65l1.42 1.42M2 12h2M20 12h2M4.93 19.07l1.42-1.42M17.65 6.35l1.42-1.42" /></svg>
              ) : (
                <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12.8A8.5 8.5 0 1 1 11.2 3a6.7 6.7 0 0 0 9.8 9.8Z" /></svg>
              )}
            </span>
            <span className={`truncate text-sm font-medium ${isCollapsed ? 'hidden' : 'block'}`}>{themeLabel}</span>
          </button>
        )}
        {onLocaleToggle && localeLabel && (
          <button
            data-testid="locale-toggle"
            type="button"
            onClick={onLocaleToggle}
            title={isCollapsed ? `${localeAriaLabel ?? labels.language}: ${localeLabel}` : undefined}
            className={`flex w-full items-center ${isCollapsed ? 'justify-center px-0' : 'gap-3 px-3'} rounded-md py-2.5 text-left text-muted hover:bg-[var(--color-sidebar-hover)] hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring`}
            aria-label={localeAriaLabel ?? labels.language}
          >
            <span className="flex h-5 w-5 flex-shrink-0 items-center justify-center text-xs font-semibold">文</span>
            <span className={`truncate text-sm font-medium ${isCollapsed ? 'hidden' : 'block'}`}>{localeLabel}</span>
          </button>
        )}
      </div>
    </aside>
  );
}
