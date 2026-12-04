export function getBrowserTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

export function formatConsultationDateTime(
  isoUtc: string,
  timeZone?: string,
): string {
  const date = new Date(isoUtc);
  if (Number.isNaN(date.getTime())) {
    return "Invalid date";
  }

  return new Intl.DateTimeFormat("en-AU", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
    timeZone,
  }).format(date);
}

/**
 * Converts an HTML `<input type="datetime-local">` value (`YYYY-MM-DDTHH:mm`)
 * interpreted in the browser's local time zone into a UTC ISO-8601 string.
 */
export function localInputToUtcIso(localValue: string): string | null {
  if (!localValue) return null;
  const parsed = new Date(localValue);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString();
}

/**
 * Converts a UTC ISO-8601 timestamp into the `YYYY-MM-DDTHH:mm` format
 * expected by `<input type="datetime-local">` in the browser's local time zone.
 */
export function utcIsoToLocalInput(isoUtc: string): string {
  const date = new Date(isoUtc);
  if (Number.isNaN(date.getTime())) return "";

  const pad = (n: number) => String(n).padStart(2, "0");
  const year = date.getFullYear();
  const month = pad(date.getMonth() + 1);
  const day = pad(date.getDate());
  const hours = pad(date.getHours());
  const minutes = pad(date.getMinutes());

  return `${year}-${month}-${day}T${hours}:${minutes}`;
}

export function getMinLocalDateTimeInput(offsetMinutes = 1): string {
  const date = new Date(Date.now() + offsetMinutes * 60_000);
  return utcIsoToLocalInput(date.toISOString());
}
