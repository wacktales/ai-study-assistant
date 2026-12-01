import { connection, NextResponse } from "next/server";
import { z } from "zod";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import {
  geminiStudyProvider,
  getGeminiModelName,
  isGeminiConfigured,
} from "@/lib/ai/gemini-provider";

const aiRequestSchema = z.object({
  action: z.enum([
    "organize",
    "generate_notes",
    "generate_flashcards",
    "generate_quiz",
    "explain_topic",
    "ask_question",
  ]),
  materialTitle: z.string().trim().min(1).max(200),
  sections: z
    .array(
      z.object({
        sourceRef: z.string().max(80),
        title: z.string().max(180),
        text: z.string().max(30000),
      }),
    )
    .min(1)
    .max(40),
  question: z.string().max(600).optional(),
  noteStyle: z.string().max(60).optional(),
  count: z.number().int().min(1).max(25).optional(),
  difficulty: z.enum(["easy", "medium", "hard"]).optional(),
  questionTypes: z.array(z.string()).max(4).optional(),
});

export async function GET() {
  await connection();
  const configured = isGeminiConfigured() && isSupabaseConfigured();
  return NextResponse.json({
    configured,
    provider: configured ? "gemini" : "local",
    model: configured ? getGeminiModelName() : null,
  });
}

export async function POST(request: Request) {
  if (!geminiStudyProvider.isConfigured()) {
    return NextResponse.json(
      {
        configured: false,
        error:
          "Gemini API key is not configured on the server. Using local extraction and organization instead.",
      },
      { status: 503 },
    );
  }

  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Sign in to use Gemini." }, { status: 401 });
  }
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) {
    return NextResponse.json({ error: "Sign in to use Gemini." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = aiRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid request payload." },
      { status: 400 },
    );
  }

  try {
    const response = await geminiStudyProvider.execute(parsed.data);
    return NextResponse.json({
      configured: true,
      ...response,
    });
  } catch (err) {
    return NextResponse.json(
      {
        configured: true,
        error: err instanceof Error ? err.message : "Gemini request failed.",
      },
      { status: 502 },
    );
  }
}
