import { GoogleGenAI } from "@google/genai";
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

export async function generateBilingualNewsDraft(rawText: string, sourceName: string) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is missing. Add it to .env.local privately.");
  }

  const ai = new GoogleGenAI({ apiKey });
  const model = process.env.GEMINI_MODEL || "gemini-2.5-flash-lite";

  const prompt = [
    "You are the ATNewslo neutral Telugu + English newsroom editor.",
    "STRICT RULES:",
    "1. Summarize ONLY facts explicitly present in the SOURCE text. Zero hallucination or invention.",
    "2. Write crisp journalistic <=60-word summaries in BOTH English and natural idiomatic Telugu.",
    "3. Match Markapur District mandal_id if mentioned (markapuram, giddalur, bestavaripeta, racherla, komarolu, cumbum, ardhaveedu, yerragondapalem, pullalacheruvu, tripuranthakam, dornala, pedda-araveedu, tarlupadu, podili, konakanamitla, kanigiri, cs-puram, hanumanthunipadu, pamuru, pedacherlopalli, veligandla) else null.",
    "4. Flag sensitivity strictly: ANY crime, politics, election, court, health/medical, communal, or minor/POCSO item MUST set requires_human_l2_l3 = true.",
    "5. Output ONLY valid JSON matching the exact requested keys.",
    `SOURCE NAME: ${sourceName}`,
    `SOURCE TEXT:\n${rawText.slice(0, 6000)}`
  ].join("\n");

  const interaction = await ai.interactions.create({
    model,
    input: prompt,
    response_format: {
      type: "text",
      mime_type: "application/json",
      schema: {
        type: "object",
        properties: {
          title_en: { type: "string" },
          title_te: { type: "string" },
          summary_en: { type: "string" },
          summary_te: { type: "string" },
          category: { type: "string" },
          scope: { type: "string" },
          mandal_id: { type: ["string", "null"] },
          sensitivity_flag: { type: "string" },
          safety_ticks: {
            type: "object",
            properties: {
              source_grounded: { type: "boolean" },
              defamation_clear: { type: "boolean" },
              pocso_clear: { type: "boolean" },
              requires_human_l2_l3: { type: "boolean" }
            },
            required: ["source_grounded", "defamation_clear", "pocso_clear", "requires_human_l2_l3"]
          }
        },
        required: [
          "title_en", "title_te", "summary_en", "summary_te",
          "category", "scope", "mandal_id", "sensitivity_flag", "safety_ticks"
        ]
      }
    }
  });

  // Extract JSON text from interactions response safely
  const rawOutput =
    (interaction as unknown as { output_text?: string }).output_text ??
    (interaction as unknown as { outputs?: Array<{ text?: string }> }).outputs?.[0]?.text ??
    "";

  const parsed = JSON.parse(rawOutput);
  return NewsDraftSchema.parse(parsed);
}
