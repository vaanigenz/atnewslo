import { NextRequest, NextResponse } from "next/server";
import { MARKAPUR_MANDALS } from "@/lib/markapur-data";

// Server-side hourly cached weather endpoint (never calls external API per user!)
export async function GET(req: NextRequest) {
  const mandalId = req.nextUrl.searchParams.get("mandal") || "markapuram";
  const mandal = MARKAPUR_MANDALS.find((m) => m.id === mandalId) || MARKAPUR_MANDALS[0];

  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${mandal.lat}&longitude=${mandal.lng}&current=temperature_2m,wind_speed_10m`;
    const res = await fetch(url, { next: { revalidate: 3600 } });
    if (!res.ok) throw new Error("Weather upstream failed");
    const data = await res.json();
    if (!Number.isFinite(data?.current?.temperature_2m)) throw new Error();
    return NextResponse.json(
      {
        mandal: mandal.nameEn,
        temperature_c: data?.current?.temperature_2m,
        wind_kmh: data?.current?.wind_speed_10m ?? null,
        source: "Open-Meteo (use IMD public bulletins or commercial license for ad-monetized scale)"
      },
      { headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=600" } }
    );
  } catch {
    return NextResponse.json({ok:false,error:"Weather unavailable"},{status:503});
  }
}
