import { NextResponse } from "next/server";

export type ApiErrorCode =
  | "BAD_REQUEST"
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT"
  | "VALIDATION_ERROR"
  | "INTERNAL_ERROR";

export type FieldErrors = Record<string, string[] | undefined>;

export interface ApiErrorPayload {
  error: {
    code: ApiErrorCode;
    message: string;
    fieldErrors?: FieldErrors;
  };
}

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, max-age=0",
} as const;

export function jsonOk<T>(data: T, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: NO_STORE_HEADERS,
  });
}

export function jsonError(
  status: number,
  code: ApiErrorCode,
  message: string,
  fieldErrors?: FieldErrors,
) {
  const body: ApiErrorPayload = {
    error: fieldErrors ? { code, message, fieldErrors } : { code, message },
  };

  return NextResponse.json(body, {
    status,
    headers: NO_STORE_HEADERS,
  });
}
