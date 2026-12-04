import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getAuthContext } from "@/lib/auth/guards";

async function RootRedirect(): Promise<React.ReactNode> {
  const auth = await getAuthContext();
  if (auth) {
    redirect(auth.role === "admin" ? "/admin" : "/dashboard");
  }
  redirect("/auth/login");
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-svh items-center justify-center bg-background text-sm text-muted-foreground">
          Redirecting...
        </div>
      }
    >
      <RootRedirect />
    </Suspense>
  );
}
