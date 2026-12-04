import { type ConsultationStatus } from "./schemas";

export interface TransitionResult<T> {
  ok: true;
  patch: T;
}

export interface TransitionError {
  ok: false;
  message: string;
}

export function buildReschedulePatch(
  currentStatus: ConsultationStatus,
  scheduledAtIso: string,
):
  | TransitionResult<{ scheduled_at: string }>
  | TransitionError {
  if (currentStatus !== "scheduled") {
    return {
      ok: false,
      message: `Cannot reschedule a ${currentStatus} consultation.`,
    };
  }

  return {
    ok: true,
    patch: {
      scheduled_at: new Date(scheduledAtIso).toISOString(),
    },
  };
}

export function buildCompletionPatch(
  currentStatus: ConsultationStatus,
  completed: boolean,
  nowIso = new Date().toISOString(),
):
  | TransitionResult<{
      status: "scheduled" | "completed";
      completed_at: string | null;
    }>
  | TransitionError {
  if (currentStatus === "cancelled") {
    return {
      ok: false,
      message: "Cancelled consultations cannot be marked complete or incomplete.",
    };
  }

  return {
    ok: true,
    patch: completed
      ? { status: "completed", completed_at: nowIso }
      : { status: "scheduled", completed_at: null },
  };
}

export function buildCancelPatch(
  currentStatus: ConsultationStatus,
  nowIso = new Date().toISOString(),
):
  | TransitionResult<{
      status: "cancelled";
      cancelled_at: string;
      completed_at: null;
    }>
  | TransitionError {
  if (currentStatus === "cancelled") {
    return {
      ok: false,
      message: "This consultation has already been cancelled.",
    };
  }

  if (currentStatus === "completed") {
    return {
      ok: false,
      message: "Completed consultations cannot be cancelled.",
    };
  }

  return {
    ok: true,
    patch: {
      status: "cancelled",
      cancelled_at: nowIso,
      completed_at: null,
    },
  };
}
