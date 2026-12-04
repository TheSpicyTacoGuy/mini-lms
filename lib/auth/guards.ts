import { type User } from "@supabase/supabase-js";
import { cache } from "react";
import { jsonError } from "@/lib/api/responses";
import { createClient } from "@/lib/supabase/server";
import { type AppRole } from "@/types/consultations";

export type SupabaseServerClient = Awaited<ReturnType<typeof createClient>>;

export interface AuthContext {
  supabase: SupabaseServerClient;
  user: User;
  role: AppRole;
}

async function getAuthContextUncached(): Promise<AuthContext | null> {
  const supabase = await createClient();
  // getUser() verifies the JWT with Supabase Auth; getSession() only reads the
  // cookie and must not be trusted for server-side authorisation.
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return null;
  }

  const { data: roleRow } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", user.id)
    .maybeSingle();

  // Fail closed: a missing or unexpected role is treated as the least-privileged role.
  const role: AppRole = roleRow?.role === "admin" ? "admin" : "student";

  return { supabase, user, role };
}

// cache() dedupes calls within the same request, so the protected layout and page
// share one getUser() and role lookup instead of hitting Supabase twice.
export const getAuthContext = cache(getAuthContextUncached);

export async function requireUser(): Promise<
  { auth: AuthContext } | { errorResponse: ReturnType<typeof jsonError> }
> {
  const auth = await getAuthContext();
  if (!auth) {
    return {
      errorResponse: jsonError(
        401,
        "UNAUTHORIZED",
        "Authentication is required.",
      ),
    };
  }
  return { auth };
}

export async function requireAdmin(): Promise<
  { auth: AuthContext } | { errorResponse: ReturnType<typeof jsonError> }
> {
  const result = await requireUser();
  if ("errorResponse" in result) {
    return result;
  }

  if (result.auth.role !== "admin") {
    return {
      errorResponse: jsonError(
        403,
        "FORBIDDEN",
        "Administrator access is required.",
      ),
    };
  }

  return result;
}
