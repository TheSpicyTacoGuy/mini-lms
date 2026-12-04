import { type ConsultationStatus } from "@/types/consultations";
import { cn } from "@/lib/utils";

const STATUS_STYLES: Record<
  ConsultationStatus,
  { label: string; dotClass: string; badgeClass: string }
> = {
  scheduled: {
    label: "Scheduled",
    dotClass: "bg-blue-600 dark:bg-blue-400",
    badgeClass:
      "border-blue-200/80 bg-blue-50/70 text-blue-900 dark:border-blue-900/60 dark:bg-blue-950/50 dark:text-blue-200",
  },
  completed: {
    label: "Completed",
    dotClass: "bg-emerald-600 dark:bg-emerald-400",
    badgeClass:
      "border-emerald-200/80 bg-emerald-50/70 text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-200",
  },
  cancelled: {
    label: "Cancelled",
    dotClass: "bg-zinc-400 dark:bg-zinc-500",
    badgeClass:
      "border-border bg-muted/70 text-muted-foreground",
  },
};

export function StatusBadge({ status }: { status: ConsultationStatus }) {
  const { label, dotClass, badgeClass } = STATUS_STYLES[status];

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium",
        badgeClass,
      )}
    >
      <span
        aria-hidden="true"
        className={cn("h-1.5 w-1.5 shrink-0 rounded-full", dotClass)}
      />
      <span>{label}</span>
    </span>
  );
}
