import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase-server";
import { logApiError } from "@/lib/server-logging";

type Params = { params: Promise<{ id: string }> };

type JsonObject = Record<string, unknown>;

function isObject(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isUuid(value: unknown): value is string {
  return typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

function isNode(value: unknown): value is JsonObject & {
  id: string;
  label: string;
  type: string;
  x: number;
  y: number;
} {
  if (!isObject(value)) return false;
  return isUuid(value.id) &&
    typeof value.label === "string" &&
    value.label.trim().length > 0 &&
    ["core", "feature", "audience", "fork", "note"].includes(String(value.type)) &&
    typeof value.x === "number" && Number.isFinite(value.x) &&
    typeof value.y === "number" && Number.isFinite(value.y) &&
    (value.parent_id === undefined || value.parent_id === null || isUuid(value.parent_id)) &&
    (value.comments === undefined ||
      (Array.isArray(value.comments) && value.comments.every((comment) => typeof comment === "string"))) &&
    (value.data === undefined || isObject(value.data));
}

function isEdge(value: unknown): value is JsonObject & {
  id: string;
  from: string;
  to: string;
} {
  if (!isObject(value)) return false;
  return isUuid(value.id) &&
    isUuid(value.from) &&
    isUuid(value.to) &&
    (value.strength === undefined ||
      (typeof value.strength === "number" && Number.isFinite(value.strength))) &&
    (value.dashed === undefined || typeof value.dashed === "boolean");
}

export async function GET(_req: NextRequest, { params }: Params) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  const { data, error } = await supabase
    .from("brainstorms")
    .select(`*, nodes(*), edges(*)`)
    .eq("id", id)
    .single();

  if (error) {
    logApiError("brainstorms.get", error);
    return NextResponse.json({ error: "Brainstorm not found." }, { status: 404 });
  }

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

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  if (!isObject(body)) {
    return NextResponse.json({ error: "Request body must be an object." }, { status: 400 });
  }
  if ("title" in body && (typeof body.title !== "string" || !body.title.trim())) {
    return NextResponse.json({ error: "A title is required." }, { status: 400 });
  }
  if ("is_public" in body && typeof body.is_public !== "boolean") {
    return NextResponse.json({ error: "is_public must be a boolean." }, { status: 400 });
  }
  if ("answers" in body && !isObject(body.answers)) {
    return NextResponse.json({ error: "Answers must be an object." }, { status: 400 });
  }
  if ("expected_version" in body &&
      (!Number.isInteger(body.expected_version) || (body.expected_version as number) < 1)) {
    return NextResponse.json({ error: "expected_version must be a positive integer." }, { status: 400 });
  }

  const hasNodes = "nodes" in body;
  const hasEdges = "edges" in body;
  if (hasNodes !== hasEdges) {
    return NextResponse.json({ error: "Nodes and edges must be updated together." }, { status: 400 });
  }
  if (hasNodes) {
    if (!Array.isArray(body.nodes) || !body.nodes.every(isNode)) {
      return NextResponse.json({ error: "Nodes contain invalid data." }, { status: 400 });
    }
    if (!Array.isArray(body.edges) || !body.edges.every(isEdge)) {
      return NextResponse.json({ error: "Edges contain invalid data." }, { status: 400 });
    }
    const nodeIds = new Set(body.nodes.map((node) => node.id));
    if (nodeIds.size !== body.nodes.length) {
      return NextResponse.json({ error: "Node IDs must be unique." }, { status: 400 });
    }
    const edgeIds = new Set(body.edges.map((edge) => edge.id));
    if (edgeIds.size !== body.edges.length) {
      return NextResponse.json({ error: "Edge IDs must be unique." }, { status: 400 });
    }
    if (body.nodes.some((node) =>
          typeof node.parent_id === "string" && !nodeIds.has(node.parent_id)) ||
        body.edges.some((edge) => !nodeIds.has(edge.from) || !nodeIds.has(edge.to))) {
      return NextResponse.json({ error: "Graph references must point to nodes in the same brainstorm." }, { status: 400 });
    }
  }

  const { data: owner, error: ownerError } = await supabase
    .from("brainstorms")
    .select("id")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (ownerError) {
    logApiError("brainstorms.patch.owner", ownerError);
    return NextResponse.json({ error: "Unable to verify brainstorm ownership." }, { status: 500 });
  }
  if (!owner) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { data, error } = await supabase
    .rpc("patch_brainstorm", { p_id: id, p_patch: body })
    .single();

  if (error) {
    const status = error.code === "42501" ? 403 :
      error.code === "P0002" ? 409 :
      ["22023", "22P02", "23503", "23505", "23514"].includes(error.code ?? "") ? 400 : 500;
    if (status === 500) logApiError("brainstorms.patch", error);
    return NextResponse.json({
      error: status === 400 ? "Graph update contains invalid data." :
        status === 403 ? "Forbidden" :
        status === 409 ? "This brainstorm changed in another session. Reload before saving." :
        "Unable to save the brainstorm.",
    }, { status });
  }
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

  if (error) {
    logApiError("brainstorms.delete", error);
    return NextResponse.json({ error: "Unable to delete the brainstorm." }, { status: 500 });
  }
  return new NextResponse(null, { status: 204 });
}
