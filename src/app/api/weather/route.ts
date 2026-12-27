import { NextRequest, NextResponse } from "next/server";
import { MARKAPUR_MANDALS } from "@/lib/markapur-data";

function describeWeatherCode(code?: number): { en: string; te: string } {
  if (typeof code !== "number") return { en: "Clear", te: "నిర్మలం" };
  if (code === 0) return { en: "Clear sky", te: "నిర్మల ఆకాశం" };
  if (code <= 3) return { en: "Partly cloudy", te: "పాక్షిక మేఘావృతం" };
  if (code <= 48) return { en: "Foggy", te: "పొగమంచు" };
  if (code <= 67) return { en: "Rain", te: "వర్షం" };
  if (code <= 77) return { en: "Showers", te: "జల్లులు" };
  if (code <= 82) return { en: "Heavy showers", te: "భారీ జల్లులు" };
  if (code >= 95) return { en: "Thunderstorm", te: "ఉరుములతో వర్షం" };
  return { en: "Cloudy", te: "మేఘావృతం" };
}

// Server-side hourly cached weather endpoint (100% free Open-Meteo, zero API key)
export async function GET(req: NextRequest) {
  const mandalId = req.nextUrl.searchParams.get("mandal") || "markapuram";
  const mandal = MARKAPUR_MANDALS.find((m) => m.id === mandalId) || MARKAPUR_MANDALS[0];

  try {
    const url =
      `https://api.open-meteo.com/v1/forecast?latitude=${mandal.lat}&longitude=${mandal.lng}` +
      `&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code` +
      `&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max` +
      `&forecast_days=1&timezone=Asia%2FKolkata`;
    const res = await fetch(url, { signal: AbortSignal.timeout(5000), next: { revalidate: 3600 } });
    if (!res.ok) throw new Error("Weather upstream failed");
    const data = await res.json();
    if (!Number.isFinite(data?.current?.temperature_2m)) throw new Error();

    const maxTemp = Number.isFinite(data?.daily?.temperature_2m_max?.[0]) ? data.daily.temperature_2m_max[0] : null;
    const minTemp = Number.isFinite(data?.daily?.temperature_2m_min?.[0]) ? data.daily.temperature_2m_min[0] : null;
    const rainChance = Number.isFinite(data?.daily?.precipitation_probability_max?.[0])
      ? data.daily.precipitation_probability_max[0]
      : null;
    const desc = describeWeatherCode(data?.current?.weather_code);

    const alert =
      rainChance !== null && rainChance >= 60
        ? { en: `Rain alert: ${rainChance}% chance today`, te: `వర్ష హెచ్చరిక: ఈరోజు ${rainChance}% అవకాశం` }
        : maxTemp !== null && maxTemp >= 40
          ? { en: `Heat alert: High ${Math.round(maxTemp)}°C`, te: `ఎండ హెచ్చరిక: గరిష్ఠం ${Math.round(maxTemp)}°సె.` }
          : null;

    return NextResponse.json(
      {
        mandal: mandal.nameEn,
        temperature_c: data.current.temperature_2m,
        wind_kmh: data?.current?.wind_speed_10m ?? null,
        humidity_pct: data?.current?.relative_humidity_2m ?? null,
        max_c: maxTemp,
        min_c: minTemp,
        rain_chance_pct: rainChance,
        condition_en: desc.en,
        condition_te: desc.te,
        alert_en: alert?.en ?? null,
        alert_te: alert?.te ?? null,
        source: "Open-Meteo",
      },
      { headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=600" } },
    );
  } catch {
    return NextResponse.json({ ok: false, error: "Weather unavailable" }, { status: 503 });
  }
}
