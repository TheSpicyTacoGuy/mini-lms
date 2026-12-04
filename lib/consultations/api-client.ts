import { type FieldErrors, type ApiErrorPayload } from "@/lib/api/responses";
import {
  type ListStatusFilter,
  type SortOrder,
} from "@/lib/consultations/schemas";
import {
  type ConsultationRecord,
  type PaginatedConsultationsResponse,
} from "@/types/consultations";

export class ApiClientError extends Error {
  status: number;
  code: string;
  fieldErrors?: FieldErrors;

  constructor(
    status: number,
    code: string,
    message: string,
    fieldErrors?: FieldErrors,
  ) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.code = code;
    this.fieldErrors = fieldErrors;
  }
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: {
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
      ...init?.headers,
    },
  });

  const payload = (await response.json().catch(() => null)) as
    | (T & Partial<ApiErrorPayload>)
    | null;

  if (!response.ok) {
    if (response.status === 401 && typeof window !== "undefined") {
      // A refetch after the session expires should return to login, not leave
      // the page showing a stale unauthorised error.
      window.location.replace("/auth/login");
    }

    const err = payload?.error;
    throw new ApiClientError(
      response.status,
      err?.code ?? "REQUEST_FAILED",
      err?.message ?? "Something went wrong. Please try again.",
      err?.fieldErrors,
    );
  }

  return payload as T;
}

export function fetchStudentConsultations(params: {
  status: ListStatusFilter;
  sort: SortOrder;
  page: number;
  limit?: number;
  from?: string;
  to?: string;
}) {
  const qs = new URLSearchParams({
    status: params.status,
    sort: params.sort,
    page: String(params.page),
    limit: String(params.limit ?? 10),
  });
  if (params.from) qs.set("from", params.from);
  if (params.to) qs.set("to", params.to);
  return requestJson<PaginatedConsultationsResponse>(
    `/api/consultations?${qs.toString()}`,
  );
}

export function fetchAdminConsultations(params: {
  search: string;
  status: ListStatusFilter;
  sort: SortOrder;
  page: number;
  limit?: number;
}) {
  const qs = new URLSearchParams({
    search: params.search,
    status: params.status,
    sort: params.sort,
    page: String(params.page),
    limit: String(params.limit ?? 20),
  });
  return requestJson<PaginatedConsultationsResponse>(
    `/api/admin/consultations?${qs.toString()}`,
  );
}

export async function bookConsultationApi(input: {
  firstName: string;
  lastName: string;
  reason: string;
  scheduledAt: string;
}): Promise<ConsultationRecord> {
  const data = await requestJson<{ item: ConsultationRecord }>(
    "/api/consultations",
    {
      method: "POST",
      body: JSON.stringify(input),
    },
  );
  return data.item;
}

export async function rescheduleConsultationApi(
  id: string,
  scheduledAt: string,
): Promise<ConsultationRecord> {
  const data = await requestJson<{ item: ConsultationRecord }>(
    `/api/consultations/${id}/reschedule`,
    {
      method: "PATCH",
      body: JSON.stringify({ scheduledAt }),
    },
  );
  return data.item;
}

export async function toggleCompletionApi(
  id: string,
  completed: boolean,
): Promise<ConsultationRecord> {
  const data = await requestJson<{ item: ConsultationRecord }>(
    `/api/consultations/${id}/completion`,
    {
      method: "PATCH",
      body: JSON.stringify({ completed }),
    },
  );
  return data.item;
}

export async function cancelConsultationApi(
  id: string,
): Promise<ConsultationRecord> {
  const data = await requestJson<{ item: ConsultationRecord }>(
    `/api/consultations/${id}/cancel`,
    {
      method: "POST",
    },
  );
  return data.item;
}
