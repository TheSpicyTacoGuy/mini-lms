import { type NextRequest } from "next/server";
import { parseJsonBody, verifyMutatingOrigin } from "@/lib/api/request";
import { jsonError, jsonOk } from "@/lib/api/responses";
import { requireUser } from "@/lib/auth/guards";
import {
  createConsultationSchema,
  studentListQuerySchema,
  toFieldErrors,
} from "@/lib/consultations/schemas";
import {
  createConsultation,
  listStudentConsultations,
} from "@/lib/consultations/service";

export async function GET(request: NextRequest) {
  const guard = await requireUser();
  if ("errorResponse" in guard) {
    return guard.errorResponse;
  }

  const rawQuery = Object.fromEntries(request.nextUrl.searchParams.entries());
  const parsed = studentListQuerySchema.safeParse(rawQuery);
  if (!parsed.success) {
    return jsonError(
      400,
      "VALIDATION_ERROR",
      "Invalid query parameters.",
      toFieldErrors(parsed.error),
    );
  }

  const result = await listStudentConsultations(
    guard.auth.supabase,
    guard.auth.user.id,
    parsed.data,
  );

  if (!result.ok) {
    return jsonError(result.status, result.code, result.message);
  }

  return jsonOk(result.data);
}

export async function POST(request: NextRequest) {
  const originError = verifyMutatingOrigin(request);
  if (originError) return originError;

  const guard = await requireUser();
  if ("errorResponse" in guard) {
    return guard.errorResponse;
  }

  const bodyResult = await parseJsonBody(request);
  if ("errorResponse" in bodyResult) {
    return bodyResult.errorResponse;
  }

  const parsed = createConsultationSchema.safeParse(bodyResult.data);
  if (!parsed.success) {
    return jsonError(
      422,
      "VALIDATION_ERROR",
      "Please check the highlighted consultation details.",
      toFieldErrors(parsed.error),
    );
  }

  const result = await createConsultation(
    guard.auth.supabase,
    guard.auth.user.id,
    parsed.data,
  );

  if (!result.ok) {
    return jsonError(result.status, result.code, result.message);
  }

  return jsonOk({ item: result.data }, 201);
}
