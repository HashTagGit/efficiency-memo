import type { TodaySession } from "./today-data";

export interface TimelineBounds {
  startMinute: number;
  endMinute: number;
}

export interface TimelineSessionLayout {
  session: TodaySession;
  startMinute: number;
  endMinute: number;
  top: number;
  height: number;
}

export interface TimelineInterval {
  started_at: string;
  ended_at: string;
}

export interface TimelineIntervalLayout {
  startMinute: number;
  endMinute: number;
  top: number;
  height: number;
}

export interface VisualVerticalBox {
  top: number;
  height: number;
}

export const TIMELINE_BOUNDS: TimelineBounds = {
  startMinute: 0,
  endMinute: 1440,
};

function dayRange(date: string): { start: number; end: number } {
  const startDate = new Date(date + "T00:00:00");
  const endDate = new Date(startDate);
  endDate.setDate(endDate.getDate() + 1);
  return { start: startDate.getTime(), end: endDate.getTime() };
}

function sessionMinutes(
  session: TimelineInterval,
  date: string,
): { startMinute: number; endMinute: number } {
  const day = dayRange(date);
  const wallMinute = (timestamp: number) => {
    if (timestamp <= day.start) return 0;
    if (timestamp >= day.end) return 1440;
    const value = new Date(timestamp);
    return Math.round(value.getHours() * 60 + value.getMinutes() + value.getSeconds() / 60);
  };
  return {
    startMinute: wallMinute(new Date(session.started_at).getTime()),
    endMinute: wallMinute(new Date(session.ended_at).getTime()),
  };
}

export function layoutTimelineInterval(
  interval: TimelineInterval,
  date: string,
  hourHeight: number,
): TimelineIntervalLayout {
  const minutes = sessionMinutes(interval, date);
  return {
    ...minutes,
    top: minutes.startMinute / 60 * hourHeight,
    height: Math.max(24, (minutes.endMinute - minutes.startMinute) / 60 * hourHeight - 2),
  };
}

export function layoutTimelineSessions(
  sessions: TodaySession[],
  date: string,
  hourHeight: number,
): TimelineSessionLayout[] {
  return sessions.map((session) => {
    const layout = layoutTimelineInterval(session, date, hourHeight);
    return {
      session,
      ...layout,
    };
  });
}

/**
 * Checks whether a block visually collides vertically with any block in the opposite track,
 * accounting for rendered minimum pixel heights (e.g. 24px min-height on short blocks).
 */
export function hasVisualVerticalOverlap(
  target: VisualVerticalBox,
  others: readonly VisualVerticalBox[],
): boolean {
  const targetBottom = target.top + target.height;
  return others.some((other) => target.top < other.top + other.height && other.top < targetBottom);
}

/**
 * Resolves transitively connected split clusters so that when a plan cluster visually overlaps
 * an actual session, every lane in that overlapping cluster splits cleanly into the left track
 * while non-overlapping blocks expand across the full column width.
 */
export function resolveTimelineSplitFlags(
  plans: readonly VisualVerticalBox[],
  sessions: readonly VisualVerticalBox[],
): { planSplits: boolean[]; sessionSplits: boolean[] } {
  const planSplits = plans.map((plan) => hasVisualVerticalOverlap(plan, sessions));
  // Propagate split across visually overlapping plan siblings so multi-lane clusters stay aligned.
  let changed = true;
  while (changed) {
    changed = false;
    for (let i = 0; i < plans.length; i += 1) {
      if (planSplits[i]) continue;
      for (let j = 0; j < plans.length; j += 1) {
        if (planSplits[j] && hasVisualVerticalOverlap(plans[i], [plans[j]])) {
          planSplits[i] = true;
          changed = true;
          break;
        }
      }
    }
  }
  const sessionSplits = sessions.map((session) => hasVisualVerticalOverlap(session, plans));
  return { planSplits, sessionSplits };
}

export function snapTimelineMinute(
  offsetY: number,
  startMinute: number,
  hourHeight: number,
): number {
  const minute = startMinute + offsetY / hourHeight * 60;
  return Math.min(1395, Math.max(0, Math.round(minute / 15) * 15));
}
