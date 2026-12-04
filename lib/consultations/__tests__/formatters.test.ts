import { describe, expect, it } from "vitest";
import {
  formatConsultationDateTime,
  localInputToUtcIso,
} from "@/lib/consultations/formatters";

describe("consultation date and time zone formatters", () => {
  it("formats a UTC timestamp in the requested IANA time zone without throwing", () => {
    const formatted = formatConsultationDateTime(
      "2026-12-10T03:30:00.000Z",
      "Australia/Sydney",
    );
    expect(formatted).toContain("Dec");
    expect(formatted).toContain("2026");
  });

  it("returns Invalid date for malformed timestamps", () => {
    expect(formatConsultationDateTime("not-a-date")).toBe("Invalid date");
  });

  it("converts valid local datetime strings to UTC ISO", () => {
    const iso = localInputToUtcIso("2026-12-10T14:30");
    expect(iso).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:00\.000Z$/);
    expect(localInputToUtcIso("")).toBeNull();
  });
});
