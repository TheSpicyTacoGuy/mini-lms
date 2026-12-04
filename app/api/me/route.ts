import { jsonOk } from "@/lib/api/responses";
import { requireUser } from "@/lib/auth/guards";

export async function GET() {
  const guard = await requireUser();
  if ("errorResponse" in guard) {
    return guard.errorResponse;
  }

  return jsonOk({
    id: guard.auth.user.id,
    email: guard.auth.user.email ?? null,
    role: guard.auth.role,
  });
}
