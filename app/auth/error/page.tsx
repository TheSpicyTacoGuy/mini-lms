import Link from "next/link";
import { Suspense } from "react";
import { AuthShell } from "@/components/lms/auth-shell";
import { Button } from "@/components/ui/button";

async function ErrorContent({
  searchParams,
}: {
  searchParams: Promise<{ error: string }>;
}) {
  const params = await searchParams;

  return (
    <p className="text-sm text-muted-foreground">
      {params?.error
        ? `Error details: ${params.error}`
        : "An unexpected authentication error occurred."}
    </p>
  );
}

export default function Page({
  searchParams,
}: {
  searchParams: Promise<{ error: string }>;
}) {
  return (
    <AuthShell>
      <div className="space-y-4">
        <div className="space-y-1.5">
          <h2 className="text-2xl font-semibold tracking-tight text-foreground">
            Something went wrong
          </h2>
          <Suspense>
            <ErrorContent searchParams={searchParams} />
          </Suspense>
        </div>
        <Button asChild className="h-11 w-full">
          <Link href="/auth/login">Back to sign in</Link>
        </Button>
      </div>
    </AuthShell>
  );
}
