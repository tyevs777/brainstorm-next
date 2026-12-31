import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase-server";

type Params = { params: Promise<{ token: string }> };

export async function POST(_req: NextRequest, { params }: Params) {
  const { token } = await params;
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user?.email) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: invitation, error: lookupError } = await supabase
    .from("brainstorm_invitations")
    .select("id,storm_id,invited_email,role,accepted_at,expires_at")
    .eq("token", token)
    .maybeSingle();
  if (lookupError) {
    return NextResponse.json({ error: "Unable to load the invitation." }, { status: 500 });
  }
  if (!invitation || invitation.accepted_at) {
    return NextResponse.json({ error: "Invitation is invalid or already accepted." }, { status: 404 });
  }
  if (new Date(invitation.expires_at).getTime() <= Date.now()) {
    return NextResponse.json({ error: "Invitation has expired." }, { status: 410 });
  }
  if (invitation.invited_email.toLowerCase() !== auth.user.email.toLowerCase()) {
    return NextResponse.json({ error: "This invitation belongs to another email." }, { status: 403 });
  }

  const { error: memberError } = await supabase
    .from("brainstorm_members")
    .upsert(
      { storm_id: invitation.storm_id, user_id: auth.user.id, role: invitation.role },
      { onConflict: "storm_id,user_id" }
    );
  if (memberError) {
    return NextResponse.json({ error: "Unable to accept the invitation." }, { status: 500 });
  }

  const { error: acceptError } = await supabase
    .from("brainstorm_invitations")
    .update({ accepted_at: new Date().toISOString() })
    .eq("id", invitation.id);
  if (acceptError) {
    return NextResponse.json({ error: "Unable to finish accepting the invitation." }, { status: 500 });
  }

  return NextResponse.json({ stormId: invitation.storm_id, role: invitation.role });
}
