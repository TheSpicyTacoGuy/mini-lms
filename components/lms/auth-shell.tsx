import Link from "next/link";
import { BrandMark } from "./brand-mark";

interface AuthShellProps {
  children: React.ReactNode;
}

export function AuthShell({ children }: AuthShellProps) {
  return (
    <div className="flex min-h-svh flex-col items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-[400px] space-y-5">
        <div className="flex flex-col items-center text-center">
          <Link
            href="/auth/login"
            className="inline-flex items-center gap-2.5 rounded-lg px-2 py-1 font-semibold tracking-tight text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <BrandMark className="h-8 w-8" />
            <span className="text-lg">Mini-LMS</span>
          </Link>
          <p className="mt-1 text-xs font-medium tracking-wide text-muted-foreground">
            Student Consultation Portal
          </p>
        </div>

        <main className="rounded-lg border bg-card p-7 shadow-sm sm:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
