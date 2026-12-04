import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AppHeader } from "@/components/lms/app-header";
import { getAuthContext } from "@/lib/auth/guards";

async function ProtectedShell({ children }: { children: React.ReactNode }) {
  const auth = await getAuthContext();
  if (!auth) {
    redirect("/auth/login");
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <AppHeader email={auth.user.email ?? null} role={auth.role} />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        {children}
      </main>
    </div>
  );
}

export default function ProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl px-4 py-12 text-sm text-muted-foreground sm:px-6">
          Loading workspace...
        </div>
      }
    >
      <ProtectedShell>{children}</ProtectedShell>
    </Suspense>
  );
}
