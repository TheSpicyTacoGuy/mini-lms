import { type NextRequest } from "next/server";
import { parseJsonBody, verifyMutatingOrigin } from "@/lib/api/request";
import { jsonError, jsonOk } from "@/lib/api/responses";
import { requireUser } from "@/lib/auth/guards";
import {
  completionSchema,
  toFieldErrors,
  uuidParamSchema,
} from "@/lib/consultations/schemas";
import { toggleConsultationCompletion } from "@/lib/consultations/service";

export async function PATCH(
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

  const bodyResult = await parseJsonBody(request);
  if ("errorResponse" in bodyResult) {
    return bodyResult.errorResponse;
  }

  const parsed = completionSchema.safeParse(bodyResult.data);
  if (!parsed.success) {
    return jsonError(
      422,
      "VALIDATION_ERROR",
      "Invalid completion state payload.",
      toFieldErrors(parsed.error),
    );
  }

  const result = await toggleConsultationCompletion(
    guard.auth.supabase,
    parsedId.data,
    guard.auth.user.id,
    parsed.data.completed,
  );

  if (!result.ok) {
    return jsonError(result.status, result.code, result.message);
  }

  return jsonOk({ item: result.data });
}
