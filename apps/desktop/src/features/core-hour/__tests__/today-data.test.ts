import { beforeEach, describe, expect, it, vi } from "vitest";
import { dbExecute, dbSelect } from "../../../lib/db";
import {
  elapsedSecondsForDay,
  loadLatestActivity,
  loadRecentActivities,
  loadTodaySessions,
  setActivityFavorite,
  totalSessionSeconds,
} from "../today-data";

vi.mock("../../../lib/db", () => ({
  dbExecute: vi.fn().mockResolvedValue(undefined),
  dbSelect: vi.fn().mockResolvedValue([]),
}));

describe("CoreHour Today data", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("normalizes recent, latest, and completed sessions", async () => {
    vi.mocked(dbSelect)
      .mockResolvedValueOnce([{
        activity: "Write release notes",
        default_tag_id: "tag-1",
        tag_name: "Deep work",
        tag_color: "#d6a24a",
        is_favorite: 1,
        last_used_at: "2026-08-27T09:00:00.000Z",
      }])
      .mockResolvedValueOnce([{
        activity: "Latest task",
        default_tag_id: null,
        tag_name: null,
        tag_color: null,
        is_favorite: 0,
        last_used_at: "2026-08-27T11:00:00.000Z",
      }])
      .mockResolvedValueOnce([{
        id: "session-1",
        activity: "Write release notes",
        started_at: "2026-08-27T09:00:00.000Z",
        ended_at: "2026-08-27T10:00:00.000Z",
        elapsed_seconds: 3600,
        default_tag_id: "tag-1",
        tag_name: "Deep work",
        tag_color: "#d6a24a",
        is_favorite: 0,
      }]);

    const recent = await loadRecentActivities("local-user");
    const latest = await loadLatestActivity("local-user");
    const today = await loadTodaySessions("local-user", new Date(2026, 7, 27, 12));

    expect(recent[0]).toMatchObject({ activity: "Write release notes", is_favorite: true });
    expect(latest).toMatchObject({ activity: "Latest task", is_favorite: false });
    expect(today[0]).toMatchObject({ id: "session-1", elapsed_seconds: 3600, is_favorite: false, can_delete: true });
  });

  it("maps deletion eligibility from the plan and suggestion links", async () => {
    vi.mocked(dbSelect).mockResolvedValueOnce([0, 1].map((can_delete) => ({
      started_at: "2026-08-27T09:00:00.000Z",
      ended_at: "2026-08-27T10:00:00.000Z",
      elapsed_seconds: 3600,
      is_favorite: 0,
      can_delete,
    })));
    const sessions = await loadTodaySessions("local-user", new Date(2026, 7, 27, 12));
    expect(sessions.map((row) => row.can_delete)).toEqual([false, true]);
    const sql = vi.mocked(dbSelect).mock.calls[0]?.[0];
    expect(sql).toContain("NOT EXISTS (SELECT 1 FROM ch_plans p WHERE p.session_id = s.id)");
    expect(sql).toContain("NOT EXISTS (SELECT 1 FROM aa_activity_suggestions a WHERE a.session_id = s.id)");
  });

  it("updates favorite state for the matching activity and tag", async () => {
    await setActivityFavorite("local-user", "Write release notes", "tag-1", true);

    expect(dbExecute).toHaveBeenCalledOnce();
    expect(vi.mocked(dbExecute).mock.calls[0]?.[1]).toEqual([1, "local-user", "Write release notes", "tag-1"]);
  });

  it("clamps a cross-midnight session to today's wall-clock overlap", async () => {
    const noon = new Date(2026, 7, 27, 12);
    const midnight = new Date(2026, 7, 27, 0);
    vi.mocked(dbSelect).mockResolvedValueOnce([{
      id: "session-2",
      activity: "Late work",
      started_at: new Date(midnight.getTime() - 30 * 60 * 1000).toISOString(),
      ended_at: new Date(midnight.getTime() + 30 * 60 * 1000).toISOString(),
      elapsed_seconds: 1800,
      default_tag_id: null,
      tag_name: null,
      tag_color: null,
      is_favorite: 0,
    }]);

    const sessions = await loadTodaySessions("local-user", noon);

    expect(sessions[0]?.elapsed_seconds).toBe(900);
  });

  it("prorates active elapsed time across local midnight", () => {
    const midnight = new Date(2026, 7, 27, 0);
    const now = new Date(midnight.getTime() + 30 * 60 * 1000);

    expect(elapsedSecondsForDay(
      new Date(midnight.getTime() - 30 * 60 * 1000).toISOString(),
      now,
      1800,
      now,
    )).toBe(900);
  });

  it("sums apportioned daily session slices", () => {
    const session = {
      id: "session-3",
      activity: "Across midnight",
      started_at: "2026-08-27T23:30:00+08:00",
      ended_at: "2026-08-28T00:30:00+08:00",
      elapsed_seconds: 900,
      default_tag_id: null,
      tag_name: null,
      tag_color: null,
      is_favorite: false,
    };
    expect(totalSessionSeconds([
      [session],
      [{ ...session, elapsed_seconds: 900 }],
    ])).toBe(1800);
  });
});
