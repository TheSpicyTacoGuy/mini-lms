import { type NextRequest } from "next/server";
import { verifyMutatingOrigin } from "@/lib/api/request";
import { jsonOk } from "@/lib/api/responses";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: NextRequest) {
  const originError = verifyMutatingOrigin(request);
  if (originError) return originError;

  const supabase = await createClient();
  // The server client clears the auth cookies here, so the browser never has to
  // race a page navigation against the Supabase logout request.
  await supabase.auth.signOut();

  return jsonOk({ ok: true });
}
