// Keep the language gate identical in the importer, API and offline reader.
export function isTelugu(text?: string | null): text is string {
  return !!text && /[\u0c05-\u0c39\u0c58-\u0c61]/.test(text) && !/\p{Script=Latin}/u.test(text);
}
export function teluguReady(title?: string | null, summary?: string | null) {
  return isTelugu(title) && isTelugu(summary);
}

export function districtHeadline(text: string): string | undefined {
  const cleaned = text
    .trim()
    .replace(/^[A-Za-z][A-Za-z\d .'-]{0,40}:\s*(?=[ఀ-౿])/u, "")
    .replace(/\bMarkapur(?:am)?\b/gi, "మార్కాపురం")
    .replace(/\bGiddalur\b/gi, "గిద్దలూరు")
    .replace(/\bKanigiri\b/gi, "కనిగిరి");
  return isTelugu(cleaned) ? cleaned : undefined;
}

export const newsTopics: Record<string, string> = {
  Civic: "స్థానికం",
  Politics: "రాజకీయం",
  Crime: "నేరం",
  Weather: "వాతావరణం",
  Agri: "వ్యవసాయం",
  Jobs: "ఉద్యోగాలు",
  Education: "విద్య",
  Health: "ఆరోగ్యం",
  Festivals: "పండుగలు",
  Sports: "క్రీడలు",
  Business: "వ్యాపారం",
  Tech: "టెక్",
  Entertainment: "సినిమా",
};

const names: Record<string, string> = {
  "The Hindu": "ది హిందూ",
  "TV9 Telugu": "టీవీ9 తెలుగు",
  "News18 Telugu": "న్యూస్‌18 తెలుగు",
  "NDTV India": "ఎన్‌డీటీవీ ఇండియా",
  "PIB India": "ప్రెస్ ఇన్ఫర్మేషన్ బ్యూరో",
  HMTV: "హెచ్‌ఎంటీవీ",
  Eenadu: "ఈనాడు",
  Andhrajyothy: "ఆంధ్రజ్యోతి",
  Sakshi: "సాక్షి",
  "The New Indian Express": "ది న్యూ ఇండియన్ ఎక్స్‌ప్రెస్",
  "The Hans India": "ది హాన్స్ ఇండియా",
  "AT@NewsLo Wire": "ఏటీ న్యూస్‌లో వార్తా విభాగం",
  "AT@NewsLo Desk": "ఏటీ న్యూస్‌లో డెస్క్",
  "Citizen Reporter": "పౌర విలేకరి",
  "Reporter App Submission": "స్థానిక విలేకరి",
  AP: "ఆంధ్రప్రదేశ్",
  Telangana: "తెలంగాణ",
  Vijayawada: "విజయవాడ",
  Hyderabad: "హైదరాబాద్",
  India: "భారత్",
  Visakhapatnam: "విశాఖపట్నం",
  Official: "అధికారికం",
  ...newsTopics,
};
export function teluguName(name: string) {
  const [base, section] = name.split(/ \(|\)/);
  if (!Object.hasOwn(names, base)) return name;
  return names[base] + (section && Object.hasOwn(names, section) ? " (" + names[section] + ")" : "");
}

// PostgREST regexes. Check both fields before ordering and paging.
export const teluguLetters = "[అ-హౘ-ౡ]";
export const englishLetters = "[A-Za-z]";
export const missingTelugu = ["title_te", "summary_te"]
  .flatMap((field) => [
    field + ".not.match." + teluguLetters,
    field + ".match." + englishLetters,
    field + ".is.null",
  ])
  .join(",");
