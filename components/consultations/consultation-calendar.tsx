"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  WEEKDAY_LABELS,
  buildMonthGrid,
  formatMonthHeading,
  formatShortTime,
  groupConsultationsByDate,
} from "@/lib/consultations/calendar";
import { cn } from "@/lib/utils";
import {
  type ConsultationRecord,
  type ConsultationStatus,
} from "@/types/consultations";
import { Button } from "@/components/ui/button";

interface ConsultationCalendarProps {
  year: number;
  monthIndex: number;
  selectedDateKey: string | null;
  consultations: ConsultationRecord[];
  onChangeMonth: (nextYear: number, nextMonthIndex: number) => void;
  onJumpToday: () => void;
  onSelectDate: (dateKey: string | null) => void;
}

const CHIP_STYLES: Record<ConsultationStatus, string> = {
  scheduled:
    "bg-blue-50 text-blue-900 border-blue-200/80 dark:bg-blue-950/60 dark:text-blue-200 dark:border-blue-900/60",
  completed:
    "bg-emerald-50 text-emerald-900 border-emerald-200/80 dark:bg-emerald-950/60 dark:text-emerald-200 dark:border-emerald-900/60",
  cancelled:
    "bg-muted/80 text-muted-foreground border-border line-through",
};

const DOT_STYLES: Record<ConsultationStatus, string> = {
  scheduled: "bg-blue-600 dark:bg-blue-400",
  completed: "bg-emerald-600 dark:bg-emerald-400",
  cancelled: "bg-zinc-400 dark:bg-zinc-500",
};

export function ConsultationCalendar({
  year,
  monthIndex,
  selectedDateKey,
  consultations,
  onChangeMonth,
  onJumpToday,
  onSelectDate,
}: ConsultationCalendarProps) {
  const cells = buildMonthGrid(year, monthIndex);
  const grouped = groupConsultationsByDate(consultations);

  const handlePrevMonth = () => {
    if (monthIndex === 0) {
      onChangeMonth(year - 1, 11);
    } else {
      onChangeMonth(year, monthIndex - 1);
    }
  };

  const handleNextMonth = () => {
    if (monthIndex === 11) {
      onChangeMonth(year + 1, 0);
    } else {
      onChangeMonth(year, monthIndex + 1);
    }
  };

  return (
    <section
      aria-label="Consultation calendar"
      className="overflow-hidden rounded-xl border bg-card"
    >
      <div className="flex items-center justify-between gap-2 border-b px-4 py-3 sm:px-5">
        <h2 className="text-base font-semibold tracking-tight text-foreground">
          {formatMonthHeading(year, monthIndex)}
        </h2>

        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onJumpToday}
            className="h-8 px-2.5 text-xs font-medium"
          >
            Today
          </Button>
          <div className="inline-flex items-center rounded-md border bg-background">
            <button
              type="button"
              onClick={handlePrevMonth}
              aria-label="Previous month"
              className="inline-flex h-8 w-8 items-center justify-center rounded-l-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={handleNextMonth}
              aria-label="Next month"
              className="inline-flex h-8 w-8 items-center justify-center rounded-r-md border-l text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      <div
        role="row"
        className="grid grid-cols-7 border-b bg-muted/40 text-center text-[11px] font-medium uppercase tracking-wider text-muted-foreground"
      >
        {WEEKDAY_LABELS.map((label) => (
          <div key={label} role="columnheader" className="py-2">
            {label}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 divide-x divide-y border-t-0 [&>*:nth-child(7n+1)]:border-l-0 [&>*:nth-child(-n+7)]:border-t-0">
        {cells.map((cell) => {
          const dayItems = grouped.get(cell.dateKey) ?? [];
          const isSelected = selectedDateKey === cell.dateKey;

          return (
            <button
              key={cell.dateKey}
              type="button"
              aria-pressed={isSelected}
              aria-label={`${cell.dateKey}${dayItems.length > 0 ? `, ${dayItems.length} consultation${dayItems.length > 1 ? "s" : ""}` : ""}`}
              onClick={() => {
                if (!cell.isCurrentMonth) {
                  onChangeMonth(cell.year, cell.monthIndex);
                }
                onSelectDate(isSelected ? null : cell.dateKey);
              }}
              className={cn(
                "group flex min-h-[68px] flex-col items-start justify-between p-1.5 text-left transition-colors focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:min-h-[96px] sm:p-2",
                !cell.isCurrentMonth && "bg-muted/25 text-muted-foreground/60",
                cell.isCurrentMonth && "bg-card hover:bg-muted/40",
                isSelected &&
                  "bg-accent/70 ring-1 ring-inset ring-foreground/30 hover:bg-accent/80",
              )}
            >
              <span
                className={cn(
                  "inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-medium tabular-nums",
                  cell.isToday &&
                    "bg-[hsl(var(--today))] font-semibold text-white",
                  !cell.isToday && cell.isCurrentMonth && "text-foreground",
                  !cell.isToday &&
                    !cell.isCurrentMonth &&
                    "text-muted-foreground/70",
                )}
              >
                {cell.dayNumber}
              </span>

              {dayItems.length > 0 ? (
                <div className="mt-1 w-full space-y-1">
                  <div className="flex flex-wrap gap-1 sm:hidden">
                    {dayItems.slice(0, 3).map((item) => (
                      <span
                        key={item.id}
                        className={cn(
                          "h-1.5 w-1.5 rounded-full",
                          DOT_STYLES[item.status],
                        )}
                      />
                    ))}
                  </div>

                  <div className="hidden space-y-1 sm:block">
                    {dayItems.slice(0, 2).map((item) => (
                      <div
                        key={item.id}
                        suppressHydrationWarning
                        className={cn(
                          "truncate rounded border px-1.5 py-0.5 text-[11px] font-medium leading-tight tabular-nums",
                          CHIP_STYLES[item.status],
                        )}
                      >
                        {formatShortTime(item.scheduledAt)}
                      </div>
                    ))}
                    {dayItems.length > 2 ? (
                      <p className="px-1 text-[10px] font-medium text-muted-foreground">
                        +{dayItems.length - 2} more
                      </p>
                    ) : null}
                  </div>
                </div>
              ) : null}
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t bg-muted/25 px-4 py-2.5 text-xs text-muted-foreground sm:px-5">
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-blue-600 dark:bg-blue-400" />
            Scheduled
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-600 dark:bg-emerald-400" />
            Completed
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-zinc-400 dark:bg-zinc-500" />
            Cancelled
          </span>
        </div>
        <span className="hidden sm:inline">
          Select any date to filter or book
        </span>
      </div>
    </section>
  );
}
