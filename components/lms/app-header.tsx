"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ChevronDown, Laptop, LogOut, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { type AppRole } from "@/types/consultations";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { BrandMark } from "./brand-mark";

interface AppHeaderProps {
  email: string | null;
  role: AppRole;
}

function getInitials(email: string | null): string {
  if (!email) return "U";
  const local = email.split("@")[0] ?? "U";
  const parts = local.split(/[._-]+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return local.slice(0, 2).toUpperCase();
}

export function AppHeader({ email, role }: AppHeaderProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const initials = getInitials(email);

  const handleSignOut = async () => {
    // Let the server revoke the session and clear the auth cookies before the
    // client navigates; a browser signOut can be aborted by the navigation.
    try {
      await fetch("/auth/signout", { method: "POST" });
    } finally {
      router.replace("/auth/login");
    }
  };

  const tabClass = (active: boolean) =>
    `inline-flex h-8 items-center rounded-md px-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:px-3 ${
      active
        ? "bg-card text-foreground shadow-sm"
        : "text-muted-foreground hover:text-foreground"
    }`;

  return (
    <header className="sticky top-0 z-20 border-b bg-card">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-3 sm:gap-4">
          <Link
            href="/dashboard"
            className="inline-flex shrink-0 items-center gap-2.5 rounded-md py-1 font-semibold tracking-tight text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <BrandMark className="h-7 w-7" />
            <span className="text-[15px]">Mini-LMS</span>
          </Link>

          {role === "admin" ? (
            <nav
              aria-label="Workspace navigation"
              className="inline-flex items-center rounded-lg bg-muted p-0.5"
            >
              <Link
                href="/dashboard"
                className={tabClass(pathname.startsWith("/dashboard"))}
              >
                My schedule
              </Link>
              <Link
                href="/admin"
                className={tabClass(pathname.startsWith("/admin"))}
              >
                All consultations
              </Link>
            </nav>
          ) : null}
        </div>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              aria-label="Open account menu"
              className="inline-flex items-center gap-2 rounded-full py-1 pl-1 pr-2 text-left transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:rounded-lg sm:px-2 sm:py-1.5"
            >
              <span
                aria-hidden="true"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-semibold text-secondary-foreground"
              >
                {initials}
              </span>
              <span className="hidden flex-col leading-tight sm:flex">
                {email ? (
                  <span className="max-w-[180px] truncate text-xs font-medium text-foreground">
                    {email}
                  </span>
                ) : null}
                <span className="text-[11px] text-muted-foreground">
                  {role === "admin" ? "Administrator" : "Student"}
                </span>
              </span>
              <ChevronDown
                className="h-3.5 w-3.5 shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
            </button>
          </DropdownMenuTrigger>

          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel className="font-normal">
              <div className="flex flex-col space-y-0.5">
                {email ? (
                  <p className="truncate text-xs font-medium text-foreground">
                    {email}
                  </p>
                ) : null}
                <p className="text-[11px] text-muted-foreground">
                  {role === "admin" ? "Administrator" : "Student"}
                </p>
              </div>
            </DropdownMenuLabel>

            <DropdownMenuSeparator />

            <DropdownMenuLabel className="text-[11px] font-medium text-muted-foreground">
              Appearance
            </DropdownMenuLabel>
            <DropdownMenuRadioGroup
              value={theme ?? "system"}
              onValueChange={(value) => setTheme(value)}
            >
              <DropdownMenuRadioItem value="light" className="gap-2 text-xs">
                <Sun className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                <span>Light</span>
              </DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="dark" className="gap-2 text-xs">
                <Moon className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                <span>Dark</span>
              </DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="system" className="gap-2 text-xs">
                <Laptop className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                <span>System</span>
              </DropdownMenuRadioItem>
            </DropdownMenuRadioGroup>

            <DropdownMenuSeparator />

            <DropdownMenuItem
              onSelect={handleSignOut}
              className="gap-2 text-xs text-destructive focus:text-destructive"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sign out</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
