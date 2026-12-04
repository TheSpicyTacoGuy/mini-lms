import { describe, expect, it } from "vitest";
import {
  buildMonthGrid,
  defaultLocalDateTimeForDateKey,
  getMonthGridRangeUtc,
  groupConsultationsByDate,
  toLocalDateKey,
} from "@/lib/consultations/calendar";
import { type ConsultationRecord } from "@/types/consultations";

function makeRecord(id: string, scheduledAt: string): ConsultationRecord {
  return {
    id,
    studentId: "user-1",
    firstName: "Sam",
    lastName: "Taylor",
    reason: "Essay review",
    scheduledAt,
    status: "scheduled",
    completedAt: null,
    cancelledAt: null,
    createdAt: scheduledAt,
    updatedAt: scheduledAt,
  };
}

describe("calendar helpers", () => {
  it("builds a Monday-first month grid with accurate today and past flags", () => {
    // December 2026 starts on Tuesday (Dec 1, 2026) -> 1 leading day (Mon Nov 30)
    const today = new Date(2026, 11, 4, 10, 0);
    const cells = buildMonthGrid(2026, 11, today);

    expect(cells.length).toBe(35);
    expect(cells[0].dateKey).toBe("2026-11-30");
    expect(cells[0].isCurrentMonth).toBe(false);
    expect(cells[0].isPast).toBe(true);

    const dec4 = cells.find((c) => c.dateKey === "2026-12-04");
    expect(dec4?.isToday).toBe(true);
    expect(dec4?.isPast).toBe(false);

    const dec10 = cells.find((c) => c.dateKey === "2026-12-10");
    expect(dec10?.isCurrentMonth).toBe(true);
    expect(dec10?.isPast).toBe(false);
  });

  it("groups consultations by local date key and sorts each day chronologically", () => {
    const later = new Date(2026, 11, 8, 15, 30).toISOString();
    const earlier = new Date(2026, 11, 8, 9, 0).toISOString();

    const grouped = groupConsultationsByDate([
      makeRecord("b", later),
      makeRecord("a", earlier),
    ]);

    const key = toLocalDateKey(new Date(2026, 11, 8));
    const dayItems = grouped.get(key) ?? [];
    expect(dayItems.map((i) => i.id)).toEqual(["a", "b"]);
  });

  it("builds sensible default local booking times for future dates and today", () => {
    const now = new Date(2026, 11, 4, 10, 25);
    expect(defaultLocalDateTimeForDateKey("2026-12-09", now)).toBe(
      "2026-12-09T10:00",
    );
    expect(defaultLocalDateTimeForDateKey("2026-12-04", now)).toBe(
      "2026-12-04T11:00",
    );
  });

  it("computes valid UTC ISO boundaries spanning the visible month grid", () => {
    const { from, to } = getMonthGridRangeUtc(2026, 11);
    expect(Date.parse(from)).toBeLessThan(Date.parse(to));
    expect(toLocalDateKey(from)).toBe("2026-11-30");
    expect(toLocalDateKey(to)).toBe("2027-01-03");
  });
});
