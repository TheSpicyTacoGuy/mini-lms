import { describe, expect, it } from "vitest";
import {
  adminListQuerySchema,
  completionSchema,
  createConsultationSchema,
  rescheduleConsultationSchema,
  studentListQuerySchema,
  toFieldErrors,
  uuidParamSchema,
} from "@/lib/consultations/schemas";

const futureIso = () => new Date(Date.now() + 3_600_000).toISOString();
const pastIso = () => new Date(Date.now() - 3_600_000).toISOString();

describe("consultation validation schemas", () => {
  it("accepts a valid future booking payload and trims whitespace", () => {
    const result = createConsultationSchema.safeParse({
      firstName: "  Ada ",
      lastName: " Lovelace ",
      reason: "  Review week 4 assessment feedback  ",
      scheduledAt: futureIso(),
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.firstName).toBe("Ada");
      expect(result.data.lastName).toBe("Lovelace");
      expect(result.data.reason).toBe("Review week 4 assessment feedback");
    }
  });

  it("rejects blank fields and past datetimes on booking", () => {
    const result = createConsultationSchema.safeParse({
      firstName: "   ",
      lastName: "",
      reason: "",
      scheduledAt: pastIso(),
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      const flat = toFieldErrors(result.error);
      expect(flat.firstName).toBeDefined();
      expect(flat.lastName).toBeDefined();
      expect(flat.reason).toBeDefined();
      expect(flat.scheduledAt).toBeDefined();
    }
  });

  it("rejects past datetimes on reschedule", () => {
    const result = rescheduleConsultationSchema.safeParse({
      scheduledAt: pastIso(),
    });
    expect(result.success).toBe(false);
  });

  it("validates UUID route params and completion payloads", () => {
    expect(uuidParamSchema.safeParse("not-a-uuid").success).toBe(false);
    expect(
      uuidParamSchema.safeParse("11111111-1111-4111-8111-111111111111").success,
    ).toBe(true);

    expect(completionSchema.safeParse({ completed: true }).success).toBe(true);
    expect(completionSchema.safeParse({ completed: "true" }).success).toBe(false);
  });

  it("enforces pagination bounds on student and admin queries", () => {
    const student = studentListQuerySchema.safeParse({ page: "2", limit: "25" });
    expect(student.success).toBe(true);

    expect(
      studentListQuerySchema.safeParse({ page: "0", limit: "101" }).success,
    ).toBe(false);

    const validRange = studentListQuerySchema.safeParse({
      from: "2026-12-01T00:00:00.000Z",
      to: "2026-12-31T23:59:59.999Z",
    });
    expect(validRange.success).toBe(true);

    const invertedRange = studentListQuerySchema.safeParse({
      from: "2026-12-31T00:00:00.000Z",
      to: "2026-12-01T00:00:00.000Z",
    });
    expect(invertedRange.success).toBe(false);

    const admin = adminListQuerySchema.safeParse({
      search: "  Ada ",
      status: "scheduled",
      sort: "asc",
    });
    expect(admin.success).toBe(true);
    if (admin.success) {
      expect(admin.data.search).toBe("Ada");
      expect(admin.data.limit).toBe(20);
    }
  });
});
