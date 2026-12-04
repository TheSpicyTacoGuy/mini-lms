"use client";

import { useEffect, useState } from "react";
import { type FieldErrors } from "@/lib/api/responses";
import {
  ApiClientError,
  bookConsultationApi,
} from "@/lib/consultations/api-client";
import {
  getBrowserTimeZone,
  getMinLocalDateTimeInput,
  localInputToUtcIso,
} from "@/lib/consultations/formatters";
import { createConsultationSchema, toFieldErrors } from "@/lib/consultations/schemas";
import { type ConsultationRecord } from "@/types/consultations";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { Textarea } from "@/components/ui/textarea";

interface BookConsultationDialogProps {
  open: boolean;
  defaultScheduledLocal?: string;
  onClose: () => void;
  onBooked: (created: ConsultationRecord) => void;
}

export function BookConsultationDialog({
  open,
  defaultScheduledLocal,
  onClose,
  onBooked,
}: BookConsultationDialogProps) {
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [reason, setReason] = useState("");
  const [scheduledLocal, setScheduledLocal] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const timeZone = getBrowserTimeZone();

  useEffect(() => {
    if (open) {
      setScheduledLocal(defaultScheduledLocal ?? "");
    }
  }, [open, defaultScheduledLocal]);

  const resetForm = () => {
    setFirstName("");
    setLastName("");
    setReason("");
    setScheduledLocal("");
    setFieldErrors({});
    setFormError(null);
  };

  const handleClose = () => {
    if (isSubmitting) return;
    resetForm();
    onClose();
  };

  const validateSingleField = (field: keyof FieldErrors, value: string) => {
    if (field === "scheduledAt") {
      const utc = localInputToUtcIso(value);
      const parsed = createConsultationSchema.shape.scheduledAt.safeParse(
        utc ?? "",
      );
      setFieldErrors((prev) => ({
        ...prev,
        scheduledAt: parsed.success
          ? undefined
          : parsed.error.issues.map((i) => i.message),
      }));
      return;
    }

    const shape = createConsultationSchema.shape[field as "firstName" | "lastName" | "reason"];
    const parsed = shape.safeParse(value);
    setFieldErrors((prev) => ({
      ...prev,
      [field]: parsed.success
        ? undefined
        : parsed.error.issues.map((i) => i.message),
    }));
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);

    const scheduledUtc = localInputToUtcIso(scheduledLocal) ?? "";
    const parsed = createConsultationSchema.safeParse({
      firstName,
      lastName,
      reason,
      scheduledAt: scheduledUtc,
    });

    if (!parsed.success) {
      setFieldErrors(toFieldErrors(parsed.error));
      return;
    }

    setIsSubmitting(true);
    try {
      const created = await bookConsultationApi(parsed.data);
      resetForm();
      onBooked(created);
    } catch (error) {
      if (error instanceof ApiClientError) {
        if (error.fieldErrors) setFieldErrors(error.fieldErrors);
        setFormError(error.message);
      } else {
        setFormError("Unable to book consultation. Please try again.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <ModalDialog
      open={open}
      onClose={handleClose}
      title="Book consultation"
      description="Enter your details and choose a future date and time."
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="book-first-name">
            First name <span aria-hidden="true">*</span>
          </Label>
          <Input
            id="book-first-name"
            name="firstName"
            autoComplete="given-name"
            required
            maxLength={100}
            value={firstName}
            aria-invalid={Boolean(fieldErrors.firstName?.length)}
            aria-describedby={
              fieldErrors.firstName?.length ? "book-first-name-err" : undefined
            }
            onChange={(e) => {
              setFirstName(e.target.value);
              if (fieldErrors.firstName) {
                setFieldErrors((prev) => ({ ...prev, firstName: undefined }));
              }
            }}
            onBlur={(e) => validateSingleField("firstName", e.target.value)}
            className="min-h-[44px]"
          />
          {fieldErrors.firstName?.[0] ? (
            <p id="book-first-name-err" className="text-xs text-destructive">
              {fieldErrors.firstName[0]}
            </p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="book-last-name">
            Last name <span aria-hidden="true">*</span>
          </Label>
          <Input
            id="book-last-name"
            name="lastName"
            autoComplete="family-name"
            required
            maxLength={100}
            value={lastName}
            aria-invalid={Boolean(fieldErrors.lastName?.length)}
            aria-describedby={
              fieldErrors.lastName?.length ? "book-last-name-err" : undefined
            }
            onChange={(e) => {
              setLastName(e.target.value);
              if (fieldErrors.lastName) {
                setFieldErrors((prev) => ({ ...prev, lastName: undefined }));
              }
            }}
            onBlur={(e) => validateSingleField("lastName", e.target.value)}
            className="min-h-[44px]"
          />
          {fieldErrors.lastName?.[0] ? (
            <p id="book-last-name-err" className="text-xs text-destructive">
              {fieldErrors.lastName[0]}
            </p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="book-reason">
            Reason for consultation <span aria-hidden="true">*</span>
          </Label>
          <p id="book-reason-hint" className="text-xs text-muted-foreground">
            Briefly describe what you would like to cover (up to 1000 characters).
          </p>
          <Textarea
            id="book-reason"
            name="reason"
            required
            maxLength={1000}
            value={reason}
            aria-invalid={Boolean(fieldErrors.reason?.length)}
            aria-describedby={
              fieldErrors.reason?.length
                ? "book-reason-hint book-reason-err"
                : "book-reason-hint"
            }
            onChange={(e) => {
              setReason(e.target.value);
              if (fieldErrors.reason) {
                setFieldErrors((prev) => ({ ...prev, reason: undefined }));
              }
            }}
            onBlur={(e) => validateSingleField("reason", e.target.value)}
          />
          {fieldErrors.reason?.[0] ? (
            <p id="book-reason-err" className="text-xs text-destructive">
              {fieldErrors.reason[0]}
            </p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="book-datetime">
            Date and time <span aria-hidden="true">*</span>
          </Label>
          <p id="book-datetime-hint" className="text-xs text-muted-foreground">
            Entered in your local time zone ({timeZone}).
          </p>
          <Input
            id="book-datetime"
            name="scheduledAt"
            type="datetime-local"
            required
            min={getMinLocalDateTimeInput()}
            value={scheduledLocal}
            aria-invalid={Boolean(fieldErrors.scheduledAt?.length)}
            aria-describedby={
              fieldErrors.scheduledAt?.length
                ? "book-datetime-hint book-datetime-err"
                : "book-datetime-hint"
            }
            onChange={(e) => {
              setScheduledLocal(e.target.value);
              if (fieldErrors.scheduledAt) {
                setFieldErrors((prev) => ({ ...prev, scheduledAt: undefined }));
              }
            }}
            onBlur={(e) => validateSingleField("scheduledAt", e.target.value)}
            className="min-h-[44px]"
          />
          {fieldErrors.scheduledAt?.[0] ? (
            <p id="book-datetime-err" className="text-xs text-destructive">
              {fieldErrors.scheduledAt[0]}
            </p>
          ) : null}
        </div>

        {formError ? (
          <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {formError}
          </p>
        ) : null}

        <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="outline"
            onClick={handleClose}
            disabled={isSubmitting}
            className="min-h-[44px]"
          >
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={isSubmitting}
            className="min-h-[44px]"
          >
            {isSubmitting ? "Booking..." : "Book consultation"}
          </Button>
        </div>
      </form>
    </ModalDialog>
  );
}
