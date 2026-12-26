import type { Mandal } from "./types";

export const MARKAPUR_MANDALS: Mandal[] = [
  // Markapuram Revenue Division (15)
  { id: "markapuram", divisionId: "markapuram-div", nameEn: "Markapuram", nameTe: "మార్కాపురం", lat: 15.7351, lng: 79.2704 },
  { id: "giddalur", divisionId: "markapuram-div", nameEn: "Giddalur", nameTe: "గిద్దలూరు", lat: 15.377, lng: 78.9265 },
  { id: "bestavaripeta", divisionId: "markapuram-div", nameEn: "Bestavaripeta", nameTe: "బేస్తవారిపేట", lat: 15.568, lng: 79.1042 },
  { id: "racherla", divisionId: "markapuram-div", nameEn: "Racherla", nameTe: "రాచర్ల", lat: 15.4694, lng: 78.9636 },
  { id: "komarolu", divisionId: "markapuram-div", nameEn: "Komarolu", nameTe: "కొమరోలు", lat: 15.2764, lng: 78.9998 },
  { id: "cumbum", divisionId: "markapuram-div", nameEn: "Cumbum", nameTe: "కంభం", lat: 15.5819, lng: 79.1112 },
  { id: "ardhaveedu", divisionId: "markapuram-div", nameEn: "Ardhaveedu", nameTe: "అర్ధవీడు", lat: 15.6114, lng: 79.0279 },
  { id: "yerragondapalem", divisionId: "markapuram-div", nameEn: "Yerragondapalem", nameTe: "యర్రగొండపాలెం", lat: 16.017, lng: 79.31 },
  { id: "pullalacheruvu", divisionId: "markapuram-div", nameEn: "Pullalacheruvu", nameTe: "పుల్లలచెరువు", lat: 16.1066, lng: 79.4038 },
  { id: "tripuranthakam", divisionId: "markapuram-div", nameEn: "Tripuranthakam", nameTe: "త్రిపురాంతకం", lat: 16.0005, lng: 79.4508 },
  { id: "dornala", divisionId: "markapuram-div", nameEn: "Dornala", nameTe: "దోర్నాల", lat: 15.9062, lng: 79.1008 },
  { id: "pedda-araveedu", divisionId: "markapuram-div", nameEn: "Pedda Araveedu", nameTe: "పెద్ద అరవీడు", lat: 15.7924, lng: 79.1462 },
  { id: "tarlupadu", divisionId: "markapuram-div", nameEn: "Tarlupadu", nameTe: "తర్లుపాడు", lat: 15.641, lng: 79.2225 },
  { id: "podili", divisionId: "markapuram-div", nameEn: "Podili", nameTe: "పొదిలి", lat: 15.6054, lng: 79.6194 },
  { id: "konakanamitla", divisionId: "markapuram-div", nameEn: "Konakanamitla", nameTe: "కొనకనమిట్ల", lat: 15.5739, lng: 79.4232 },
  // Kanigiri Revenue Division (6)
  { id: "kanigiri", divisionId: "kanigiri-div", nameEn: "Kanigiri", nameTe: "కనిగిరి", lat: 15.4021, lng: 79.5138 },
  { id: "cs-puram", divisionId: "kanigiri-div", nameEn: "CS Puram", nameTe: "సి.ఎస్. పురం", lat: 15.1743, lng: 79.3389 },
  { id: "hanumanthunipadu", divisionId: "kanigiri-div", nameEn: "Hanumanthunipadu", nameTe: "హనుమంతునిపాడు", lat: 15.4795, lng: 79.3812 },
  { id: "pamuru", divisionId: "kanigiri-div", nameEn: "Pamuru", nameTe: "పామూరు", lat: 15.0956, lng: 79.4136 },
  { id: "pedacherlopalli", divisionId: "kanigiri-div", nameEn: "Pedacherlopalli", nameTe: "పెదచెర్లోపల్లి", lat: 15.2768, lng: 79.496 },
  { id: "veligandla", divisionId: "kanigiri-div", nameEn: "Veligandla", nameTe: "వెలిగండ్ల", lat: 15.3519, lng: 79.3547 }
];

/**
 * Official India Post PIN codes for all 21 Markapuram district mandals (verified).
 * Used as fallback when the Supabase `reader_places` village directory is empty.
 */
export const MANDAL_PINCODES: Record<string, string[]> = {
  markapuram: ["523316"],
  giddalur: ["523357"],
  bestavaripeta: ["523334"],
  racherla: ["523368"],
  komarolu: ["523373"],
  cumbum: ["523333"],
  ardhaveedu: ["523335"],
  yerragondapalem: ["523327"],
  pullalacheruvu: ["523328"],
  tripuranthakam: ["523326"],
  dornala: ["523331"],
  "pedda-araveedu": ["523320"],
  tarlupadu: ["523332"],
  podili: ["523240"],
  konakanamitla: ["523241"],
  kanigiri: ["523230"],
  "cs-puram": ["523112"],
  hanumanthunipadu: ["523227"],
  pamuru: ["523108"],
  pedacherlopalli: ["523117"],
  veligandla: ["523241", "523224"],
};

export function isValidIndianPincode(value: string): boolean {
  return /^[1-9][0-9]{5}$/.test(value.trim());
}

export function findMandalsByPincode(query: string): Mandal[] {
  const digits = query.replace(/\D/g, "");
  if (!digits || digits.length < 3) return [];
  return MARKAPUR_MANDALS.filter((m) =>
    (MANDAL_PINCODES[m.id] || []).some((pin) => pin.startsWith(digits)),
  );
}

export function isValidMandalId(value: string) {
  return value === "all" || MARKAPUR_MANDALS.some(m => m.id === value);
}

/** Great-circle distance in kilometers between two WGS84 coordinates. */
export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/**
 * Finds the nearest Markapuram mandal ONLY if within `maxKm` (default 55 km).
 * Returns null for distant cities (e.g. Hyderabad ~200 km) so users are never misassigned.
 */
export function findNearestMarkapurMandal(
  lat: number,
  lng: number,
  maxKm = 55
): { mandal: Mandal; distanceKm: number } | null {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  let best: Mandal | null = null;
  let bestDist = Infinity;
  for (const m of MARKAPUR_MANDALS) {
    const d = haversineKm(lat, lng, m.lat, m.lng);
    if (d < bestDist) {
      bestDist = d;
      best = m;
    }
  }
  if (!best || bestDist > maxKm) return null;
  return { mandal: best, distanceKm: bestDist };
}

/** Distance-based state suggestion for coordinates outside Markapuram district. */
export function suggestOutsideRegion(lat: number, lng: number): "ts" | "ap" | "india" {
  const tsCities: Array<[number, number]> = [
    [17.385, 78.4867], // Hyderabad
    [17.9689, 79.5941], // Warangal
    [18.6725, 78.0941], // Nizamabad
    [18.4386, 79.1288], // Karimnagar
    [17.2473, 80.1514], // Khammam
    [17.0575, 79.2684], // Nalgonda
    [16.7488, 78.0035], // Mahabubnagar
    [19.6641, 78.532], // Adilabad
  ];
  const apCities: Array<[number, number]> = [
    [16.5062, 80.648], // Vijayawada
    [16.573, 80.3575], // Amaravati
    [16.3067, 80.4365], // Guntur
    [17.6868, 83.2185], // Visakhapatnam
    [13.6288, 79.4192], // Tirupati
    [14.4426, 79.9865], // Nellore
    [15.8281, 78.0373], // Kurnool
    [14.6819, 77.6006], // Anantapur
    [17.0005, 81.804], // Rajahmundry
    [16.9891, 82.2475], // Kakinada
    [15.5057, 80.0499], // Ongole
  ];
  const nearest = (pts: Array<[number, number]>) =>
    Math.min(...pts.map(([la, ln]) => haversineKm(lat, lng, la, ln)));
  const dTs = nearest(tsCities);
  const dAp = nearest(apCities);
  if (Math.min(dTs, dAp) > 260) return "india";
  return dTs < dAp ? "ts" : "ap";
}
