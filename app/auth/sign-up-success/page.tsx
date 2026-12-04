import Link from "next/link";
import { AuthShell } from "@/components/lms/auth-shell";
import { Button } from "@/components/ui/button";

export default function Page() {
  return (
    <AuthShell>
      <div className="space-y-4">
        <div className="space-y-1.5">
          <h2 className="text-2xl font-semibold tracking-tight text-foreground">
            Check your inbox
          </h2>
          <p className="text-sm text-muted-foreground">
            Your account has been created. Confirm your email address using the
            link we sent before signing in.
          </p>
        </div>
        <Button asChild className="h-11 w-full">
          <Link href="/auth/login">Back to sign in</Link>
        </Button>
      </div>
    </AuthShell>
  );
}
