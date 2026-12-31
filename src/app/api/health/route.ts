import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export function GET() {
  const hasSupabaseUrl = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const hasSupabaseKey = Boolean(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);

  if (!hasSupabaseUrl || !hasSupabaseKey) {
    return NextResponse.json(
      { status: "degraded", service: "brainstorm-next" },
      { status: 503 }
    );
  }

  return NextResponse.json({
    status: "ok",
    service: "brainstorm-next",
    timestamp: new Date().toISOString(),
  });
}
