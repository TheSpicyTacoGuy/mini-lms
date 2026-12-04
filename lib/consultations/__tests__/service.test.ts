import { describe, expect, it, vi } from "vitest";
import { type SupabaseServerClient } from "@/lib/auth/guards";
import {
  listAllConsultations,
  listStudentConsultations,
  parsePostgrestSearchTokens,
} from "@/lib/consultations/service";

describe("parsePostgrestSearchTokens", () => {
  it("splits full names into separate search tokens capped at 4", () => {
    expect(parsePostgrestSearchTokens("  Maya   Lin  ")).toEqual([
      "Maya",
      "Lin",
    ]);
    expect(parsePostgrestSearchTokens("one two three four five")).toEqual([
      "one",
      "two",
      "three",
      "four",
    ]);
  });

  it("strips PostgREST delimiters and escapes SQL and PostgREST wildcards", () => {
    expect(parsePostgrestSearchTokens("*")).toEqual(["\\*"]);
    expect(parsePostgrestSearchTokens("100%_test\\path")).toEqual([
      "100\\%\\_test\\\\path",
    ]);
    expect(parsePostgrestSearchTokens("(Maya,Lin)")).toEqual(["Maya", "Lin"]);
    expect(parsePostgrestSearchTokens("(),")).toEqual([]);
  });
});

function createChainableQuery(result: {
  data: unknown;
  count: number | null;
  error: { code?: string; message: string } | null;
}) {
  const chain: Record<string, unknown> = {};
  const methods = ["select", "eq", "gte", "lte", "order", "range", "or"];
  for (const method of methods) {
    chain[method] = vi.fn(() => chain);
  }
  chain.then = (resolve: (value: typeof result) => unknown) =>
    Promise.resolve(result).then(resolve);
  return chain;
}

describe("out-of-range pagination (PostgREST PGRST103)", () => {
  it("returns an empty page instead of 500 for student lists past the last page", async () => {
    const responses = [
      createChainableQuery({
        data: null,
        count: null,
        error: { code: "PGRST103", message: "Requested range not satisfiable" },
      }),
      createChainableQuery({ data: null, count: 1, error: null }),
      createChainableQuery({ data: null, count: 1, error: null }),
      createChainableQuery({ data: null, count: 1, error: null }),
    ];
    let call = 0;
    const supabase = {
      from: vi.fn(() => responses[call++]),
    } as unknown as SupabaseServerClient;

    const result = await listStudentConsultations(
      supabase,
      "11111111-1111-4111-8111-111111111111",
      { status: "all", sort: "desc", page: 99, limit: 10 },
    );

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.items).toEqual([]);
      expect(result.data.pagination).toEqual({
        page: 99,
        limit: 10,
        total: 3,
        totalPages: 1,
      });
      expect(result.data.counts).toEqual({
        total: 3,
        scheduled: 1,
        completed: 1,
        cancelled: 1,
      });
    }
  });

  it("returns an empty page instead of 500 for admin lists past the last page", async () => {
    const responses = [
      createChainableQuery({
        data: null,
        count: null,
        error: { code: "PGRST103", message: "Requested range not satisfiable" },
      }),
      createChainableQuery({ data: null, count: 5, error: null }),
    ];
    let call = 0;
    const supabase = {
      from: vi.fn(() => responses[call++]),
    } as unknown as SupabaseServerClient;

    const result = await listAllConsultations(supabase, {
      search: "Maya Lin",
      status: "all",
      sort: "desc",
      page: 5,
      limit: 20,
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.items).toEqual([]);
      expect(result.data.pagination).toEqual({
        page: 5,
        limit: 20,
        total: 5,
        totalPages: 1,
      });
    }
  });
});
