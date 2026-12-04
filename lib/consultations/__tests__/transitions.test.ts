import { describe, expect, it } from "vitest";
import {
  buildCancelPatch,
  buildCompletionPatch,
  buildReschedulePatch,
} from "@/lib/consultations/transitions";

describe("consultation state transitions", () => {
  const nowIso = "2026-12-04T00:00:00.000Z";
  const futureIso = "2026-12-10T03:30:00.000Z";

  it("allows toggling scheduled <-> completed", () => {
    const completeResult = buildCompletionPatch("scheduled", true, nowIso);
    expect(completeResult).toEqual({
      ok: true,
      patch: { status: "completed", completed_at: nowIso },
    });

    const reopenResult = buildCompletionPatch("completed", false, nowIso);
    expect(reopenResult).toEqual({
      ok: true,
      patch: { status: "scheduled", completed_at: null },
    });
  });

  it("blocks completion toggle on cancelled consultations", () => {
    const result = buildCompletionPatch("cancelled", true, nowIso);
    expect(result.ok).toBe(false);
  });

  it("allows rescheduling only while scheduled", () => {
    const okResult = buildReschedulePatch("scheduled", futureIso);
    expect(okResult).toEqual({
      ok: true,
      patch: { scheduled_at: futureIso },
    });

    expect(buildReschedulePatch("completed", futureIso).ok).toBe(false);
    expect(buildReschedulePatch("cancelled", futureIso).ok).toBe(false);
  });

  it("allows cancelling only while scheduled", () => {
    const okResult = buildCancelPatch("scheduled", nowIso);
    expect(okResult).toEqual({
      ok: true,
      patch: {
        status: "cancelled",
        cancelled_at: nowIso,
        completed_at: null,
      },
    });

    expect(buildCancelPatch("completed", nowIso).ok).toBe(false);
    expect(buildCancelPatch("cancelled", nowIso).ok).toBe(false);
  });
});
