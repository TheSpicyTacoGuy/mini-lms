"use client";

import { Ban, CalendarClock, Download } from "lucide-react";
import { formatDateStamp, formatShortTime } from "@/lib/consultations/calendar";
import { formatConsultationDateTime } from "@/lib/consultations/formatters";
import { cn } from "@/lib/utils";
import { type ConsultationRecord } from "@/types/consultations";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { StatusBadge } from "./status-badge";

interface ConsultationRowProps {
  consultation: ConsultationRecord;
  compact?: boolean;
  isUpdatingCompletion: boolean;
  onToggleCompletion: (consultation: ConsultationRecord, completed: boolean) => void;
  onRequestReschedule: (consultation: ConsultationRecord) => void;
  onRequestCancel: (consultation: ConsultationRecord) => void;
}

export function ConsultationRow({
  consultation,
  compact = false,
  isUpdatingCompletion,
  onToggleCompletion,
  onRequestReschedule,
  onRequestCancel,
}: ConsultationRowProps) {
  const isCompleted = consultation.status === "completed";
  const isCancelled = consultation.status === "cancelled";
  const isScheduled = consultation.status === "scheduled";
  const checkboxId = `complete-${consultation.id}`;
  const stamp = formatDateStamp(consultation.scheduledAt);

  return (
    <article
      className={cn(
        "flex flex-col gap-3.5 transition-colors hover:bg-muted/25",
        compact ? "p-4" : "p-4 sm:flex-row sm:items-start sm:justify-between sm:p-5",
      )}
    >
      <div className="flex min-w-0 flex-1 items-start gap-3.5">
        <div
          aria-hidden="true"
          className="flex w-12 shrink-0 flex-col items-center rounded-lg border bg-muted/40 py-1.5 text-center tabular-nums"
        >
          <span
            suppressHydrationWarning
            className="text-[10px] font-semibold tracking-wider text-muted-foreground"
          >
            {stamp.month}
          </span>
          <span
            suppressHydrationWarning
            className="text-lg font-semibold leading-tight text-foreground"
          >
            {stamp.day}
          </span>
          <span
            suppressHydrationWarning
            className="text-[10px] text-muted-foreground"
          >
            {stamp.weekday}
          </span>
        </div>

        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <time
              dateTime={consultation.scheduledAt}
              suppressHydrationWarning
              className="text-xs font-semibold tabular-nums text-foreground"
            >
              {compact
                ? formatShortTime(consultation.scheduledAt)
                : formatConsultationDateTime(consultation.scheduledAt)}
            </time>
            <StatusBadge status={consultation.status} />
          </div>

          <h3 className="text-sm font-semibold text-foreground">
            {consultation.firstName} {consultation.lastName}
          </h3>

          <p className="text-sm leading-relaxed text-muted-foreground break-words">
            {consultation.reason}
          </p>
        </div>
      </div>

      <div
        className={cn(
          "flex flex-wrap items-center gap-2",
          compact ? "pl-[62px]" : "pl-[62px] sm:shrink-0 sm:flex-col sm:items-end sm:pl-0",
        )}
      >
        <label
          htmlFor={checkboxId}
          className={cn(
            "inline-flex h-9 items-center gap-2 rounded-md border px-2.5 text-xs font-medium transition-colors",
            isCancelled
              ? "cursor-not-allowed border-border/60 bg-muted/40 text-muted-foreground"
              : "cursor-pointer bg-background hover:bg-accent",
          )}
        >
          <Checkbox
            id={checkboxId}
            checked={isCompleted}
            disabled={isCancelled || isUpdatingCompletion}
            onCheckedChange={(checked) => {
              onToggleCompletion(consultation, checked === true);
            }}
          />
          <span>
            {isUpdatingCompletion
              ? "Saving..."
              : isCompleted
                ? "Completed"
                : "Mark complete"}
          </span>
        </label>

        {isScheduled ? (
          <div className="flex flex-wrap items-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onRequestReschedule(consultation)}
              className="h-9 gap-1.5 px-2.5 text-xs"
            >
              <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reschedule</span>
            </Button>

            <Button
              asChild
              variant="ghost"
              size="sm"
              className="h-9 gap-1.5 px-2.5 text-xs text-muted-foreground hover:text-foreground"
            >
              <a
                href={`/api/consultations/ics?id=${encodeURIComponent(consultation.id)}`}
                download="consultation.ics"
                aria-label={`Download calendar file for ${consultation.firstName} ${consultation.lastName}`}
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>.ics</span>
              </a>
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => onRequestCancel(consultation)}
              className="h-9 gap-1.5 px-2.5 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
            >
              <Ban className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Cancel</span>
            </Button>
          </div>
        ) : null}
      </div>
    </article>
  );
}
