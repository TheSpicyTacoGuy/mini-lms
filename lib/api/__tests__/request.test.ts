import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { parseJsonBody, verifyMutatingOrigin } from "@/lib/api/request";

describe("API request security helpers", () => {
  it("blocks cross-site Sec-Fetch-Site mutations with 403", () => {
    const req = new NextRequest("http://localhost:3000/api/consultations", {
      method: "POST",
      headers: { "sec-fetch-site": "cross-site" },
    });

    const result = verifyMutatingOrigin(req);
    expect(result?.status).toBe(403);
  });

  it("blocks mismatched Origin headers with 403", () => {
    const req = new NextRequest("http://localhost:3000/api/consultations", {
      method: "POST",
      headers: {
        "sec-fetch-site": "same-origin",
        origin: "https://evil.example",
      },
    });

    const result = verifyMutatingOrigin(req);
    expect(result?.status).toBe(403);
  });

  it("allows matching same-origin and non-browser curl requests", () => {
    const sameOriginReq = new NextRequest(
      "http://localhost:3000/api/consultations",
      {
        method: "POST",
        headers: {
          "sec-fetch-site": "same-origin",
          origin: "http://localhost:3000",
        },
      },
    );
    expect(verifyMutatingOrigin(sameOriginReq)).toBeNull();

    const curlReq = new NextRequest("http://localhost:3000/api/consultations", {
      method: "POST",
    });
    expect(verifyMutatingOrigin(curlReq)).toBeNull();
  });

  it("rejects non-JSON content-type and malformed JSON with 400", async () => {
    const wrongType = new NextRequest("http://localhost:3000/api/consultations", {
      method: "POST",
      headers: { "content-type": "text/plain" },
      body: "hello",
    });
    const wrongTypeResult = await parseJsonBody(wrongType);
    expect("errorResponse" in wrongTypeResult).toBe(true);
    if ("errorResponse" in wrongTypeResult) {
      expect(wrongTypeResult.errorResponse.status).toBe(400);
    }

    const badJson = new NextRequest("http://localhost:3000/api/consultations", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{bad json",
    });
    const badJsonResult = await parseJsonBody(badJson);
    expect("errorResponse" in badJsonResult).toBe(true);
    if ("errorResponse" in badJsonResult) {
      expect(badJsonResult.errorResponse.status).toBe(400);
    }
  });
});
