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

export function parsePostgrestSearchTokens(input: string): string[] {
  // Strip PostgREST filter delimiters and escape SQL/PostgREST wildcards (* acts
  // as % in PostgREST ilike filters). Splitting on whitespace lets full-name
  // queries like "Maya Lin" match across first_name and last_name.
  const cleaned = input.replace(/[(),]/g, " ").trim();
  if (!cleaned) return [];

  return cleaned
    .split(/\s+/)
    .slice(0, 4)
    .map((token) => token.replace(/[\\%_*]/g, "\\$&"))
    .filter((token) => token.length > 0);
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
    .order("id", { ascending: true })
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

  const isRangePastEnd = listResult.error?.code === "PGRST103";

  if (
    (listResult.error && !isRangePastEnd) ||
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

  let total = listResult.count ?? 0;
  if (isRangePastEnd) {
    // PostgREST returns PGRST103 (HTTP 416) when the requested page starts past
    // the last row. Resolve the filtered total and return an empty page cleanly.
    if (!query.from && !query.to) {
      total = query.status === "all" ? counts.total : counts[query.status];
    } else {
      let countRequest = supabase
        .from("consultations")
        .select("id", { count: "exact", head: true })
        .eq("student_id", studentId);
      if (query.status !== "all") {
        countRequest = countRequest.eq("status", query.status);
      }
      if (query.from) {
        countRequest = countRequest.gte("scheduled_at", query.from);
      }
      if (query.to) {
        countRequest = countRequest.lte("scheduled_at", query.to);
      }
      const fallbackCount = await countRequest;
      if (fallbackCount.error) {
        return {
          ok: false,
          status: 500,
          code: "INTERNAL_ERROR",
          message: "Unable to load consultations.",
        };
      }
      total = fallbackCount.count ?? 0;
    }
  }

  return {
    ok: true,
    data: {
      items: isRangePastEnd ? [] : (listResult.data ?? []).map(mapConsultationRow),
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
  const searchTokens = parsePostgrestSearchTokens(query.search);

  let request = supabase
    .from("consultations")
    .select(CONSULTATION_COLUMNS, { count: "exact" })
    .order("scheduled_at", { ascending: query.sort === "asc" })
    .order("id", { ascending: true })
    .range(from, to);

  if (query.status !== "all") {
    request = request.eq("status", query.status);
  }

  for (const token of searchTokens) {
    const pattern = `%${token}%`;
    request = request.or(
      `first_name.ilike.${pattern},last_name.ilike.${pattern},reason.ilike.${pattern}`,
    );
  }

  const { data, count, error } = await request;

  if (error?.code === "PGRST103") {
    // Out-of-range page: fetch only the filtered count and return an empty page
    // rather than failing with a 500.
    let countRequest = supabase
      .from("consultations")
      .select("id", { count: "exact", head: true });
    if (query.status !== "all") {
      countRequest = countRequest.eq("status", query.status);
    }
    for (const token of searchTokens) {
      const pattern = `%${token}%`;
      countRequest = countRequest.or(
        `first_name.ilike.${pattern},last_name.ilike.${pattern},reason.ilike.${pattern}`,
      );
    }
    const fallbackCount = await countRequest;
    if (fallbackCount.error) {
      return {
        ok: false,
        status: 500,
        code: "INTERNAL_ERROR",
        message: "Unable to load system consultations.",
      };
    }

    const total = fallbackCount.count ?? 0;
    return {
      ok: true,
      data: {
        items: [],
        pagination: {
          page: query.page,
          limit: query.limit,
          total,
          totalPages: Math.max(1, Math.ceil(total / query.limit)),
        },
      },
    };
  }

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

export async function getStudentConsultationById(
  supabase: SupabaseServerClient,
  consultationId: string,
  studentId: string,
): Promise<ServiceResult<ConsultationRecord>> {
  const existing = await getOwnedConsultation(supabase, consultationId, studentId);
  if (!existing.ok) return existing;
  return { ok: true, data: mapConsultationRow(existing.data) };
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
