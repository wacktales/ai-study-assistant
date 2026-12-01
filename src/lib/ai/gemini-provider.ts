import { chunkDocumentSections } from "./chunking";
import type {
  AIStudyProvider,
  AIStudyRequest,
  AIStudyResponse,
} from "./provider";

const DEFAULT_GEMINI_MODEL = "gemini-2.5-flash";

export function isGeminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY?.trim());
}

export function getGeminiModelName(): string {
  return process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
}

function buildPromptForRequest(req: AIStudyRequest, chunkText: string): string {
  const baseRules =
    "CRITICAL GROUNDING RULE: Base your answer strictly on the provided study material sections. Always cite the [Page N] / [Slide N] / [Section N] source reference. Never invent facts not present in the source unless explicitly separated as general explanation. Return valid JSON only.";

  switch (req.action) {
    case "organize":
      return `${baseRules}
Analyze "${req.materialTitle}" and return JSON:
{
  "summary": "concise overall summary",
  "keyTopics": ["topic1", ...],
  "examTopics": ["important exam topic (with sourceRef)", ...],
  "glossaryTerms": [{"term": "...", "definition": "...", "sourceRef": "..."}],
  "sections": [{"sourceRef": "...", "title": "...", "summary": "...", "isExamRelevant": true}]
}

SOURCE SECTIONS:
${chunkText}`;

    case "generate_notes":
      return `${baseRules}
Create structured study notes (style: ${req.noteStyle ?? "complete"}) for "${req.materialTitle}". Return JSON:
{"title": "...", "content": "Markdown notes citing [Page/Slide/Section]", "tags": ["..."], "sourceReference": "..."}

SOURCE SECTIONS:
${chunkText}`;

    case "generate_flashcards":
      return `${baseRules}
Create up to ${req.count ?? 8} study flashcards (difficulty: ${req.difficulty ?? "medium"}) from "${req.materialTitle}". Return JSON:
{"flashcards": [{"topic": "...", "front": "...", "back": "...", "sourceReference": "...", "difficulty": "medium"}]}

SOURCE SECTIONS:
${chunkText}`;

    case "generate_quiz":
      return `${baseRules}
Create up to ${req.count ?? 6} grounded quiz questions (types: ${(req.questionTypes ?? ["mcq", "true_false"]).join(", ")}, difficulty: ${req.difficulty ?? "medium"}) from "${req.materialTitle}". Return JSON:
{"questions": [{"questionType": "mcq|true_false|identification|short_answer", "prompt": "...", "options": ["..."], "correctAnswer": "...", "explanation": "...", "sourceReference": "..."}]}

SOURCE SECTIONS:
${chunkText}`;

    case "explain_topic":
      return `${baseRules}
Explain the selected material from "${req.materialTitle}" in simpler, student-friendly terms while preserving accuracy. Return JSON:
{"explanationFromDocument": "...", "simpleAnalogy": "...", "citations": ["Page/Slide/Section"]}

SOURCE SECTIONS:
${chunkText}`;

    case "ask_question":
      return `${baseRules}
Question: ${req.question ?? ""}
If the answer is NOT in the source material, set "foundInDocument": false and state that clearly. Return JSON:
{"foundInDocument": true|false, "answerFromDocument": "...", "citations": [{"sourceRef": "...", "title": "...", "excerpt": "..."}], "additionalExplanation": "optional general clarification or null"}

SOURCE SECTIONS:
${chunkText}`;
  }
}

export class GeminiStudyProvider implements AIStudyProvider {
  public readonly id = "gemini";

  public isConfigured(): boolean {
    return isGeminiConfigured();
  }

  public async execute(request: AIStudyRequest): Promise<AIStudyResponse> {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      throw new Error(
        "GEMINI_API_KEY is not configured on the server. Add GEMINI_API_KEY in .env.local to enable Gemini AI features.",
      );
    }

    const model = getGeminiModelName();
    const chunks = chunkDocumentSections(request.sections, 18000);
    // Each request processes one bounded chunk. Select a narrower scope for long documents.
    const targetChunk = chunks[0];
    if (!targetChunk) {
      throw new Error("No document sections supplied for Gemini processing.");
    }

    const prompt = buildPromptForRequest(request, targetChunk.combinedText);
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model,
    )}:generateContent`;

    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      signal: AbortSignal.timeout(30_000),
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: {
          responseMimeType: "application/json",
          temperature: 0.2,
        },
      }),
    });

    if (!res.ok) {
      throw new Error(`Gemini API request failed (${res.status}).`);
    }

    const payload = (await res.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };
    const rawJsonText =
      payload.candidates?.[0]?.content?.parts?.[0]?.text ?? "{}";

    let parsed: unknown;
    try {
      parsed = JSON.parse(rawJsonText);
    } catch {
      throw new Error("Gemini returned invalid JSON.");
    }

    return {
      origin: "gemini",
      model,
      result: parsed,
    };
  }
}

export const geminiStudyProvider = new GeminiStudyProvider();
