import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase-server";

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, { params }: Params) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  const { data, error } = await supabase
    .from("brainstorms")
    .select(`*, nodes(*), edges(*)`)
    .eq("id", id)
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 404 });

  if (!data.is_public && data.user_id !== user?.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  return NextResponse.json(data);
}

export async function PATCH(req: NextRequest, { params }: Params) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();

  if (body.nodes !== undefined) {
    await supabase.from("nodes").delete().eq("storm_id", id);
    if (body.nodes.length > 0) {
      await supabase.from("nodes").insert(
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        body.nodes.map((n: any) => ({
          id: n.id,
          storm_id: id,
          label: n.label,
          type: n.type,
          x: n.x,
          y: n.y,
          parent_id: n.parent_id ?? null,
          comments: n.comments ?? [],
          data: n.data ?? {},
        }))
      );
    }
  }

  if (body.edges !== undefined) {
    await supabase.from("edges").delete().eq("storm_id", id);
    if (body.edges.length > 0) {
      await supabase.from("edges").insert(
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        body.edges.map((e: any) => ({
          id: e.id,
          storm_id: id,
          from_node: e.from,
          to_node: e.to,
          strength: e.strength ?? 1,
          dashed: e.dashed ?? false,
        }))
      );
    }
  }

  const patch: Record<string, unknown> = {};
  if (body.title !== undefined) patch.title = body.title;
  if (body.is_public !== undefined) patch.is_public = body.is_public;
  if (body.answers !== undefined) patch.answers = body.answers;
  patch.updated_at = new Date().toISOString();

  const { data, error } = await supabase
    .from("brainstorms")
    .update(patch)
    .eq("id", id)
    .eq("user_id", user.id)
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data);
}

export async function DELETE(_req: NextRequest, { params }: Params) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { error } = await supabase
    .from("brainstorms")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return new NextResponse(null, { status: 204 });
}
