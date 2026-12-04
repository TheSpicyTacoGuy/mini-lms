import { Suspense } from "react";
import { redirect } from "next/navigation";
import { StudentDashboardClient } from "@/components/consultations/student-dashboard-client";
import { getAuthContext } from "@/lib/auth/guards";
import { listStudentConsultations } from "@/lib/consultations/service";

async function DashboardContent() {
  const auth = await getAuthContext();
  if (!auth) {
    redirect("/auth/login");
  }

  const now = new Date();
  // Pad the visible month by a week on each side: this covers the grid's
  // leading/trailing days and the viewer's UTC offset on the first render.
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  monthStart.setUTCDate(monthStart.getUTCDate() - 7);
  const monthEnd = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0, 23, 59, 59, 999));
  monthEnd.setUTCDate(monthEnd.getUTCDate() + 7);

  const result = await listStudentConsultations(auth.supabase, auth.user.id, {
    status: "all",
    sort: "desc",
    page: 1,
    limit: 100,
    from: monthStart.toISOString(),
    to: monthEnd.toISOString(),
  });

  if (!result.ok) {
    return (
      <div
        role="alert"
        className="rounded-lg border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive"
      >
        {result.message}
      </div>
    );
  }

  return <StudentDashboardClient initialData={result.data} />;
}

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-9 w-56 animate-pulse rounded-md bg-muted" />
          <div className="h-24 animate-pulse rounded-lg bg-muted" />
          <div className="h-40 animate-pulse rounded-lg bg-muted" />
        </div>
      }
    >
      <DashboardContent />
    </Suspense>
  );
}
