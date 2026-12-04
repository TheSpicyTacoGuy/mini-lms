export type AppRole = "student" | "admin";

export type ConsultationStatus = "scheduled" | "completed" | "cancelled";

export interface ConsultationRecord {
  id: string;
  studentId: string;
  firstName: string;
  lastName: string;
  reason: string;
  scheduledAt: string;
  status: ConsultationStatus;
  completedAt: string | null;
  cancelledAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ConsultationCounts {
  total: number;
  scheduled: number;
  completed: number;
  cancelled: number;
}

export interface PaginatedConsultationsResponse {
  items: ConsultationRecord[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  counts?: ConsultationCounts;
}
