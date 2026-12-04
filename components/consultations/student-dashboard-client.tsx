"use client";

import { useRef, useState } from "react";
import {
  ArrowUpDown,
  CalendarDays,
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
  Download,
  List,
} from "lucide-react";
import {
  ApiClientError,
  fetchStudentConsultations,
  toggleCompletionApi,
} from "@/lib/consultations/api-client";
import {
  defaultLocalDateTimeForDateKey,
  getMonthGridRangeUtc,
  toLocalDateKey,
} from "@/lib/consultations/calendar";
import {
  type ListStatusFilter,
  type SortOrder,
} from "@/lib/consultations/schemas";
import { cn } from "@/lib/utils";
import {
  type ConsultationCounts,
  type ConsultationRecord,
  type PaginatedConsultationsResponse,
} from "@/types/consultations";
import { Button } from "@/components/ui/button";
import { AgendaPanel } from "./agenda-panel";
import { BookConsultationDialog } from "./book-consultation-dialog";
import { CancelDialog } from "./cancel-dialog";
import { ConsultationCalendar } from "./consultation-calendar";
import { ConsultationRow } from "./consultation-row";
import { RescheduleDialog } from "./reschedule-dialog";

type ViewMode = "calendar" | "list";

const STATUS_TABS: { value: ListStatusFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "scheduled", label: "Scheduled" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
];

const DEFAULT_COUNTS: ConsultationCounts = {
  total: 0,
  scheduled: 0,
  completed: 0,
  cancelled: 0,
};

function countForTab(counts: ConsultationCounts, tab: ListStatusFilter): number {
  if (tab === "all") return counts.total;
  return counts[tab];
}

export function StudentDashboardClient({
  initialData,
}: {
  initialData: PaginatedConsultationsResponse;
}) {
  const now = new Date();
  const [data, setData] = useState<PaginatedConsultationsResponse>(initialData);
  const [viewMode, setViewMode] = useState<ViewMode>("calendar");
  const [statusFilter, setStatusFilter] = useState<ListStatusFilter>("all");
  const [sortOrder, setSortOrder] = useState<SortOrder>("desc");
  const [page, setPage] = useState(initialData.pagination.page);

  const [calendarYear, setCalendarYear] = useState(now.getFullYear());
  const [calendarMonthIndex, setCalendarMonthIndex] = useState(now.getMonth());
  const [selectedDateKey, setSelectedDateKey] = useState<string | null>(null);

  const [isLoading, setIsLoading] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const [isBookOpen, setIsBookOpen] = useState(false);
  const [bookDefaultDateTime, setBookDefaultDateTime] = useState<
    string | undefined
  >(undefined);
  const [rescheduleTarget, setRescheduleTarget] =
    useState<ConsultationRecord | null>(null);
  const [cancelTarget, setCancelTarget] = useState<ConsultationRecord | null>(
    null,
  );
  // Monotonic counter ignores out-of-order responses when the user switches
  // months, views, or filters rapidly.
  const requestSeqRef = useRef(0);

  // Counts are global status totals from the API, not scoped to the visible month.
  const counts = data.counts ?? DEFAULT_COUNTS;
  const todayKey = toLocalDateKey(now);

  // Callers pass the target view/month explicitly because React state updates are
  // asynchronous; reading state straight after setState would use stale values.
  const loadConsultations = async (next: {
    status: ListStatusFilter;
    sort: SortOrder;
    page: number;
    view?: ViewMode;
    year?: number;
    monthIndex?: number;
  }) => {
    const seq = ++requestSeqRef.current;
    const targetView = next.view ?? viewMode;
    const targetYear = next.year ?? calendarYear;
    const targetMonth = next.monthIndex ?? calendarMonthIndex;
    const range =
      targetView === "calendar"
        ? getMonthGridRangeUtc(targetYear, targetMonth)
        : undefined;

    setIsLoading(true);
    setErrorMessage(null);
    try {
      let fresh = await fetchStudentConsultations({
        status: next.status,
        sort: next.sort,
        page: next.page,
        // The calendar needs every session in the visible grid; the list view pages instead.
        limit: targetView === "calendar" ? 100 : 10,
        from: range?.from,
        to: range?.to,
      });
      if (seq !== requestSeqRef.current) return;

      // If cancelling or completing the last item on page > 1 empties the page,
      // step back to the last non-empty page automatically.
      if (
        targetView === "list" &&
        fresh.items.length === 0 &&
        next.page > 1 &&
        fresh.pagination.total > 0
      ) {
        fresh = await fetchStudentConsultations({
          status: next.status,
          sort: next.sort,
          page: fresh.pagination.totalPages,
          limit: 10,
        });
        if (seq !== requestSeqRef.current) return;
      }

      setData(fresh);
      setStatusFilter(next.status);
      setSortOrder(next.sort);
      setPage(fresh.pagination.page);
    } catch (error) {
      if (seq !== requestSeqRef.current) return;
      setErrorMessage(
        error instanceof ApiClientError
          ? error.message
          : "Unable to refresh consultations.",
      );
    } finally {
      if (seq === requestSeqRef.current) {
        setIsLoading(false);
      }
    }
  };

  const handleViewChange = async (nextView: ViewMode) => {
    if (nextView === viewMode) return;
    setViewMode(nextView);
    if (nextView === "list") {
      setSelectedDateKey(null);
    }
    await loadConsultations({
      status: statusFilter,
      sort: sortOrder,
      page: 1,
      view: nextView,
    });
  };

  const handleMonthChange = async (nextYear: number, nextMonth: number) => {
    setCalendarYear(nextYear);
    setCalendarMonthIndex(nextMonth);
    setSelectedDateKey(null);
    await loadConsultations({
      status: statusFilter,
      sort: sortOrder,
      page: 1,
      view: "calendar",
      year: nextYear,
      monthIndex: nextMonth,
    });
  };

  const handleJumpToday = async () => {
    const current = new Date();
    const nextYear = current.getFullYear();
    const nextMonth = current.getMonth();
    const changedMonth =
      nextYear !== calendarYear || nextMonth !== calendarMonthIndex;
    setCalendarYear(nextYear);
    setCalendarMonthIndex(nextMonth);
    setSelectedDateKey(toLocalDateKey(current));
    if (changedMonth) {
      await loadConsultations({
        status: statusFilter,
        sort: sortOrder,
        page: 1,
        view: "calendar",
        year: nextYear,
        monthIndex: nextMonth,
      });
    }
  };

  const openBookDialog = (prefillDateKey?: string) => {
    setBookDefaultDateTime(
      prefillDateKey ? defaultLocalDateTimeForDateKey(prefillDateKey) : undefined,
    );
    setIsBookOpen(true);
  };

  const handleToggleCompletion = async (
    consultation: ConsultationRecord,
    completed: boolean,
  ) => {
    setUpdatingId(consultation.id);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      await toggleCompletionApi(consultation.id, completed);
      setStatusMessage(
        completed
          ? "Consultation marked as complete."
          : "Consultation marked as scheduled.",
      );
      await loadConsultations({ status: statusFilter, sort: sortOrder, page });
    } catch (error) {
      setErrorMessage(
        error instanceof ApiClientError
          ? error.message
          : "Unable to update consultation status.",
      );
    } finally {
      setUpdatingId(null);
    }
  };

  // Group by the viewer's local date key so a session appears on the calendar day
  // they actually see, regardless of how it is stored in UTC.
  const agendaItems =
    viewMode === "calendar" && selectedDateKey
      ? data.items.filter(
          (item) => toLocalDateKey(item.scheduledAt) === selectedDateKey,
        )
      : data.items;

  // Date keys are zero-padded YYYY-MM-DD, so string comparison is chronological.
  const canBookSelectedDate =
    selectedDateKey !== null && selectedDateKey >= todayKey;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Consultations
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Schedule and manage your one-on-one study sessions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {counts.scheduled > 0 ? (
            <Button
              asChild
              variant="outline"
              size="sm"
              className="h-10 gap-1.5 bg-card px-3 text-xs font-medium"
            >
              <a href="/api/consultations/ics" download="consultations.ics">
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Export .ics</span>
              </a>
            </Button>
          ) : null}

          <Button
            type="button"
            onClick={() => openBookDialog()}
            className="h-10 flex-1 gap-2 sm:flex-initial"
          >
            <CalendarPlus className="h-4 w-4" aria-hidden="true" />
            <span>Book consultation</span>
          </Button>
        </div>
      </div>

      <div className="flex flex-col gap-3 border-b pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div
          role="group"
          aria-label="Filter consultations by status"
          className="flex flex-wrap items-center gap-1"
        >
          {STATUS_TABS.map((tab) => {
            const active = statusFilter === tab.value;
            const tabCount = countForTab(counts, tab.value);
            return (
              <button
                key={tab.value}
                type="button"
                disabled={isLoading}
                onClick={() =>
                  loadConsultations({
                    status: tab.value,
                    sort: sortOrder,
                    page: 1,
                  })
                }
                className={cn(
                  "inline-flex h-9 items-center gap-1.5 rounded-md px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60",
                  active
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-accent hover:text-foreground",
                )}
              >
                <span>{tab.label}</span>
                <span
                  className={cn(
                    "rounded-full px-1.5 py-0.5 text-[11px] tabular-nums leading-none",
                    active
                      ? "bg-primary-foreground/15 text-primary-foreground"
                      : "bg-muted text-muted-foreground",
                  )}
                >
                  {tabCount}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-between gap-2 sm:justify-end">
          {viewMode === "list" ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isLoading}
              onClick={() =>
                loadConsultations({
                  status: statusFilter,
                  sort: sortOrder === "desc" ? "asc" : "desc",
                  page: 1,
                })
              }
              className="h-9 gap-1.5 text-xs"
            >
              <ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {sortOrder === "desc" ? "Newest first" : "Earliest first"}
              </span>
            </Button>
          ) : null}

          <div
            role="group"
            aria-label="Switch layout view"
            className="inline-flex items-center rounded-lg border bg-muted/60 p-0.5"
          >
            <button
              type="button"
              aria-pressed={viewMode === "calendar"}
              onClick={() => handleViewChange("calendar")}
              className={cn(
                "inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                viewMode === "calendar"
                  ? "bg-card text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Calendar</span>
            </button>
            <button
              type="button"
              aria-pressed={viewMode === "list"}
              onClick={() => handleViewChange("list")}
              className={cn(
                "inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                viewMode === "list"
                  ? "bg-card text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <List className="h-3.5 w-3.5" aria-hidden="true" />
              <span>List</span>
            </button>
          </div>
        </div>
      </div>

      {statusMessage ? (
        <p
          role="status"
          aria-live="polite"
          className="rounded-lg border border-emerald-200 bg-emerald-50/80 px-4 py-2.5 text-sm text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-200"
        >
          {statusMessage}
        </p>
      ) : null}

      {errorMessage ? (
        <p
          role="alert"
          className="rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-2.5 text-sm text-destructive"
        >
          {errorMessage}
        </p>
      ) : null}

      {viewMode === "calendar" ? (
        <div
          className={cn(
            "grid items-start gap-5 transition-opacity lg:grid-cols-[minmax(0,1.25fr)_minmax(340px,0.95fr)]",
            isLoading && "opacity-70",
          )}
        >
          <ConsultationCalendar
            year={calendarYear}
            monthIndex={calendarMonthIndex}
            selectedDateKey={selectedDateKey}
            consultations={data.items}
            onChangeMonth={handleMonthChange}
            onJumpToday={handleJumpToday}
            onSelectDate={setSelectedDateKey}
          />

          <AgendaPanel
            items={agendaItems}
            statusFilter={statusFilter}
            selectedDateKey={selectedDateKey}
            canBookSelectedDate={canBookSelectedDate}
            isLoading={isLoading}
            updatingId={updatingId}
            onBookDay={openBookDialog}
            onClearDate={() => setSelectedDateKey(null)}
            onToggleCompletion={handleToggleCompletion}
            onRequestReschedule={setRescheduleTarget}
            onRequestCancel={setCancelTarget}
          />
        </div>
      ) : data.items.length === 0 ? (
        <div className="rounded-xl border border-dashed bg-card px-6 py-12 text-center">
          <h2 className="text-base font-semibold text-foreground">
            {statusFilter === "all"
              ? "No consultations booked yet"
              : `No ${statusFilter} consultations`}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {statusFilter === "all"
              ? "Book your first consultation to schedule time with an instructor."
              : "Try switching status filters or booking a new consultation."}
          </p>
          {statusFilter === "all" ? (
            <Button
              type="button"
              onClick={() => openBookDialog()}
              className="mt-4 h-10 gap-2"
            >
              <CalendarPlus className="h-4 w-4" aria-hidden="true" />
              <span>Book consultation</span>
            </Button>
          ) : null}
        </div>
      ) : (
        <>
          <div
            className={cn(
              "divide-y overflow-hidden rounded-xl border bg-card transition-opacity",
              isLoading && "opacity-70",
            )}
            aria-busy={isLoading}
          >
            {data.items.map((consultation) => (
              <ConsultationRow
                key={consultation.id}
                consultation={consultation}
                isUpdatingCompletion={updatingId === consultation.id}
                onToggleCompletion={handleToggleCompletion}
                onRequestReschedule={setRescheduleTarget}
                onRequestCancel={setCancelTarget}
              />
            ))}
          </div>

          {data.pagination.totalPages > 1 ? (
            <div className="flex items-center justify-between pt-2">
              <p className="text-xs text-muted-foreground tabular-nums">
                Page {data.pagination.page} of {data.pagination.totalPages} (
                {data.pagination.total} total)
              </p>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isLoading || page <= 1}
                  onClick={() =>
                    loadConsultations({
                      status: statusFilter,
                      sort: sortOrder,
                      page: page - 1,
                    })
                  }
                  className="h-9"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  <span>Previous</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isLoading || page >= data.pagination.totalPages}
                  onClick={() =>
                    loadConsultations({
                      status: statusFilter,
                      sort: sortOrder,
                      page: page + 1,
                    })
                  }
                  className="h-9"
                >
                  <span>Next</span>
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
            </div>
          ) : null}
        </>
      )}

      <BookConsultationDialog
        open={isBookOpen}
        defaultScheduledLocal={bookDefaultDateTime}
        onClose={() => {
          setIsBookOpen(false);
          setBookDefaultDateTime(undefined);
        }}
        onBooked={async (created) => {
          setIsBookOpen(false);
          setBookDefaultDateTime(undefined);
          setStatusMessage("Consultation booked.");
          // A new booking starts as "scheduled"; leave Completed/Cancelled filters
          // so the student immediately sees the session they just created.
          const nextStatus: ListStatusFilter =
            statusFilter === "completed" || statusFilter === "cancelled"
              ? "all"
              : statusFilter;
          const bookedDate = new Date(created.scheduledAt);
          const nextYear = !Number.isNaN(bookedDate.getTime())
            ? bookedDate.getFullYear()
            : calendarYear;
          const nextMonth = !Number.isNaN(bookedDate.getTime())
            ? bookedDate.getMonth()
            : calendarMonthIndex;
          if (!Number.isNaN(bookedDate.getTime())) {
            setCalendarYear(nextYear);
            setCalendarMonthIndex(nextMonth);
            setSelectedDateKey(toLocalDateKey(bookedDate));
          }
          await loadConsultations({
            status: nextStatus,
            sort: sortOrder,
            page: 1,
            year: nextYear,
            monthIndex: nextMonth,
          });
        }}
      />

      <RescheduleDialog
        consultation={rescheduleTarget}
        onClose={() => setRescheduleTarget(null)}
        onRescheduled={async (updated) => {
          setRescheduleTarget(null);
          setStatusMessage("Consultation rescheduled.");
          const nextDate = new Date(updated.scheduledAt);
          const hasValidNextDate = !Number.isNaN(nextDate.getTime());
          const nextYear = hasValidNextDate
            ? nextDate.getFullYear()
            : calendarYear;
          const nextMonth = hasValidNextDate
            ? nextDate.getMonth()
            : calendarMonthIndex;
          if (hasValidNextDate) {
            setCalendarYear(nextYear);
            setCalendarMonthIndex(nextMonth);
            if (selectedDateKey) {
              setSelectedDateKey(toLocalDateKey(nextDate));
            }
          }
          await loadConsultations({
            status: statusFilter,
            sort: sortOrder,
            page,
            year: nextYear,
            monthIndex: nextMonth,
          });
        }}
      />

      <CancelDialog
        consultation={cancelTarget}
        onClose={() => setCancelTarget(null)}
        onCancelled={async () => {
          setCancelTarget(null);
          setStatusMessage("Consultation cancelled.");
          await loadConsultations({ status: statusFilter, sort: sortOrder, page });
        }}
      />
    </div>
  );
}
