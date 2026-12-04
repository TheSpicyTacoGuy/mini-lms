import { describe, expect, it } from "vitest";
import { buildConsultationsIcs, escapeIcsText } from "@/lib/consultations/ics";
import { type ConsultationRecord } from "@/types/consultations";

const sample: ConsultationRecord = {
  id: "11111111-1111-4111-8111-111111111111",
  studentId: "22222222-2222-4222-8222-222222222222",
  firstName: "Maya",
  lastName: "Lin",
  reason: "Review Week 4; notes, part 1\r\nBEGIN:VALARM\nACTION:DISPLAY",
  scheduledAt: "2026-12-06T03:00:00.000Z",
  status: "scheduled",
  completedAt: null,
  cancelledAt: null,
  createdAt: "2026-12-04T00:00:00.000Z",
  updatedAt: "2026-12-04T00:00:00.000Z",
};

describe("RFC 5545 ICS calendar generator", () => {
  it("escapes delimiters and neutralises CRLF injection attempts", () => {
    const escaped = escapeIcsText("Line 1; A, B\\C\r\nBEGIN:VEVENT");
    expect(escaped).toBe("Line 1\\; A\\, B\\\\C\\nBEGIN:VEVENT");
    expect(escaped).not.toContain("\r");
    expect(escaped).not.toContain("\n");
  });

  it("produces a valid VCALENDAR with UTC timestamps and 30-minute default duration", () => {
    const ics = buildConsultationsIcs([sample], new Date("2026-12-04T00:00:00.000Z"));
    expect(ics).toContain("BEGIN:VCALENDAR\r\n");
    expect(ics).toContain("DTSTART:20261206T030000Z\r\n");
    expect(ics).toContain("DTEND:20261206T033000Z\r\n");
    expect(ics).toContain("SUMMARY:Consultation: Maya Lin\r\n");
    expect(ics).toContain("STATUS:CONFIRMED\r\n");
    // Injected line must stay escaped inside DESCRIPTION, never as its own VEVENT/VALARM line
    expect(ics).not.toContain("\r\nBEGIN:VALARM\r\n");
    expect(ics).toContain("END:VCALENDAR\r\n");
  });
});
