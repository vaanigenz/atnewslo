import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";

// Daily cron endpoint: keeps Supabase Free awake + placeholder for official PIB/AP I&PR RSS sync
export async function GET(req: NextRequest) {
  const auth = req.headers.get("authorization");
  if (!process.env.CRON_SECRET || auth !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const admin = getSupabaseAdmin();
  let dbPing = "skipped (keys not set)";
  if (admin) {
    const { error } = await admin.from("districts").select("id").limit(1);
    dbPing = error ? `error: ${error.message}` : "ok";
  }

  return NextResponse.json({
    ok: true,
    timestamp: new Date().toISOString(),
    supabase_keep_alive: dbPing,
    note: "Plug verified PIB / AP I&PR / Agmarknet connectors here."
  });
}
