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

export function isValidMandalId(value: string) {
  return value === "all" || MARKAPUR_MANDALS.some(m => m.id === value);
}
