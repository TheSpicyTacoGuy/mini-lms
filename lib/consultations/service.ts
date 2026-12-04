import { type SupabaseServerClient } from "@/lib/auth/guards";
import {
  type AdminListQuery,
  type CreateConsultationInput,
  type StudentListQuery,
} from "@/lib/consultations/schemas";
import {
  buildCancelPatch,
  buildCompletionPatch,
  buildReschedulePatch,
} from "@/lib/consultations/transitions";
import {
  type ConsultationCounts,
  type ConsultationRecord,
  type PaginatedConsultationsResponse,
} from "@/types/consultations";
import { type Database } from "@/types/database.types";

type ConsultationRow = Database["public"]["Tables"]["consultations"]["Row"];

const CONSULTATION_COLUMNS =
  "id, student_id, first_name, last_name, reason, scheduled_at, status, completed_at, cancelled_at, created_at, updated_at" as const;

export type ServiceErrorCode = "NOT_FOUND" | "CONFLICT" | "INTERNAL_ERROR";

export type ServiceResult<T> =
  | { ok: true; data: T }
  | { ok: false; status: number; code: ServiceErrorCode; message: string };

function mapConsultationRow(row: ConsultationRow): ConsultationRecord {
  return {
    id: row.id,
    studentId: row.student_id,
    firstName: row.first_name,
    lastName: row.last_name,
    reason: row.reason,
    scheduledAt: row.scheduled_at,
    status: row.status,
    completedAt: row.completed_at,
    cancelledAt: row.cancelled_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function sanitizePostgrestSearch(input: string): string {
  // Strip PostgREST filter delimiters and escape SQL LIKE wildcards.
  return input
    .replace(/[(),]/g, " ")
    .replace(/[\\%_]/g, "\\$&")
    .trim();
}

export async function listStudentConsultations(
  supabase: SupabaseServerClient,
  studentId: string,
  query: StudentListQuery,
): Promise<ServiceResult<PaginatedConsultationsResponse>> {
  const from = (query.page - 1) * query.limit;
  const to = from + query.limit - 1;

  let listRequest = supabase
    .from("consultations")
    .select(CONSULTATION_COLUMNS, { count: "exact" })
    .eq("student_id", studentId)
    .order("scheduled_at", { ascending: query.sort === "asc" })
    .range(from, to);

  if (query.status !== "all") {
    listRequest = listRequest.eq("status", query.status);
  }
  if (query.from) {
    listRequest = listRequest.gte("scheduled_at", query.from);
  }
  if (query.to) {
    listRequest = listRequest.lte("scheduled_at", query.to);
  }

  // Counts are deliberately not scoped by the from/to range, so the status badges
  // stay stable while the viewer pages through a calendar month.
  const [listResult, scheduledCount, completedCount, cancelledCount] =
    await Promise.all([
      listRequest,
      supabase
        .from("consultations")
        .select("id", { count: "exact", head: true })
        .eq("student_id", studentId)
        .eq("status", "scheduled"),
      supabase
        .from("consultations")
        .select("id", { count: "exact", head: true })
        .eq("student_id", studentId)
        .eq("status", "completed"),
      supabase
        .from("consultations")
        .select("id", { count: "exact", head: true })
        .eq("student_id", studentId)
        .eq("status", "cancelled"),
    ]);

  if (
    listResult.error ||
    scheduledCount.error ||
    completedCount.error ||
    cancelledCount.error
  ) {
    return {
      ok: false,
      status: 500,
      code: "INTERNAL_ERROR",
      message: "Unable to load consultations.",
    };
  }

  const scheduled = scheduledCount.count ?? 0;
  const completed = completedCount.count ?? 0;
  const cancelled = cancelledCount.count ?? 0;
  const counts: ConsultationCounts = {
    total: scheduled + completed + cancelled,
    scheduled,
    completed,
    cancelled,
  };

  const total = listResult.count ?? 0;

  return {
    ok: true,
    data: {
      items: listResult.data.map(mapConsultationRow),
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
      counts,
    },
  };
}

export async function listAllConsultations(
  supabase: SupabaseServerClient,
  query: AdminListQuery,
): Promise<ServiceResult<PaginatedConsultationsResponse>> {
  const from = (query.page - 1) * query.limit;
  const to = from + query.limit - 1;

  let request = supabase
    .from("consultations")
    .select(CONSULTATION_COLUMNS, { count: "exact" })
    .order("scheduled_at", { ascending: query.sort === "asc" })
    .range(from, to);

  if (query.status !== "all") {
    request = request.eq("status", query.status);
  }

  const safeSearch = sanitizePostgrestSearch(query.search);
  if (safeSearch.length > 0) {
    const pattern = `%${safeSearch}%`;
    request = request.or(
      `first_name.ilike.${pattern},last_name.ilike.${pattern},reason.ilike.${pattern}`,
    );
  }

  const { data, count, error } = await request;

  if (error) {
    return {
      ok: false,
      status: 500,
      code: "INTERNAL_ERROR",
      message: "Unable to load system consultations.",
    };
  }

  const total = count ?? 0;

  return {
    ok: true,
    data: {
      items: data.map(mapConsultationRow),
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    },
  };
}

export async function createConsultation(
  supabase: SupabaseServerClient,
  studentId: string,
  input: CreateConsultationInput,
): Promise<ServiceResult<ConsultationRecord>> {
  const { data, error } = await supabase
    .from("consultations")
    .insert({
      student_id: studentId,
      first_name: input.firstName,
      last_name: input.lastName,
      reason: input.reason,
      scheduled_at: new Date(input.scheduledAt).toISOString(),
    })
    .select(CONSULTATION_COLUMNS)
    .single();

  if (error || !data) {
    return {
      ok: false,
      status: 500,
      code: "INTERNAL_ERROR",
      message: "Unable to create consultation.",
    };
  }

  return { ok: true, data: mapConsultationRow(data) };
}

async function getOwnedConsultation(
  supabase: SupabaseServerClient,
  consultationId: string,
  studentId: string,
): Promise<ServiceResult<ConsultationRow>> {
  // Filtering by student_id makes another user's row indistinguishable from a
  // missing row, so callers can return a uniform 404 (anti-enumeration).
  const { data, error } = await supabase
    .from("consultations")
    .select(CONSULTATION_COLUMNS)
    .eq("id", consultationId)
    .eq("student_id", studentId)
    .maybeSingle();

  if (error) {
    return {
      ok: false,
      status: 500,
      code: "INTERNAL_ERROR",
      message: "Unable to retrieve consultation.",
    };
  }

  if (!data) {
    return {
      ok: false,
      status: 404,
      code: "NOT_FOUND",
      message: "Consultation not found.",
    };
  }

  return { ok: true, data };
}

// Compare-and-swap: the pre-check gives a helpful 409, while the conditional
// update below keeps the change safe if another tab edits the row first.
export async function rescheduleConsultation(
  supabase: SupabaseServerClient,
  consultationId: string,
  studentId: string,
  scheduledAt: string,
): Promise<ServiceResult<ConsultationRecord>> {
  const existing = await getOwnedConsultation(supabase, consultationId, studentId);
  if (!existing.ok) return existing;

  const transition = buildReschedulePatch(existing.data.status, scheduledAt);
  if (!transition.ok) {
    return {
      ok: false,
      status: 409,
      code: "CONFLICT",
      message: transition.message,
    };
  }

  const { data, error } = await supabase
    .from("consultations")
    .update(transition.patch)
    .eq("id", consultationId)
    .eq("student_id", studentId)
    .eq("status", "scheduled")
    .select(CONSULTATION_COLUMNS)
    .maybeSingle();

  if (error) {
    return {
      ok: false,
      status: 500,
      code: "INTERNAL_ERROR",
      message: "Unable to reschedule consultation.",
    };
  }

  if (!data) {
    return {
      ok: false,
      status: 409,
      code: "CONFLICT",
      message: "Consultation status changed before rescheduling completed.",
    };
  }

  return { ok: true, data: mapConsultationRow(data) };
}

export async function toggleConsultationCompletion(
  supabase: SupabaseServerClient,
  consultationId: string,
  studentId: string,
  completed: boolean,
): Promise<ServiceResult<ConsultationRecord>> {
  const existing = await getOwnedConsultation(supabase, consultationId, studentId);
  if (!existing.ok) return existing;

  const transition = buildCompletionPatch(existing.data.status, completed);
  if (!transition.ok) {
    return {
      ok: false,
      status: 409,
      code: "CONFLICT",
      message: transition.message,
    };
  }

  // A cancelled consultation must stay cancelled even if a stale tab tries to toggle it.
  const { data, error } = await supabase
    .from("consultations")
    .update(transition.patch)
    .eq("id", consultationId)
    .eq("student_id", studentId)
    .neq("status", "cancelled")
    .select(CONSULTATION_COLUMNS)
    .maybeSingle();

  if (error) {
    return {
      ok: false,
      status: 500,
      code: "INTERNAL_ERROR",
      message: "Unable to update consultation completion.",
    };
  }

  if (!data) {
    return {
      ok: false,
      status: 409,
      code: "CONFLICT",
      message: "Consultation could not be updated.",
    };
  }

  return { ok: true, data: mapConsultationRow(data) };
}

export async function cancelConsultation(
  supabase: SupabaseServerClient,
  consultationId: string,
  studentId: string,
): Promise<ServiceResult<ConsultationRecord>> {
  const existing = await getOwnedConsultation(supabase, consultationId, studentId);
  if (!existing.ok) return existing;

  const transition = buildCancelPatch(existing.data.status);
  if (!transition.ok) {
    return {
      ok: false,
      status: 409,
      code: "CONFLICT",
      message: transition.message,
    };
  }

  const { data, error } = await supabase
    .from("consultations")
    .update(transition.patch)
    .eq("id", consultationId)
    .eq("student_id", studentId)
    .eq("status", "scheduled")
    .select(CONSULTATION_COLUMNS)
    .maybeSingle();

  if (error) {
    return {
      ok: false,
      status: 500,
      code: "INTERNAL_ERROR",
      message: "Unable to cancel consultation.",
    };
  }

  if (!data) {
    return {
      ok: false,
      status: 409,
      code: "CONFLICT",
      message: "Consultation status changed before cancellation completed.",
    };
  }

  return { ok: true, data: mapConsultationRow(data) };
}
