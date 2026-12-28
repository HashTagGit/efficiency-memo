import { invoke } from "@tauri-apps/api/core";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { dbExecute, dbSelect } from "../../../lib/db";
import {
  deletePlannedBlock,
  layoutPlannedBlocks,
  layoutPlannedBlock,
  savePlannedBlock,
  skipPlannedBlock,
  updatePlannedBlockRange,
  validatePlanRange,
} from "../planned-blocks";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));
vi.mock("../../../lib/db", () => ({
  dbExecute: vi.fn().mockResolvedValue(undefined),
  dbSelect: vi.fn().mockResolvedValue([]),
}));

describe("planned block writes", () => {
  const input = {
    userId: "local-user",
    title: " Planning ",
    tagId: null,
    startedAt: "2026-08-28T09:00:00.000Z",
    endedAt: "2026-08-28T10:00:00.000Z",
  };
  const saved = {
    started_at: input.startedAt,
    ended_at: input.endedAt,
    status: "planned",
    session_id: null,
  };

  beforeEach(() => { vi.clearAllMocks(); });

  it("only inserts new plans and never recreates a deleted plan during editing", async () => {
    const id = await savePlannedBlock(input);
    expect(dbExecute).toHaveBeenCalledWith(
      expect.stringMatching(/^INSERT INTO ch_plans/),
      [id, input.userId, "Planning", null, input.startedAt, input.endedAt, expect.any(String)],
    );
    expect(vi.mocked(dbExecute).mock.calls[0]?.[0]).not.toContain("ON CONFLICT");
    await deletePlannedBlock(input.userId, id);
    expect(invoke).toHaveBeenCalledWith("delete_core_hour_planned_block", { userId: input.userId, planId: id });
    await expect(savePlannedBlock({ ...input, id })).rejects.toThrow("plan-not-available");
    expect(dbExecute).toHaveBeenLastCalledWith(
      expect.stringMatching(/^UPDATE ch_plans .*status = 'planned' AND session_id IS NULL/),
      ["Planning", null, input.startedAt, input.endedAt, expect.any(String), id, input.userId],
    );
  });

  it("checks persisted times and linkage for edits and rescheduling", async () => {
    const edit = { ...input, id: "plan" };
    vi.mocked(dbSelect)
      .mockResolvedValueOnce([saved])
      .mockResolvedValueOnce([{ ...saved, ended_at: input.startedAt }])
      .mockResolvedValueOnce([{ ...saved, session_id: "linked" }])
      .mockResolvedValueOnce([{ ...saved, status: "skipped" }]);
    await expect(savePlannedBlock(edit)).resolves.toBe(edit.id);
    await expect(savePlannedBlock(edit)).rejects.toThrow("plan-not-available");
    await expect(savePlannedBlock(edit)).rejects.toThrow("plan-not-available");
    await expect(updatePlannedBlockRange(edit)).rejects.toThrow("plan-not-available");
  });

  it("rejects missing and converted plans on skip and reports a stale native deletion", async () => {
    vi.mocked(dbSelect)
      .mockResolvedValueOnce([{ status: "skipped" }])
      .mockResolvedValueOnce([{ status: "completed" }]);
    await skipPlannedBlock(input.userId, "plan");
    expect(dbExecute).toHaveBeenCalledWith(
      expect.stringContaining("AND status = 'planned' AND session_id IS NULL"),
      [expect.any(String), "plan", input.userId],
    );
    await expect(skipPlannedBlock(input.userId, "converted")).rejects.toThrow("plan-not-available");
    await expect(skipPlannedBlock(input.userId, "gone")).rejects.toThrow("plan-not-available");
    vi.mocked(invoke).mockRejectedValueOnce("plan-not-available");
    await expect(deletePlannedBlock(input.userId, "gone")).rejects.toThrow("plan-not-available");
  });
});

describe("CoreHour planned blocks", () => {
  it("requires a positive same-day local range", () => {
    expect(validatePlanRange("2026-08-28T09:00", "2026-08-28T10:00")).toBeNull();
    expect(validatePlanRange("2026-08-28T10:00", "2026-08-28T09:00")).toBe("invalid-range");
    expect(validatePlanRange("2026-08-28T23:30", "2026-08-29T00:30")).toBe("cross-day");
  });

  it("assigns overlapping plans to visible lanes", () => {
    const layouts = layoutPlannedBlocks([
      { id: "a", started_at: "2026-08-28T09:00:00+08:00", ended_at: "2026-08-28T10:00:00+08:00" },
      { id: "b", started_at: "2026-08-28T09:30:00+08:00", ended_at: "2026-08-28T10:30:00+08:00" },
      { id: "c", started_at: "2026-08-28T11:00:00+08:00", ended_at: "2026-08-28T12:00:00+08:00" },
    ], "2026-08-28", 60);

    expect(layouts.map(({ plan, lane, laneCount }) => [plan.id, lane, laneCount])).toEqual([
      ["a", 0, 2],
      ["b", 1, 2],
      ["c", 0, 1],
    ]);
  });

  it("lays a plan onto local wall-clock minutes", () => {
    expect(layoutPlannedBlock({
      started_at: "2026-08-28T09:15:00+08:00",
      ended_at: "2026-08-28T10:45:00+08:00",
    }, "2026-08-28", 60)).toEqual({ top: 555, height: 88, startMinute: 555, endMinute: 645 });
  });

  it("clamps a plan to the selected day", () => {
    expect(layoutPlannedBlock({
      started_at: "2026-08-27T23:30:00+08:00",
      ended_at: "2026-08-28T00:30:00+08:00",
    }, "2026-08-28", 60)).toMatchObject({ top: 0, startMinute: 0, endMinute: 30 });
  });
});
