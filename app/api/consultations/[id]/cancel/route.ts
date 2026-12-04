import { type NextRequest } from "next/server";
import { verifyMutatingOrigin } from "@/lib/api/request";
import { jsonError, jsonOk } from "@/lib/api/responses";
import { requireUser } from "@/lib/auth/guards";
import { uuidParamSchema } from "@/lib/consultations/schemas";
import { cancelConsultation } from "@/lib/consultations/service";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const originError = verifyMutatingOrigin(request);
  if (originError) return originError;

  const guard = await requireUser();
  if ("errorResponse" in guard) {
    return guard.errorResponse;
  }

  const { id } = await context.params;
  const parsedId = uuidParamSchema.safeParse(id);
  if (!parsedId.success) {
    return jsonError(400, "BAD_REQUEST", "Invalid consultation ID.");
  }

  const result = await cancelConsultation(
    guard.auth.supabase,
    parsedId.data,
    guard.auth.user.id,
  );

  if (!result.ok) {
    return jsonError(result.status, result.code, result.message);
  }

  return jsonOk({ item: result.data });
}
