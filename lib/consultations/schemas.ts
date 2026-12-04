import { type FieldErrors } from "@/lib/api/responses";
import { z } from "zod";

export const CONSULTATION_STATUSES = [
  "scheduled",
  "completed",
  "cancelled",
] as const;

export type ConsultationStatus = (typeof CONSULTATION_STATUSES)[number];

export const LIST_STATUS_FILTERS = ["all", ...CONSULTATION_STATUSES] as const;
export type ListStatusFilter = (typeof LIST_STATUS_FILTERS)[number];

export const SORT_ORDERS = ["asc", "desc"] as const;
export type SortOrder = (typeof SORT_ORDERS)[number];

export const uuidParamSchema = z.uuid("Invalid consultation ID.");

const futureIsoDatetimeSchema = z.iso
  .datetime({ offset: true, error: "Please provide a valid date and time." })
  .refine(
    (value) => Date.parse(value) > Date.now(),
    "Consultation date and time must be in the future.",
  );

export const createConsultationSchema = z.object({
  firstName: z
    .string()
    .trim()
    .min(1, "First name is required.")
    .max(100, "First name must be 100 characters or fewer."),
  lastName: z
    .string()
    .trim()
    .min(1, "Last name is required.")
    .max(100, "Last name must be 100 characters or fewer."),
  reason: z
    .string()
    .trim()
    .min(1, "Reason for consultation is required.")
    .max(1000, "Reason must be 1000 characters or fewer."),
  scheduledAt: futureIsoDatetimeSchema,
});

export const rescheduleConsultationSchema = z.object({
  scheduledAt: futureIsoDatetimeSchema,
});

export const completionSchema = z.object({
  completed: z.boolean(),
});

export const studentListQuerySchema = z
  .object({
    status: z.enum(LIST_STATUS_FILTERS).default("all"),
    sort: z.enum(SORT_ORDERS).default("desc"),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(10),
    from: z.iso
      .datetime({ offset: true, error: "Invalid start date." })
      .optional(),
    to: z.iso
      .datetime({ offset: true, error: "Invalid end date." })
      .optional(),
  })
  .refine(
    (data) => !data.from || !data.to || Date.parse(data.from) <= Date.parse(data.to),
    {
      message: "Start date must be on or before end date.",
      path: ["to"],
    },
  );

export const adminListQuerySchema = z.object({
  search: z.string().trim().max(100).default(""),
  status: z.enum(LIST_STATUS_FILTERS).default("all"),
  sort: z.enum(SORT_ORDERS).default("desc"),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type CreateConsultationInput = z.infer<typeof createConsultationSchema>;
export type RescheduleConsultationInput = z.infer<
  typeof rescheduleConsultationSchema
>;
export type CompletionInput = z.infer<typeof completionSchema>;
export type StudentListQuery = z.infer<typeof studentListQuerySchema>;
export type AdminListQuery = z.infer<typeof adminListQuerySchema>;

export function toFieldErrors(error: z.ZodError): FieldErrors {
  return z.flattenError(error).fieldErrors as FieldErrors;
}
