import { type NextRequest } from "next/server";
import { jsonError, jsonOk } from "@/lib/api/responses";
import { requireAdmin } from "@/lib/auth/guards";
import {
  adminListQuerySchema,
  toFieldErrors,
} from "@/lib/consultations/schemas";
import { listAllConsultations } from "@/lib/consultations/service";

export async function GET(request: NextRequest) {
  const guard = await requireAdmin();
  if ("errorResponse" in guard) {
    return guard.errorResponse;
  }

  const rawQuery = Object.fromEntries(request.nextUrl.searchParams.entries());
  const parsed = adminListQuerySchema.safeParse(rawQuery);
  if (!parsed.success) {
    return jsonError(
      400,
      "VALIDATION_ERROR",
      "Invalid query parameters.",
      toFieldErrors(parsed.error),
    );
  }

  const result = await listAllConsultations(guard.auth.supabase, parsed.data);

  if (!result.ok) {
    return jsonError(result.status, result.code, result.message);
  }

  return jsonOk(result.data);
}
