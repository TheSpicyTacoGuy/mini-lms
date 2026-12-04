"use client";

import { useRef, useState } from "react";
import { ArrowUpDown, ChevronLeft, ChevronRight, Search, X } from "lucide-react";
import {
  ApiClientError,
  fetchAdminConsultations,
} from "@/lib/consultations/api-client";
import { formatConsultationDateTime } from "@/lib/consultations/formatters";
import {
  type ListStatusFilter,
  type SortOrder,
} from "@/lib/consultations/schemas";
import { cn } from "@/lib/utils";
import { type PaginatedConsultationsResponse } from "@/types/consultations";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { StatusBadge } from "./status-badge";

const STATUS_TABS: { value: ListStatusFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "scheduled", label: "Scheduled" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
];

export function AdminConsultationsClient({
  initialData,
}: {
  initialData: PaginatedConsultationsResponse;
}) {
  const [data, setData] = useState<PaginatedConsultationsResponse>(initialData);
  const [searchInput, setSearchInput] = useState("");
  const [activeSearch, setActiveSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<ListStatusFilter>("all");
  const [sortOrder, setSortOrder] = useState<SortOrder>("desc");
  const [page, setPage] = useState(initialData.pagination.page);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const requestSeqRef = useRef(0);

  const loadAdminList = async (next: {
    search: string;
    status: ListStatusFilter;
    sort: SortOrder;
    page: number;
  }) => {
    const seq = ++requestSeqRef.current;
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const fresh = await fetchAdminConsultations(next);
      if (seq !== requestSeqRef.current) return;
      setData(fresh);
      setActiveSearch(next.search);
      setStatusFilter(next.status);
      setSortOrder(next.sort);
      setPage(fresh.pagination.page);
    } catch (error) {
      if (seq !== requestSeqRef.current) return;
      setErrorMessage(
        error instanceof ApiClientError
          ? error.message
          : "Unable to load system consultations.",
      );
    } finally {
      if (seq === requestSeqRef.current) {
        setIsLoading(false);
      }
    }
  };

  const handleSearchSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    loadAdminList({
      search: searchInput.trim(),
      status: statusFilter,
      sort: sortOrder,
      page: 1,
    });
  };

  const handleClearSearch = () => {
    setSearchInput("");
    if (activeSearch) {
      loadAdminList({
        search: "",
        status: statusFilter,
        sort: sortOrder,
        page: 1,
      });
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            All consultations
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Read-only overview of consultations across all student accounts.
          </p>
        </div>
        <p className="text-xs font-medium tabular-nums text-muted-foreground">
          {data.pagination.total}{" "}
          {data.pagination.total === 1 ? "record" : "records"}
        </p>
      </div>

      <div className="flex flex-col gap-3 border-b pb-4 lg:flex-row lg:items-center lg:justify-between">
        <div
          role="group"
          aria-label="Filter consultations by status"
          className="flex flex-wrap items-center gap-1"
        >
          {STATUS_TABS.map((tab) => {
            const active = statusFilter === tab.value;
            return (
              <button
                key={tab.value}
                type="button"
                disabled={isLoading}
                onClick={() =>
                  loadAdminList({
                    search: activeSearch,
                    status: tab.value,
                    sort: sortOrder,
                    page: 1,
                  })
                }
                className={cn(
                  "inline-flex h-9 items-center rounded-md px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60",
                  active
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-accent hover:text-foreground",
                )}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <search className="w-full lg:w-auto">
          <form
            onSubmit={handleSearchSubmit}
            className="flex flex-wrap items-center gap-2"
          >
            <div className="relative flex-1 sm:w-72 sm:flex-initial">
              <label htmlFor="admin-search" className="sr-only">
                Search by student name or consultation reason
              </label>
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                id="admin-search"
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search student or reason..."
                maxLength={100}
                className="h-9 bg-card pl-9 pr-8 text-sm [&::-webkit-search-cancel-button]:hidden"
              />
              {searchInput ? (
                <button
                  type="button"
                  onClick={handleClearSearch}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 inline-flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded text-muted-foreground hover:text-foreground"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              ) : null}
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isLoading}
              onClick={() =>
                loadAdminList({
                  search: activeSearch,
                  status: statusFilter,
                  sort: sortOrder === "desc" ? "asc" : "desc",
                  page: 1,
                })
              }
              className="h-9 gap-1.5 bg-card text-xs"
            >
              <ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{sortOrder === "desc" ? "Newest" : "Earliest"}</span>
            </Button>

            <Button
              type="submit"
              variant="secondary"
              size="sm"
              disabled={isLoading}
              className="h-9 px-3 text-xs font-medium"
            >
              Search
            </Button>
          </form>
        </search>
      </div>

      {errorMessage ? (
        <p
          role="alert"
          className="rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-2.5 text-sm text-destructive"
        >
          {errorMessage}
        </p>
      ) : null}

      {data.items.length === 0 ? (
        <div className="rounded-xl border border-dashed bg-card px-6 py-12 text-center">
          <h2 className="text-base font-semibold text-foreground">
            No consultations match your filters
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Try clearing your search query or selecting All statuses.
          </p>
        </div>
      ) : (
        <>
          <div
            className={cn(
              "hidden overflow-hidden rounded-xl border bg-card transition-opacity md:block",
              isLoading && "opacity-70",
            )}
          >
            <table className="w-full border-collapse text-left text-sm">
              <thead className="border-b bg-muted/40 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-medium">Student</th>
                  <th className="px-4 py-3 font-medium">Reason</th>
                  <th className="px-4 py-3 font-medium">Scheduled</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y" aria-busy={isLoading}>
                {data.items.map((item) => (
                  <tr key={item.id} className="transition-colors hover:bg-muted/25">
                    <td className="whitespace-nowrap px-4 py-3.5 font-medium text-foreground">
                      {item.firstName} {item.lastName}
                    </td>
                    <td className="max-w-md px-4 py-3.5 text-muted-foreground">
                      {item.reason}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 tabular-nums text-foreground">
                      <time dateTime={item.scheduledAt} suppressHydrationWarning>
                        {formatConsultationDateTime(item.scheduledAt)}
                      </time>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5">
                      <StatusBadge status={item.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div
            className={cn(
              "divide-y overflow-hidden rounded-xl border bg-card transition-opacity md:hidden",
              isLoading && "opacity-70",
            )}
            aria-busy={isLoading}
          >
            {data.items.map((item) => (
              <article key={item.id} className="space-y-1.5 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-semibold text-foreground">
                    {item.firstName} {item.lastName}
                  </h2>
                  <StatusBadge status={item.status} />
                </div>
                <p className="text-sm text-muted-foreground break-words">
                  {item.reason}
                </p>
                <p className="text-xs font-medium tabular-nums text-foreground">
                  <time dateTime={item.scheduledAt} suppressHydrationWarning>
                    {formatConsultationDateTime(item.scheduledAt)}
                  </time>
                </p>
              </article>
            ))}
          </div>
        </>
      )}

      {data.pagination.totalPages > 1 ? (
        <div className="flex items-center justify-between pt-2">
          <p className="text-xs tabular-nums text-muted-foreground">
            Page {data.pagination.page} of {data.pagination.totalPages}
          </p>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isLoading || page <= 1}
              onClick={() =>
                loadAdminList({
                  search: activeSearch,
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
                loadAdminList({
                  search: activeSearch,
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
    </div>
  );
}
