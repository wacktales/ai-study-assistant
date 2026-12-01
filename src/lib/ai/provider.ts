import type { ChunkedSectionInput } from "./chunking";

export type AIProviderAction =
  | "organize"
  | "generate_notes"
  | "generate_flashcards"
  | "generate_quiz"
  | "explain_topic"
  | "ask_question";

export interface AIStudyRequest {
  action: AIProviderAction;
  materialTitle: string;
  sections: ChunkedSectionInput[];
  question?: string;
  noteStyle?: string;
  count?: number;
  difficulty?: "easy" | "medium" | "hard";
  questionTypes?: string[];
}

export interface AIStudyResponse {
  origin: "gemini";
  model: string;
  result: unknown;
}

export interface AIStudyProvider {
  readonly id: string;
  isConfigured(): boolean;
  execute(request: AIStudyRequest): Promise<AIStudyResponse>;
}
