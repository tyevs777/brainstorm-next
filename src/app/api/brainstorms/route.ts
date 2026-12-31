import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase-server";
import { logApiError } from "@/lib/server-logging";

export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data, error } = await supabase
    .from("brainstorms")
    .select(`
      id, title, answers, is_public, created_at, updated_at,
      nodes:nodes(count),
      edges:edges(count)
    `)
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  if (error) {
    logApiError("brainstorms.list", error);
    return NextResponse.json({ error: "Unable to load brainstorms." }, { status: 500 });
  }
  return NextResponse.json(data);
}

export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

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
  const title = typeof input.title === "string" ? input.title.trim() : "";
  const answers =
    input.answers && typeof input.answers === "object" && !Array.isArray(input.answers)
      ? input.answers
      : {};

  if (!title) {
    return NextResponse.json({ error: "A title is required." }, { status: 400 });
  }

  const { data, error } = await supabase
    .from("brainstorms")
    .insert({ user_id: user.id, title, answers })
    .select()
    .single();

  if (error) {
    logApiError("brainstorms.create", error);
    return NextResponse.json({ error: "Unable to create the brainstorm." }, { status: 500 });
  }
  return NextResponse.json(data, { status: 201 });
}
