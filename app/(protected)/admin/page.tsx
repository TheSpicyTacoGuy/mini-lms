import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AdminConsultationsClient } from "@/components/consultations/admin-consultations-client";
import { getAuthContext } from "@/lib/auth/guards";
import { listAllConsultations } from "@/lib/consultations/service";

async function AdminContent() {
  const auth = await getAuthContext();
  if (!auth) {
    redirect("/auth/login");
  }

  if (auth.role !== "admin") {
    redirect("/dashboard");
  }

  const result = await listAllConsultations(auth.supabase, {
    search: "",
    status: "all",
    sort: "desc",
    page: 1,
    limit: 20,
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

  return <AdminConsultationsClient initialData={result.data} />;
}

export default function AdminPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-9 w-64 animate-pulse rounded-md bg-muted" />
          <div className="h-16 animate-pulse rounded-lg bg-muted" />
          <div className="h-64 animate-pulse rounded-lg bg-muted" />
        </div>
      }
    >
      <AdminContent />
    </Suspense>
  );
}
