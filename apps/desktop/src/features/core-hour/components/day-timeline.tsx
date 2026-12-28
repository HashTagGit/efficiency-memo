import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  TIMELINE_BOUNDS,
  layoutTimelineSessions,
  resolveTimelineSplitFlags,
  snapTimelineMinute,
} from "../timeline-layout";
import type { TodaySession } from "../today-data";
import { useI18n } from "../../../lib/i18n";
import { isoDay } from "../analytics";
import { layoutPlannedBlocks, type PlannedBlock } from "../planned-blocks";
import type { PlanRange } from "../plan-interaction";
import {
  InteractivePlanBlock,
  type PlanPointerPosition,
} from "./interactive-plan-block";

const HOUR_HEIGHT = 64;

/** Compact anchors offered by the time-jump control. */
const JUMP_HOURS = [0, 6, 12, 18] as const;

function prefersReducedMotion(): boolean {
  return typeof window !== "undefined"
    && typeof window.matchMedia === "function"
    && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

interface TimelineTimeJumpProps {
  /** The scrollable timeline viewport to move. */
  scrollRef: React.RefObject<HTMLDivElement | null>;
  hourHeight: number;
  startMinute: number;
  className?: string;
}

/**
 * Compact keyboard-accessible control that scrolls a timeline viewport to a fixed hour.
 * Shared by DayTimeline and WeekTimeline so both views behave identically.
 */
export function TimelineTimeJump({ scrollRef, hourHeight, startMinute, className }: TimelineTimeJumpProps) {
  const { t } = useI18n();

  function jumpToHour(hour: number) {
    const container = scrollRef.current;
    if (!container) return;
    const top = Math.max(0, (hour * 60 - startMinute) / 60 * hourHeight);
    if (typeof container.scrollTo === "function") {
      container.scrollTo({ top, behavior: prefersReducedMotion() ? "auto" : "smooth" });
      return;
    }
    container.scrollTop = top;
  }

  return (
    <div
      role="group"
      aria-label={t("timeline.jumpToTime")}
      className={"flex items-center gap-1 " + (className ?? "")}
    >
      {JUMP_HOURS.map((hour) => {
        const label = String(hour).padStart(2, "0") + ":00";
        return (
          <button
            key={hour}
            type="button"
            onClick={() => jumpToHour(hour)}
            aria-label={t("timeline.jumpToTimeNamed", { time: label })}
            className="rounded-md border border-control-border px-1.5 py-0.5 text-[11px] font-medium tabular-nums text-muted hover:bg-surface-strong hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
          >
            {label}
          </button>
        );
      })}
    </div>
  );
}

interface DayTimelineProps {
  date: string;
  sessions: TodaySession[];
  plans: PlannedBlock[];
  onAddPlan: (startedAt: Date) => void;
  onEditPlan: (plan: PlannedBlock) => void;
  onUpdatePlan: (plan: PlannedBlock, range: PlanRange) => Promise<void>;
  onEditSession: (session: TodaySession) => void;
}

export function DayTimeline({ date, sessions, plans, onAddPlan, onEditPlan, onUpdatePlan, onEditSession }: DayTimelineProps) {
  const { locale, t } = useI18n();
  const bounds = TIMELINE_BOUNDS;
  const layout = layoutTimelineSessions(sessions, date, HOUR_HEIGHT);
  const planLayout = layoutPlannedBlocks(plans, date, HOUR_HEIGHT);
  const { planSplits, sessionSplits } = resolveTimelineSplitFlags(planLayout, layout);
  const scrollRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const [now, setNow] = useState(() => new Date());
  const hours = Array.from(
    { length: (bounds.endMinute - bounds.startMinute) / 60 + 1 },
    (_, index) => bounds.startMinute / 60 + index,
  );
  const canvasHeight = (bounds.endMinute - bounds.startMinute) / 60 * HOUR_HEIGHT;
  const formatter = useMemo(
    () => new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit" }),
    [locale],
  );
  const nowMinute = now.getHours() * 60 + now.getMinutes();
  const showNow = isoDay(now) === date;

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const current = new Date();
    const targetMinute = isoDay(current) === date
      ? current.getHours() * 60 + current.getMinutes()
      : 8 * 60;
    if (scrollRef.current) {
      scrollRef.current.scrollTop = Math.max(0, targetMinute / 60 * HOUR_HEIGHT - 2 * HOUR_HEIGHT);
    }
  }, [date]);

  function addAtMinute(minute: number) {
    const startedAt = new Date(date + "T00:00:00");
    startedAt.setMinutes(minute);
    onAddPlan(startedAt);
  }

  function handleCanvasClick(event: React.MouseEvent<HTMLDivElement>) {
    const boundsRect = event.currentTarget.getBoundingClientRect();
    const minute = snapTimelineMinute(event.clientY - boundsRect.top, bounds.startMinute, HOUR_HEIGHT);
    addAtMinute(minute);
  }

  function handleCanvasKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    const targetMinute = isoDay(now) === date ? nowMinute : 8 * 60;
    addAtMinute(snapTimelineMinute(targetMinute / 60 * HOUR_HEIGHT, bounds.startMinute, HOUR_HEIGHT));
  }

  function resolvePointer(_clientX: number, clientY: number): PlanPointerPosition {
    const rect = canvasRef.current?.getBoundingClientRect();
    return {
      date,
      minute: rect ? (clientY - rect.top) / HOUR_HEIGHT * 60 : 0,
    };
  }

  const trackWidthExpr = "(100% - 5.75rem)";

  return (
    <section aria-labelledby="timeline-heading">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 id="timeline-heading" className="text-base font-semibold text-foreground">{t("timeline.title")}</h2>
          <p className="mt-1 text-sm text-muted">{t("coreHour.planTimelineHint")}</p>
        </div>
        <TimelineTimeJump
          scrollRef={scrollRef}
          hourHeight={HOUR_HEIGHT}
          startMinute={bounds.startMinute}
          className="shrink-0"
        />
      </div>
      <div className="overflow-hidden rounded-xl border border-border bg-surface shadow-sm">
        <div ref={scrollRef} className="scrollbar-thin max-h-[34rem] overflow-auto">
          <div ref={canvasRef} className="relative min-w-[28rem]" style={{ height: canvasHeight }}>
            {hours.map((hour, index) => (
              <div
                key={hour}
                className="pointer-events-none absolute inset-x-0 border-t border-border/70"
                style={{ top: index * HOUR_HEIGHT }}
              >
                <span className="absolute left-3 top-0 -translate-y-1/2 bg-surface px-1 text-[11px] tabular-nums text-muted">
                  {String(hour).padStart(2, "0")}:00
                </span>
              </div>
            ))}
            <div
              className="absolute bottom-0 left-16 right-0 top-0 cursor-crosshair focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus-ring"
              onClick={handleCanvasClick}
              onKeyDown={handleCanvasKeyDown}
              role="button"
              tabIndex={0}
              aria-label={t("coreHour.addPlan")}
            />
            {planLayout.map((item, index) => {
              const split = planSplits[index];
              const fraction = split ? 0.48 : 1;
              return (
                <InteractivePlanBlock
                  key={item.plan.id}
                  plan={item.plan}
                  date={date}
                  hourHeight={HOUR_HEIGHT}
                  availableDates={[date]}
                  resolvePointer={resolvePointer}
                  onEdit={onEditPlan}
                  onUpdate={onUpdatePlan}
                  style={{
                    top: item.top,
                    height: item.height,
                    left: `calc(4.75rem + ${trackWidthExpr} * ${(item.lane / item.laneCount) * fraction})`,
                    width: `calc(${trackWidthExpr} * ${fraction / item.laneCount} - 2px)`,
                  }}
                />
              );
            })}
            {layout.map((item, index) => {
              const color = item.session.tag_color ?? "var(--actual)";
              const split = sessionSplits[index];
              const activityName = item.session.activity || t("today.unnamed");
              const durationMinutes = Math.round(item.session.elapsed_seconds / 60);
              const timeSummary = `${formatter.format(new Date(item.session.started_at))} – ${formatter.format(new Date(item.session.ended_at))} · ${durationMinutes} ${t("coreHour.minutes")}`;
              return (
                <button
                  key={item.session.id}
                  type="button"
                  title={`${activityName} · ${timeSummary}`}
                  onClick={(event) => {
                    event.stopPropagation();
                    onEditSession(item.session);
                  }}
                  className="absolute right-4 z-10 overflow-hidden rounded-md border border-border border-l-4 px-3 py-1.5 text-left shadow-sm transition-[filter,transform] hover:-translate-y-px hover:brightness-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
                  style={{
                    top: item.top,
                    height: item.height,
                    left: split ? `calc(4.75rem + ${trackWidthExpr} * 0.5)` : "4.75rem",
                    borderLeftColor: color,
                    backgroundColor: "color-mix(in srgb, " + color + " 14%, var(--surface))",
                  }}
                  aria-label={t("timeline.edit", { activity: activityName })}
                >
                  <span className="block truncate text-sm font-semibold text-foreground">
                    {activityName}
                  </span>
                  {item.height >= 38 && (
                    <span className="mt-0.5 block truncate text-xs text-muted">
                      {timeSummary}
                    </span>
                  )}
                </button>
              );
            })}
            {showNow && (
              <div
                className="pointer-events-none absolute left-14 right-0 z-20 border-t border-info"
                style={{ top: (nowMinute - bounds.startMinute) / 60 * HOUR_HEIGHT }}
              >
                <span className="absolute -left-1 top-0 h-2.5 w-2.5 -translate-y-1/2 rounded-full bg-info" />
                <span className="absolute left-3 top-0 -translate-y-1/2 bg-surface px-1 text-[10px] font-medium text-info">
                  {t("timeline.now")}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
