import { type NextRequest, NextResponse } from "next/server";
import { jsonError } from "@/lib/api/responses";
import { requireUser } from "@/lib/auth/guards";
import { buildConsultationsIcs } from "@/lib/consultations/ics";
import { uuidParamSchema } from "@/lib/consultations/schemas";
import {
  getStudentConsultationById,
  listStudentConsultations,
} from "@/lib/consultations/service";

export async function GET(request: NextRequest) {
  const guard = await requireUser();
  if ("errorResponse" in guard) {
    return guard.errorResponse;
  }

  const singleId = request.nextUrl.searchParams.get("id");
  if (singleId !== null) {
    const parsedId = uuidParamSchema.safeParse(singleId);
    if (!parsedId.success) {
      return jsonError(400, "BAD_REQUEST", "Invalid consultation ID.");
    }

    const result = await getStudentConsultationById(
      guard.auth.supabase,
      parsedId.data,
      guard.auth.user.id,
    );

    if (!result.ok) {
      return jsonError(result.status, result.code, result.message);
    }

    const ics = buildConsultationsIcs([result.data]);

    return new NextResponse(ics, {
      status: 200,
      headers: {
        "Content-Type": "text/calendar; charset=utf-8",
        "Content-Disposition": 'attachment; filename="consultation.ics"',
        "Cache-Control": "no-store, max-age=0",
        "X-Content-Type-Options": "nosniff",
      },
    });
  }

  const result = await listStudentConsultations(
    guard.auth.supabase,
    guard.auth.user.id,
    {
      status: "scheduled",
      sort: "asc",
      page: 1,
      limit: 100,
    },
  );

  if (!result.ok) {
    return jsonError(result.status, result.code, result.message);
  }

  const ics = buildConsultationsIcs(result.data.items);

  return new NextResponse(ics, {
    status: 200,
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'attachment; filename="consultations.ics"',
      "Cache-Control": "no-store, max-age=0",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
