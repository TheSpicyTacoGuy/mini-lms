"use client";

import { useEffect, useState } from "react";
import {
  ApiClientError,
  rescheduleConsultationApi,
} from "@/lib/consultations/api-client";
import {
  getBrowserTimeZone,
  getMinLocalDateTimeInput,
  localInputToUtcIso,
  utcIsoToLocalInput,
} from "@/lib/consultations/formatters";
import { rescheduleConsultationSchema } from "@/lib/consultations/schemas";
import { type ConsultationRecord } from "@/types/consultations";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ModalDialog } from "@/components/ui/modal-dialog";

interface RescheduleDialogProps {
  consultation: ConsultationRecord | null;
  onClose: () => void;
  onRescheduled: (updated: ConsultationRecord) => void;
}

export function RescheduleDialog({
  consultation,
  onClose,
  onRescheduled,
}: RescheduleDialogProps) {
  const [scheduledLocal, setScheduledLocal] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const timeZone = getBrowserTimeZone();

  useEffect(() => {
    if (consultation) {
      setScheduledLocal(utcIsoToLocalInput(consultation.scheduledAt));
      setError(null);
    }
  }, [consultation]);

  const handleClose = () => {
    if (isSubmitting) return;
    setError(null);
    onClose();
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!consultation) return;
    setError(null);

    const utcIso = localInputToUtcIso(scheduledLocal) ?? "";
    const parsed = rescheduleConsultationSchema.safeParse({ scheduledAt: utcIso });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Please select a future date and time.");
      return;
    }

    setIsSubmitting(true);
    try {
      const updated = await rescheduleConsultationApi(
        consultation.id,
        parsed.data.scheduledAt,
      );
      onRescheduled(updated);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError("Unable to reschedule consultation. Please try again.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <ModalDialog
      open={Boolean(consultation)}
      onClose={handleClose}
      title="Reschedule consultation"
      description={
        consultation
          ? `Choose a new future date and time for ${consultation.firstName} ${consultation.lastName}.`
          : undefined
      }
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="reschedule-datetime">
            New date and time <span aria-hidden="true">*</span>
          </Label>
          <p id="reschedule-hint" className="text-xs text-muted-foreground">
            Entered in your local time zone ({timeZone}).
          </p>
          <Input
            id="reschedule-datetime"
            name="scheduledAt"
            type="datetime-local"
            required
            min={getMinLocalDateTimeInput()}
            value={scheduledLocal}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? "reschedule-hint reschedule-err" : "reschedule-hint"}
            onChange={(e) => {
              setScheduledLocal(e.target.value);
              if (error) setError(null);
            }}
            className="min-h-[44px]"
          />
        </div>

        {error ? (
          <p
            id="reschedule-err"
            role="alert"
            className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive"
          >
            {error}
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
            {isSubmitting ? "Saving..." : "Save new time"}
          </Button>
        </div>
      </form>
    </ModalDialog>
  );
}
