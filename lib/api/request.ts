import { type NextRequest } from "next/server";
import { jsonError } from "./responses";

/**
 * Blocks cross-site browser mutations via Origin / Sec-Fetch-Site checks
 * without rejecting legitimate curl/CLI requests that omit browser headers.
 */
export function verifyMutatingOrigin(request: NextRequest) {
  const secFetchSite = request.headers.get("sec-fetch-site");
  if (secFetchSite && secFetchSite !== "same-origin" && secFetchSite !== "none") {
    return jsonError(403, "FORBIDDEN", "Cross-site requests are not permitted.");
  }

  const origin = request.headers.get("origin");
  if (origin) {
    const expectedOrigin = request.nextUrl.origin;
    if (origin !== expectedOrigin) {
      return jsonError(403, "FORBIDDEN", "Origin mismatch.");
    }
  }

  return null;
}

export async function parseJsonBody(
  request: NextRequest,
): Promise<{ data: unknown } | { errorResponse: ReturnType<typeof jsonError> }> {
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().includes("application/json")) {
    return {
      errorResponse: jsonError(
        400,
        "BAD_REQUEST",
        "Content-Type must be application/json.",
      ),
    };
  }

  try {
    const data: unknown = await request.json();
    return { data };
  } catch {
    return {
      errorResponse: jsonError(400, "BAD_REQUEST", "Invalid JSON payload."),
    };
  }
}
