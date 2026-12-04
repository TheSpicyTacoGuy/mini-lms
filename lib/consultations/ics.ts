import { type ConsultationRecord } from "@/types/consultations";

const DEFAULT_DURATION_MS = 30 * 60_000;

/**
 * Escapes RFC 5545 TEXT values and neutralises raw CR/LF bytes so user input
 * cannot inject additional iCalendar properties or events.
 */
export function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/\r\n|\r|\n/g, "\\n")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,");
}

function formatUtcIcsTimestamp(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    `${date.getUTCFullYear()}` +
    `${pad(date.getUTCMonth() + 1)}` +
    `${pad(date.getUTCDate())}T` +
    `${pad(date.getUTCHours())}` +
    `${pad(date.getUTCMinutes())}` +
    `${pad(date.getUTCSeconds())}Z`
  );
}

/**
 * Builds an RFC 5545 iCalendar (.ics) document from consultation records.
 */
export function buildConsultationsIcs(
  consultations: ConsultationRecord[],
  generatedAt: Date = new Date(),
): string {
  const dtStamp = formatUtcIcsTimestamp(generatedAt);
  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Mini-LMS//Student Consultations//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "X-WR-CALNAME:Mini-LMS Consultations",
  ];

  for (const item of consultations) {
    const start = new Date(item.scheduledAt);
    if (Number.isNaN(start.getTime())) continue;
    const end = new Date(start.getTime() + DEFAULT_DURATION_MS);

    const summary = escapeIcsText(
      `Consultation: ${item.firstName} ${item.lastName}`,
    );
    const description = escapeIcsText(item.reason);
    const icsStatus =
      item.status === "cancelled" ? "CANCELLED" : "CONFIRMED";

    lines.push(
      "BEGIN:VEVENT",
      `UID:${item.id}@minilms.local`,
      `DTSTAMP:${dtStamp}`,
      `DTSTART:${formatUtcIcsTimestamp(start)}`,
      `DTEND:${formatUtcIcsTimestamp(end)}`,
      `SUMMARY:${summary}`,
      `DESCRIPTION:${description}`,
      `STATUS:${icsStatus}`,
      "END:VEVENT",
    );
  }

  lines.push("END:VCALENDAR");
  return `${lines.join("\r\n")}\r\n`;
}
