import Link from "next/link";
import { BrandMark } from "./brand-mark";

interface AuthShellProps {
  children: React.ReactNode;
}

export function AuthShell({ children }: AuthShellProps) {
  return (
    <div className="flex min-h-svh flex-col bg-background">
      <header className="flex items-center justify-between px-6 py-4">
        <Link
          href="/auth/login"
          className="inline-flex items-center gap-2.5 font-semibold tracking-tight text-foreground"
        >
          <BrandMark className="h-7 w-7" />
          <span className="text-[15px]">Mini-LMS</span>
        </Link>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 pb-16 pt-4">
        <div className="w-full max-w-[400px] rounded-xl border bg-card p-7 shadow-sm sm:p-8">
          {children}
        </div>
      </main>
    </div>
  );
}
