import type { Mandal, PincodeEntry } from "./types";

// Official Markapur District Hierarchy (2 Revenue Divisions · 21 Mandals · 4 Constituencies)
export const DISTRICT_CONFIG = {
  id: "markapur",
  stateId: "ap",
  stateEn: "Andhra Pradesh",
  stateTe: "ఆంధ్రప్రదేశ్",
  nameEn: "Markapur",
  nameTe: "మార్కాపురం",
  constituencies: ["Markapuram", "Giddalur", "Kanigiri", "Yerragondapalem (SC)"],
  divisions: [
    { id: "markapuram-div", nameEn: "Markapuram Division (15)", nameTe: "మార్కాపురం డివిజన్ (15)" },
    { id: "kanigiri-div", nameEn: "Kanigiri Division (6)", nameTe: "కనిగిరి డివిజన్ (6)" }
  ]
} as const;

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

// Reference pincodes for quick Village / Mandal / Pincode lookup (verify against India Post API before launch)
export const MARKAPUR_PINCODES: PincodeEntry[] = [
  { pincode: "523316", villageEn: "Markapuram (Town)", villageTe: "మార్కాపురం (పట్టణం)", mandalId: "markapuram", mandalEn: "Markapuram", mandalTe: "మార్కాపురం", districtEn: "Markapur" },
  { pincode: "523333", villageEn: "Cumbum (V)", villageTe: "కంభం", mandalId: "cumbum", mandalEn: "Cumbum", mandalTe: "కంభం", districtEn: "Markapur" },
  { pincode: "523357", villageEn: "Giddalur (Town)", villageTe: "గిద్దలూరు", mandalId: "giddalur", mandalEn: "Giddalur", mandalTe: "గిద్దలూరు", districtEn: "Markapur" },
  { pincode: "523230", villageEn: "Kanigiri (Town)", villageTe: "కనిగిరి", mandalId: "kanigiri", mandalEn: "Kanigiri", mandalTe: "కనిగిరి", districtEn: "Markapur" },
  { pincode: "523240", villageEn: "Podili (Town)", villageTe: "పొదిలి", mandalId: "podili", mandalEn: "Podili", mandalTe: "పొదిలి", districtEn: "Markapur" },
  { pincode: "523327", villageEn: "Yerragondapalem", villageTe: "యర్రగొండపాలెం", mandalId: "yerragondapalem", mandalEn: "Yerragondapalem", mandalTe: "యర్రగొండపాలెం", districtEn: "Markapur" },
  { pincode: "523330", villageEn: "Dornala", villageTe: "దోర్నాల", mandalId: "dornala", mandalEn: "Dornala", mandalTe: "దోర్నాల", districtEn: "Markapur" },
  { pincode: "523334", villageEn: "Bestavaripeta", villageTe: "బేస్తవారిపేట", mandalId: "bestavaripeta", mandalEn: "Bestavaripeta", mandalTe: "బేస్తవారిపేట", districtEn: "Markapur" },
  { pincode: "523326", villageEn: "Tripuranthakam", villageTe: "త్రిపురాంతకం", mandalId: "tripuranthakam", mandalEn: "Tripuranthakam", mandalTe: "త్రిపురాంతకం", districtEn: "Markapur" },
  { pincode: "523371", villageEn: "Tarlupadu", villageTe: "తర్లుపాడు", mandalId: "tarlupadu", mandalEn: "Tarlupadu", mandalTe: "తర్లుపాడు", districtEn: "Markapur" },
  { pincode: "523108", villageEn: "Pamuru", villageTe: "పామూరు", mandalId: "pamuru", mandalEn: "Pamuru", mandalTe: "పామూరు", districtEn: "Markapur" },
  { pincode: "523241", villageEn: "Konakanamitla", villageTe: "కొనకనమిట్ల", mandalId: "konakanamitla", mandalEn: "Konakanamitla", mandalTe: "కొనకనమిట్ల", districtEn: "Markapur" }
];

export const MANDI_PRICES = [
  { cropEn: "Dry Chilli (Guntur/Teja)", cropTe: "ఎండు మిర్చి (తేజ)", price: "₹18,400 / qtl", change: "+₹250" },
  { cropEn: "Cotton (Medium Staple)", cropTe: "పత్తి", price: "₹7,150 / qtl", change: "+₹80" },
  { cropEn: "Red Gram (Toor)", cropTe: "కందులు", price: "₹9,620 / qtl", change: "-₹120" },
  { cropEn: "Groundnut (Pods)", cropTe: "వేరుశనగ", price: "₹6,380 / qtl", change: "+₹60" },
  { cropEn: "Bengal Gram", cropTe: "శనగలు", price: "₹5,910 / qtl", change: "+₹40" }
];
