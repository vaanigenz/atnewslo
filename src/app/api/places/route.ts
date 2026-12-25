import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { requireEditorOrAdmin } from "@/lib/security";
import { MARKAPUR_MANDALS } from "@/lib/markapur-data";
import { z } from "zod";
const fail = () =>
  NextResponse.json({ ok: false, error: "Location directory unavailable." }, { status: 503 });
export async function GET() {
  const db = getSupabaseAdmin();
  if (!db) return fail();
  const items = [];
  for (let start = 0; ; start += 500) {
    const { data, error } = await db
      .from("reader_places")
      .select("id,mandal_id,name_en,name_te,pin")
      .order("name_en")
      .order("id")
      .range(start, start + 499);
    if (error) return fail();
    for (const p of data) {
      const m = MARKAPUR_MANDALS.find((m) => m.id === p.mandal_id);
      if (m)
        items.push({
          placeId: p.id,
          pincode: p.pin,
          villageEn: p.name_en,
          villageTe: p.name_te,
          mandalId: m.id,
          mandalEn: m.nameEn,
          mandalTe: m.nameTe,
          districtEn: "Markapur",
        });
    }
    if (data.length < 500) break;
  }
  return NextResponse.json({ ok: true, items });
}
export async function POST(req: NextRequest) {
  const denied = await requireEditorOrAdmin(req);
  if (denied) return denied;
  const parsed = z
    .object({
      mandal_id: z.string().refine((v) => MARKAPUR_MANDALS.some((m) => m.id === v)),
      name_en: z.string().trim().min(2).max(90),
      name_te: z.string().trim().min(2).max(100),
      pin: z.string().regex(/^[1-9][0-9]{5}$/),
    })
    .safeParse(await req.json().catch(() => null));
  if (!parsed.success)
    return NextResponse.json({ ok: false, error: "Check place names and six-digit PIN." }, { status: 400 });
  const db = getSupabaseAdmin();
  if (!db) return fail();
  const { error } = await db.from("reader_places").upsert(parsed.data, { onConflict: "mandal_id,name_en" });
  return error ? fail() : NextResponse.json({ ok: true });
}
