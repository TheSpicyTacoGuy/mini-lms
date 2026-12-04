import { type NextRequest, NextResponse } from "next/server";
import { jsonError } from "@/lib/api/responses";
import { requireUser } from "@/lib/auth/guards";
import { buildConsultationsIcs } from "@/lib/consultations/ics";
import { uuidParamSchema } from "@/lib/consultations/schemas";
import { listStudentConsultations } from "@/lib/consultations/service";

export async function GET(request: NextRequest) {
  const guard = await requireUser();
  if ("errorResponse" in guard) {
    return guard.errorResponse;
  }

  const singleId = request.nextUrl.searchParams.get("id");
  if (singleId !== null) {
    const parsedId = uuidParamSchema.safeParse(singleId);
    if (!parsedId.success) {
      return jsonError(400, "VALIDATION_ERROR", "Invalid consultation ID.");
    }

    const { data, error } = await guard.auth.supabase
      .from("consultations")
      .select(
        "id, student_id, first_name, last_name, reason, scheduled_at, status, completed_at, cancelled_at, created_at, updated_at",
      )
      .eq("id", parsedId.data)
      .eq("student_id", guard.auth.user.id)
      .maybeSingle();

    if (error) {
      return jsonError(500, "INTERNAL_ERROR", "Unable to export consultation.");
    }
    if (!data) {
      return jsonError(404, "NOT_FOUND", "Consultation not found.");
    }

    const ics = buildConsultationsIcs([
      {
        id: data.id,
        studentId: data.student_id,
        firstName: data.first_name,
        lastName: data.last_name,
        reason: data.reason,
        scheduledAt: data.scheduled_at,
        status: data.status,
        completedAt: data.completed_at,
        cancelledAt: data.cancelled_at,
        createdAt: data.created_at,
        updatedAt: data.updated_at,
      },
    ]);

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
