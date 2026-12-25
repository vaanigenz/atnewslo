import { GoogleGenAI, Type } from "@google/genai";
import { flashModel } from "./translate-news";
import { z } from "zod";

export const NewsDraftSchema = z.object({
  title_en: z.string().min(6).max(120),
  title_te: z.string().min(6).max(140),
  summary_en: z.string().min(20).max(520),
  summary_te: z.string().min(20).max(600),
  category: z.enum([
    "Civic", "Politics", "Crime", "Weather", "Agri", "Jobs",
    "Education", "Health", "Festivals", "Sports", "Business", "Tech", "Entertainment"
  ]),
  scope: z.enum(["local", "state", "national", "international"]),
  mandal_id: z.string().nullable(),
  sensitivity_flag: z.enum([
    "normal", "sensitive_blur", "crime_legal", "politics_election",
    "health_medical", "pocso_restricted", "unverified_warning"
  ]),
  safety_ticks: z.object({
    source_grounded: z.boolean(),
    defamation_clear: z.boolean(),
    pocso_clear: z.boolean(),
    requires_human_l2_l3: z.boolean()
  })
});

export type NewsDraft = z.infer<typeof NewsDraftSchema>;

const RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    title_en: { type: Type.STRING },
    title_te: { type: Type.STRING },
    summary_en: { type: Type.STRING },
    summary_te: { type: Type.STRING },
    category: {
      type: Type.STRING,
      enum: [
        "Civic", "Politics", "Crime", "Weather", "Agri", "Jobs",
        "Education", "Health", "Festivals", "Sports", "Business", "Tech", "Entertainment"
      ]
    },
    scope: {
      type: Type.STRING,
      enum: ["local", "state", "national", "international"]
    },
    mandal_id: { type: Type.STRING, nullable: true },
    sensitivity_flag: {
      type: Type.STRING,
      enum: [
        "normal", "sensitive_blur", "crime_legal", "politics_election",
        "health_medical", "pocso_restricted", "unverified_warning"
      ]
    },
    safety_ticks: {
      type: Type.OBJECT,
      properties: {
        source_grounded: { type: Type.BOOLEAN },
        defamation_clear: { type: Type.BOOLEAN },
        pocso_clear: { type: Type.BOOLEAN },
        requires_human_l2_l3: { type: Type.BOOLEAN }
      },
      required: ["source_grounded", "defamation_clear", "pocso_clear", "requires_human_l2_l3"]
    }
  },
  required: [
    "title_en", "title_te", "summary_en", "summary_te",
    "category", "scope", "mandal_id", "sensitivity_flag", "safety_ticks"
  ]
};

export async function generateBilingualNewsDraft(rawText: string, sourceName: string): Promise<NewsDraft> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is missing. Add it to .env.local privately.");
  }

  const ai = new GoogleGenAI({ apiKey });
  const model = flashModel();

  const prompt = [
    "You are the AT@NewsLo neutral Telugu + English newsroom editor.",
    "STRICT RULES:",
    "1. Summarize ONLY facts explicitly present in the SOURCE text. Zero hallucination or invention.",
    "2. Write crisp journalistic <=60-word summaries in BOTH English and natural idiomatic Telugu.",
    "Use only Telugu script for all words, names and acronyms in title_te and summary_te. Numbers may use digits.",
    "3. Match Markapur District mandal_id if mentioned (markapuram, giddalur, bestavaripeta, racherla, komarolu, cumbum, ardhaveedu, yerragondapalem, pullalacheruvu, tripuranthakam, dornala, pedda-araveedu, tarlupadu, podili, konakanamitla, kanigiri, cs-puram, hanumanthunipadu, pamuru, pedacherlopalli, veligandla) else null.",
    "4. Flag sensitivity strictly: ANY crime, politics, election, court, health/medical, communal, or minor/POCSO item MUST set requires_human_l2_l3 = true.",
    "5. Output ONLY valid JSON matching the schema.",
    `SOURCE NAME: ${sourceName}`,
    `SOURCE TEXT:\n${rawText.slice(0, 6000)}`
  ].join("\n");

  // Stable SDK structured output API (replaces experimental ai.interactions.create)
  const response = await ai.models.generateContent({
    model,
    contents: prompt,
    config: {
      httpOptions: {timeout: 12500},
      responseMimeType: "application/json",
      responseSchema: RESPONSE_SCHEMA
    }
  });

  const rawOutput = response.text ?? "";
  if (!rawOutput.trim()) {
    throw new Error("Gemini returned an empty draft response.");
  }

  const parsed = JSON.parse(rawOutput);
  return NewsDraftSchema.parse(parsed);
}
