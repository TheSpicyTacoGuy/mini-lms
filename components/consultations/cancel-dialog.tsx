"use client";

import { useState } from "react";
import {
  ApiClientError,
  cancelConsultationApi,
} from "@/lib/consultations/api-client";
import { formatConsultationDateTime } from "@/lib/consultations/formatters";
import { type ConsultationRecord } from "@/types/consultations";
import { Button } from "@/components/ui/button";
import { ModalDialog } from "@/components/ui/modal-dialog";

interface CancelDialogProps {
  consultation: ConsultationRecord | null;
  onClose: () => void;
  onCancelled: (updated: ConsultationRecord) => void;
}

export function CancelDialog({
  consultation,
  onClose,
  onCancelled,
}: CancelDialogProps) {
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleClose = () => {
    if (isSubmitting) return;
    setError(null);
    onClose();
  };

  const handleConfirmCancel = async () => {
    if (!consultation) return;
    setError(null);
    setIsSubmitting(true);

    try {
      const updated = await cancelConsultationApi(consultation.id);
      onCancelled(updated);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError("Unable to cancel consultation. Please try again.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <ModalDialog
      open={Boolean(consultation)}
      onClose={handleClose}
      title="Cancel consultation?"
      description="This action cannot be undone. Cancelled bookings remain visible in your history."
    >
      {consultation ? (
        <div className="space-y-4">
          <div className="rounded-md border bg-muted/40 p-3 text-sm">
            <p className="font-medium text-foreground">
              {consultation.firstName} {consultation.lastName}
            </p>
            <p className="mt-1 text-muted-foreground">
              {formatConsultationDateTime(consultation.scheduledAt)}
            </p>
          </div>

          {error ? (
            <p
              role="alert"
              className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              {error}
            </p>
          ) : null}

          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="destructive"
              onClick={handleConfirmCancel}
              disabled={isSubmitting}
              className="min-h-[44px]"
            >
              {isSubmitting ? "Cancelling..." : "Cancel booking"}
            </Button>
            <Button
              type="button"
              variant="outline"
              autoFocus
              onClick={handleClose}
              disabled={isSubmitting}
              className="min-h-[44px]"
            >
              Keep consultation
            </Button>
          </div>
        </div>
      ) : null}
    </ModalDialog>
  );
}
