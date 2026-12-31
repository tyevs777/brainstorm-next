import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase-server";

export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return NextResponse.json({ error: "Request body must be an object." }, { status: 400 });
  }
  const input = body as Record<string, unknown>;
  const stormId = typeof input.stormId === "string" ? input.stormId : "";
  const email = typeof input.email === "string" ? input.email.trim().toLowerCase() : "";
  const role = input.role === "viewer" ? "viewer" : "editor";
  if (!stormId || !email || !email.includes("@")) {
    return NextResponse.json({ error: "A storm ID and valid email are required." }, { status: 400 });
  }

  const { data: owner } = await supabase
    .from("brainstorms")
    .select("id")
    .eq("id", stormId)
    .eq("user_id", auth.user.id)
    .maybeSingle();
  if (!owner) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { data, error } = await supabase
    .from("brainstorm_invitations")
    .insert({
      storm_id: stormId,
      invited_email: email,
      role,
      created_by: auth.user.id,
    })
    .select("id,token,invited_email,role,expires_at")
    .single();
  if (error) {
    return NextResponse.json({ error: "Unable to create the invitation." }, { status: 500 });
  }
  return NextResponse.json(data, { status: 201 });
}
