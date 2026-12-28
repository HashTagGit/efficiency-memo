# Changelog

All notable changes to this project will be documented in this file.

## [0.7.0] - 2026-12-28

### Added
- Planned block deletion (`delete_core_hour_planned_block`) and unlinked completed session deletion (`delete_core_hour_session_block`) with inline confirmation in CoreHour timeline/today editors.
- Imported desktop pet package removal (`delete_imported_desktop_pet`) with atomic `amber-cat` fallback and window refresh handling.
- Live cross-window desktop pet theme, palette, and locale synchronization (`set_desktop_pet_appearance`) over the Tauri pet view channel.
- Tag color editing, preset color swatches, `Escape` cancel, and archived tag restoration in CoreHour Tags.
- Global sidebar live status badges for active/paused/review-due CoreHour focus sessions and due Pause & Hydrate reminders, plus persisted sidebar collapse state.
- Presentational `Select` component in `@memo/ui` with accessible label and error association.

### Changed
- CoreHour Day and Week timelines now expand blocks to full column width when plans and actual sessions do not visually overlap, shrink short-block resize handles with tap-to-edit fallback, restore thin themed scrollbars, and expose hover summaries.
- Pause & Hydrate now places live Break and Hydration cards at the top of the workspace, decouples active-weekday toggles from the edited schedule day, replaces rainbow status-colored day buttons with consistent selection tokens, and displays a sticky unsaved-changes bar.
- Activity Assist moves its save bar below Exclusions with unsaved-change and discard controls.
- `@memo/ui` `Modal` adds Tab focus trapping, focus restoration, unique title IDs, and bounded viewport-height scrolling; `Input` links labels and error messages via `useId()`; `Sidebar` promotes `Now` to an explicit navigation item and prevents collapsed header overflow.
- Unified CoreHour subpage container widths, sticky `on-accent` sub-navigation, `PageHeader` alignment, Recharts dark-mode hover cursor styling, Settings segmented radio controls, CJK system fallback font stack, and non-blocking post-render desktop pet startup (`minWidth: 800`, `minHeight: 560` on the main window).
- Hardened `savePlannedBlock` and `skipPlannedBlock` against stale or deleted plan resurrection.

## [0.5.0] - 2026-11-23

### Changed
- Pet Assistant now groups multi-variant packages into one pet card with a variant picker, and the selected form persists across restarts.
- Bundled desktop pets are now three single-sheet packages (Amber Cat, Lantern Moth, Pocket Robot) plus two multi-form collections: Clawd on Desk and Mole Baby.
- Multi-form pet imports (V3) now require a ZIP so every variant sheet arrives together; single-sheet V1/V2 imports are unchanged.
- Sleep frame selection validates the atlas cell, and V1/V2 imports keep filenames with spaces.
- SQLite snapshots, restore sidecars, and retained WebDAV helpers now resolve the same Tauri application-config directory used by tauri-plugin-sql.
- Ember, Grove, and Tide now expose consistent focus, planned, actual, recovery, hydration, privacy, and suggestion color roles in both light and dark modes.
- Global Settings now opens a dedicated appearance and language workspace instead of the deferred WebDAV sync page.
- The desktop shell, CoreHour, and Pause & Hydrate now support persisted English and Simplified Chinese translations.
- CoreHour and Pause & Hydrate are active product workflows. Charger Reminder has been retired to a local ignored archive; WebDAV sync is out of scope.
- Documentation now describes the native Tauri window as the supported entry point; the Vite server is not a standalone application.
- The desktop app now opens with an automatic local profile instead of showing sign-in and sign-out controls.
- The desktop workspace now supports persisted light and dark themes with reorganized navigation and consistent action styling.

### Added
- Multi-variant V3 Codex Pet packages: one pet identity can carry 2–64 named variants, each with its own V1/V2 sheet and optional sleeping frame.
- Clawd on Desk collection with the Clawd crab, Calico, and Cloudling themes under one pet; Mole Baby collection with seed, junior, middle, senior, classic, super, water, wood, and fire forms under one pet.
- Windows desktop pet with selectable Codex Pet packages, reminder bubbles, focus poses, edge docking, and pointer gaze.
- Bundled Mole Baby (拉姆 from mole-baby) and Clawd on Desk (clawd-on-desk) Codex Pet artworks, with per-package notices, an installed third-party notice, and reproducible collection builders.
- CoreHour uncertain-time review for suspend/background timer gaps and Windows system idle, with keep, trim, or discard decisions that persist across restart.
- A privacy-limited Windows last-input clock adapter; no key, window, application, or content events are collected.
- CoreHour direct planning with pointer/keyboard movement, cross-day Week moves, start/end resize handles, 15-minute snapping, and bilingual failure feedback.
- Reusable selected-week and current-week plan-versus-actual review metrics for planned time, actual time, completion rate, and variance.
- Data & Privacy Center with local record inventory, single-file portable backup, validated restore preview, readable module JSON exports, and scoped/full reset confirmation.
- Startup restore replacement with WAL/SHM rollback protection and preference application only after the database swap succeeds.
- CoreHour Plan vs Actual with separate planned blocks, bilingual day/week timelines, skip/edit actions, and atomic conversion into confirmed sessions.
- A seventh SQLite migration for CoreHour planned blocks and their optional links to actual sessions.
- System/light/dark appearance modes and three persisted semantic color palettes: Ember, Grove, and Tide.
- Pause & Hydrate standalone tool with break and hydration schedules, native notifications, focus deferral, completion/postpone/mute actions, and timestamped local history.
- A sixth SQLite migration for Pause & Hydrate reminder state and events.
- CoreHour daily focus goals with live Today progress and a bilingual Insights workspace for weekly comparison, goal consistency, trends, activities, and tags.
- CoreHour day timeline with colored session blocks, previous/today/next navigation, current-time marker, and click-to-add manual time.
- Manual CoreHour session entry and completed-session editing with overlap validation.
- CoreHour Today workspace with activity descriptions, default tags, recent/favorite quick starts, daily sessions, and a session-end summary.
- A fifth SQLite migration for CoreHour session activity context.
- CoreHour timer, history, tags, and settings routes for local sessions and daily review.
- Persisted session duration and check-in duration through a fourth SQLite migration.
- One native background notification per due CoreHour check-in.

## [0.0.2] - 2026-06-21

### Changed
- **`@memo/ui` design-token retune** — every component now uses the dark-theme design tokens defined in `apps/desktop/src/index.css` (`bg-accent`, `bg-surface`, `bg-card`, `text-foreground`, `text-muted`, `border-border`, `ring-accent`, etc.). Removed all hardcoded light-theme colors (`bg-white`, `bg-blue-600`, `text-gray-900`, `bg-neutral-50`, etc.) that were silently breaking the dark theme.
  - `Button`, `Card`, `Modal`, `Sidebar`, `Shell` retuned to design tokens
  - Card, Modal, Sidebar, Shell gained `className` and `...rest` prop forwarding for tailwind overrides
- **Page migrations** — `apps/desktop/src/pages/dashboard`, `settings/sync`, and `sign-in` migrated from hardcoded colors to the new component library
  - Sync page replaces 3 hand-rolled inputs and a hand-rolled status banner with `Input`, `Alert`, `PageHeader`, and `Button` components
  - Dashboard and sign-in pages adopt `PageHeader`, `EmptyState`, `Input` for consistency with the rest of the app

### Added
- **`@memo/ui` new shared components** — four presentational components that replace repeated hand-rolled patterns across pages:
  - `Input` — labeled text input with `error` and `disabled` states; `forwardRef`
  - `Alert` — `info` / `success` / `warning` / `error` variants with optional dismiss button; `role="alert"`; `forwardRef`
  - `EmptyState` — centered icon + title + description + optional `action` slot; `forwardRef`
  - `PageHeader` — page title (uses `font-display` — Cormorant Garamond) + optional `subtitle` and `action`; `forwardRef`
- **New tests** — 53 new tests across `Input` (17), `Alert` (13), `EmptyState` (12), `PageHeader` (11); existing 5 component test files updated for the new className patterns. `@memo/ui` test suite is now 98/98 passing across 9 test files.

### Notes
- No new runtime dependencies; no Rust/Tauri changes; `apps/desktop/src/index.css` design tokens untouched; `packages/shared/` untouched.
- This release is a UI refactor with no behavior changes — every existing user flow and command surface is preserved.

## [0.1.0-desktop] - 2026-06-09

### Added
- Tauri v2 desktop app (`apps/desktop/`) — local-first architecture with SQLite, local auth, and WebDAV sync
- WebDAV sync engine — 4 Tauri commands (`sync_export`, `sync_import`, `sync_list`, `store_webdav_credentials`) with OS keychain credential storage
- Sync UI settings page — WebDAV config, manual sync actions (Export & Upload / Download & Import), remote backup list
- Windows installer targets — MSI + NSIS with WebView2 bootstrapper
- macOS and Linux bundle targets — DMG, AppImage, deb, rpm
- Local auth module — no passwords, no Supabase, single-user desktop tool with `signIn`/`signOut`/`getCurrentUser`
- SQLite database layer — `lib/db.ts` singleton, `dbSelect`/`dbExecute` helpers, `DevicePersistenceContract` for Charger-Reminder, `DbResult` for CoreHour
- 3 SQLite DDL migrations — ported from Supabase (`0001_cr_device_reminder.sql`, `0002_cr_seed_presets.sql`, `0003_ch_core_hour.sql`)
- React Router 7 SPA routing — replaces Next.js App Router in the desktop app
- `tauri-plugin-sql` — SQLite database access from the Tauri webview

### Changed
- `apps/web/` has been archived; desktop is the sole distribution surface
- Desktop features are independent copies in `apps/desktop/src/features/` (not symlinks), to avoid coupling between surfaces
- Sync is manual trigger only (Strategy A: per-device folders, last-write-wins); no background auto-sync in v1

### Infrastructure
- Vite 6 + React 19 for the desktop frontend build
- `reqwest_dav` 0.3 (WebDAV client), `keyring` 3 (OS keychain), `rusqlite` 0.31 (direct SQLite), `sha2` + `hex` (checksums), `chrono` (timestamps)
- `Cargo.toml` release profile: LTO + strip + panic=abort for small binary size
- Preloaded SQLite database: `sqlite:efficiency-memo.db` with automatic migration on first launch

## [0.0.1] - 2026-06-06

### Added
- Charger Reminder — battery tracking tool with heuristic reminders and device presets
- CoreHour — time tracking tool with periodic check-ins and tag-based categorization
- Supabase-authenticated shell with magic-link sign-in and mock auth for E2E
- Tool registry pattern with self-registering features and dynamic discovery

### Setup
- pnpm workspace monorepo with `apps/web`, `packages/shared`, `packages/ui`
- Next.js 16 App Router with TypeScript strict mode
- Tailwind CSS v4 for styling
- Vitest for unit/integration testing (300 cases)
- Playwright for E2E testing (53 specs)
- ESLint via `eslint-config-next`

### Infrastructure
- Supabase local setup with Postgres + Auth
- Row Level Security (RLS) policies on all tables
- Mock auth system for development and E2E testing
- SQL migrations for Charger-Reminder (`001`, `002`) and CoreHour (`003`)

### Distribution
- Initial release with Charger-Reminder and CoreHour tools.

[0.1.0-desktop]: https://github.com/HashTagGit/efficiency-memo/releases/tag/v0.1.0-desktop
[0.0.1]: https://github.com/HashTagGit/efficiency-memo/releases/tag/v0.0.1
[0.0.2]: https://github.com/HashTagGit/efficiency-memo/releases/tag/v0.0.2
