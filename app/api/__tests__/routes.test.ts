import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { jsonError } from "@/lib/api/responses";

const requireUserMock = vi.fn();
const requireAdminMock = vi.fn();

vi.mock("@/lib/auth/guards", () => ({
  requireUser: () => requireUserMock(),
  requireAdmin: () => requireAdminMock(),
}));

import { GET as getAdminConsultations } from "@/app/api/admin/consultations/route";
import { POST as cancelConsultationRoute } from "@/app/api/consultations/[id]/cancel/route";
import { GET as getConsultationsIcs } from "@/app/api/consultations/ics/route";
import { GET as getMe } from "@/app/api/me/route";

describe("API route authorisation and parameter guards", () => {
  beforeEach(() => {
    requireUserMock.mockReset();
    requireAdminMock.mockReset();
  });

  it("returns 401 with no-store header when unauthenticated on /api/me", async () => {
    requireUserMock.mockResolvedValue({
      errorResponse: jsonError(401, "UNAUTHORIZED", "Authentication is required."),
    });

    const response = await getMe();
    expect(response.status).toBe(401);
    expect(response.headers.get("cache-control")).toContain("no-store");
  });

  it("returns 403 when a student calls /api/admin/consultations", async () => {
    requireAdminMock.mockResolvedValue({
      errorResponse: jsonError(403, "FORBIDDEN", "Administrator access is required."),
    });

    const req = new NextRequest("http://localhost:3000/api/admin/consultations");
    const response = await getAdminConsultations(req);
    expect(response.status).toBe(403);
    const body = await response.json();
    expect(body.error.code).toBe("FORBIDDEN");
  });

  it("returns 400 when consultation ID param is not a valid UUID", async () => {
    requireUserMock.mockResolvedValue({
      auth: {
        supabase: {},
        user: { id: "11111111-1111-4111-8111-111111111111" },
        role: "student",
      },
    });

    const req = new NextRequest(
      "http://localhost:3000/api/consultations/not-a-uuid/cancel",
      { method: "POST" },
    );
    const response = await cancelConsultationRoute(req, {
      params: Promise.resolve({ id: "not-a-uuid" }),
    });
    expect(response.status).toBe(400);
    const body = await response.json();
    expect(body.error.code).toBe("BAD_REQUEST");
  });

  it("rejects unauthenticated and invalid-UUID requests to /api/consultations/ics", async () => {
    requireUserMock.mockResolvedValueOnce({
      errorResponse: jsonError(401, "UNAUTHORIZED", "Authentication is required."),
    });
    const unauthRes = await getConsultationsIcs(
      new NextRequest("http://localhost:3000/api/consultations/ics"),
    );
    expect(unauthRes.status).toBe(401);

    requireUserMock.mockResolvedValueOnce({
      auth: {
        supabase: {},
        user: { id: "11111111-1111-4111-8111-111111111111" },
        role: "student",
      },
    });
    const badIdRes = await getConsultationsIcs(
      new NextRequest("http://localhost:3000/api/consultations/ics?id=bad-id"),
    );
    expect(badIdRes.status).toBe(400);
  });
});
