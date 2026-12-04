"use client";

import { CalendarPlus, ChevronRight, X } from "lucide-react";
import { formatSelectedDayHeading } from "@/lib/consultations/calendar";
import { type ListStatusFilter } from "@/lib/consultations/schemas";
import {
  type ConsultationRecord,
  type ConsultationStatus,
} from "@/types/consultations";
import { Button } from "@/components/ui/button";
import { ConsultationRow } from "./consultation-row";

interface AgendaPanelProps {
  items: ConsultationRecord[];
  statusFilter: ListStatusFilter;
  selectedDateKey: string | null;
  canBookSelectedDate: boolean;
  isLoading: boolean;
  updatingId: string | null;
  onBookDay: (dateKey?: string) => void;
  onClearDate: () => void;
  onToggleCompletion: (consultation: ConsultationRecord, completed: boolean) => void;
  onRequestReschedule: (consultation: ConsultationRecord) => void;
  onRequestCancel: (consultation: ConsultationRecord) => void;
}

const GROUP_ORDER: {
  status: ConsultationStatus;
  label: string;
  dotClass: string;
}[] = [
  {
    status: "scheduled",
    label: "Scheduled",
    dotClass: "bg-blue-600 dark:bg-blue-400",
  },
  {
    status: "completed",
    label: "Completed",
    dotClass: "bg-emerald-600 dark:bg-emerald-400",
  },
  {
    status: "cancelled",
    label: "Cancelled",
    dotClass: "bg-zinc-400 dark:bg-zinc-500",
  },
];

export function AgendaPanel({
  items,
  statusFilter,
  selectedDateKey,
  canBookSelectedDate,
  isLoading,
  updatingId,
  onBookDay,
  onClearDate,
  onToggleCompletion,
  onRequestReschedule,
  onRequestCancel,
}: AgendaPanelProps) {
  const showGrouped = statusFilter === "all";
  const groups = showGrouped
    ? GROUP_ORDER.map((group) => ({
        ...group,
        items: items.filter((item) => item.status === group.status),
      })).filter((group) => group.items.length > 0)
    : [];

  return (
    <section
      aria-label="Agenda"
      className="overflow-hidden rounded-xl border bg-card"
    >
      <div className="flex items-center justify-between gap-2 border-b px-4 py-3">
        <div className="min-w-0">
          <h2 className="truncate text-sm font-semibold text-foreground">
            {selectedDateKey
              ? formatSelectedDayHeading(selectedDateKey)
              : statusFilter === "all"
                ? "Month agenda"
                : `${statusFilter[0].toUpperCase()}${statusFilter.slice(1)} consultations`}
          </h2>
          <p className="text-xs tabular-nums text-muted-foreground">
            {items.length} {items.length === 1 ? "session" : "sessions"}
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          {canBookSelectedDate && selectedDateKey ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onBookDay(selectedDateKey)}
              className="h-8 gap-1 px-2.5 text-xs"
            >
              <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Book day</span>
            </Button>
          ) : null}

          {selectedDateKey ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onClearDate}
              aria-label="Clear selected date"
              className="h-8 gap-1 px-2 text-xs text-muted-foreground"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              <span>All</span>
            </Button>
          ) : null}
        </div>
      </div>

      {items.length === 0 ? (
        <div className="px-5 py-10 text-center">
          <p className="text-sm font-medium text-foreground">
            {selectedDateKey
              ? "No sessions on this date"
              : "No consultations in this month"}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {selectedDateKey && canBookSelectedDate
              ? "Book a new consultation directly onto this date."
              : "Select another date, switch months, or book a new session."}
          </p>
          {canBookSelectedDate && selectedDateKey ? (
            <Button
              type="button"
              size="sm"
              onClick={() => onBookDay(selectedDateKey)}
              className="mt-4 h-9 gap-1.5"
            >
              <CalendarPlus className="h-4 w-4" aria-hidden="true" />
              <span>Book for this date</span>
            </Button>
          ) : !selectedDateKey && statusFilter === "all" ? (
            <Button
              type="button"
              size="sm"
              onClick={() => onBookDay()}
              className="mt-4 h-9 gap-1.5"
            >
              <CalendarPlus className="h-4 w-4" aria-hidden="true" />
              <span>Book consultation</span>
            </Button>
          ) : null}
        </div>
      ) : (
        <div
          aria-busy={isLoading}
          className="divide-y overscroll-contain lg:max-h-[540px] lg:overflow-y-auto"
        >
          {showGrouped ? (
            groups.map((group) => {
              const defaultOpen =
                group.status === "scheduled" ||
                (group.status === "completed" && items.length <= 4);

              return (
                <details
                  key={`${selectedDateKey ?? "month"}-${group.status}`}
                  open={defaultOpen}
                  className="agenda-group group"
                >
                  <summary className="flex cursor-pointer list-none items-center gap-2 bg-muted/35 px-4 py-2.5 text-xs font-medium text-foreground transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
                    <ChevronRight
                      className="h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform duration-150 group-open:rotate-90"
                      aria-hidden="true"
                    />
                    <span
                      aria-hidden="true"
                      className={`h-1.5 w-1.5 shrink-0 rounded-full ${group.dotClass}`}
                    />
                    <span>{group.label}</span>
                    <span className="rounded-full bg-muted px-1.5 py-0.5 text-[11px] tabular-nums leading-none text-muted-foreground">
                      {group.items.length}
                    </span>
                  </summary>

                  <div className="divide-y border-t">
                    {group.items.map((consultation) => (
                      <ConsultationRow
                        key={consultation.id}
                        consultation={consultation}
                        compact
                        isUpdatingCompletion={updatingId === consultation.id}
                        onToggleCompletion={onToggleCompletion}
                        onRequestReschedule={onRequestReschedule}
                        onRequestCancel={onRequestCancel}
                      />
                    ))}
                  </div>
                </details>
              );
            })
          ) : (
            items.map((consultation) => (
              <ConsultationRow
                key={consultation.id}
                consultation={consultation}
                compact
                isUpdatingCompletion={updatingId === consultation.id}
                onToggleCompletion={onToggleCompletion}
                onRequestReschedule={onRequestReschedule}
                onRequestCancel={onRequestCancel}
              />
            ))
          )}
        </div>
      )}
    </section>
  );
}
