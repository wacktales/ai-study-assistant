"use client";

import * as React from "react";
import {
  CalendarPlus,
  Check,
  FileText,
  HelpCircle,
  Layers,
  MessageSquare,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input, Select, Textarea } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { useToast } from "@/components/ui/toast";
import {
  answerQuestionLocally,
  generateFlashcardsLocally,
  generateNotesLocally,
  generateQuizQuestionsLocally,
  generateStudyPlanLocally,
  type DocumentQaResult,
  type GeneratedFlashcardDraft,
  type GeneratedNoteDraft,
  type GeneratedQuizQuestionDraft,
  type GeneratedStudyTaskDraft,
  type NoteStyle,
} from "@/lib/materials/local-generators";
import { askDocumentQuestionSchema } from "@/lib/validation/study";
import type {
  ContentOrigin,
  QuizQuestionType,
  StudyMaterial,
  StudyMaterialSection,
} from "@/types/study";

interface MaterialGeneratorsPanelProps {
  material: StudyMaterial;
  sections: StudyMaterialSection[];
  selectedSectionIds: string[];
  geminiStatus: { configured: boolean; model: string | null };
  onNavigateTab?: (tab: "notes" | "flashcards" | "quizzes") => void;
}

const NOTE_STYLE_LABELS: Record<NoteStyle, string> = {
  complete: "Complete Structured Notes",
  summary: "Short Summary",
  chapter_by_chapter: "Chapter-by-Chapter Notes",
  topic_based: "Topic-Based Notes",
  reviewer: "Reviewer-Style Notes",
  definitions: "Definitions & Key Terms",
  formulas: "Important Formulas & Explanations",
  quick_revision: "Quick Revision Sheet",
};

export function MaterialGeneratorsPanel({
  material,
  sections,
  selectedSectionIds,
  geminiStatus,
  onNavigateTab,
}: MaterialGeneratorsPanelProps) {
  const {
    workspace,
    createNote,
    createFlashcard,
    createQuiz,
    createQuizQuestion,
    deleteQuiz,
    createTask,
    updateStudyMaterial,
  } = useWorkspace();
  const { showToast } = useToast();

  const [toolTab, setToolTab] = React.useState<
    "notes" | "flashcards" | "quiz" | "planner" | "qa"
  >("notes");

  // Notes generator state
  const [noteStyle, setNoteStyle] = React.useState<NoteStyle>("complete");
  const [noteDrafts, setNoteDrafts] = React.useState<GeneratedNoteDraft[]>([]);
  const [savingNotes, setSavingNotes] = React.useState(false);

  // Flashcards generator state
  const [cardCount, setCardCount] = React.useState(6);
  const [cardFocus, setCardFocus] = React.useState<
    "all" | "definitions" | "formulas" | "dates" | "facts"
  >("all");
  const [cardDifficulty, setCardDifficulty] = React.useState<
    "easy" | "medium" | "hard"
  >("medium");
  const [cardDrafts, setCardDrafts] = React.useState<
    GeneratedFlashcardDraft[]
  >([]);
  const [savingCards, setSavingCards] = React.useState(false);

  // Quiz generator state
  const [quizTitle, setQuizTitle] = React.useState(`${material.title} Practice Quiz`);
  const [quizCount, setQuizCount] = React.useState(5);
  const [quizDifficulty, setQuizDifficulty] = React.useState<
    "easy" | "medium" | "hard"
  >("medium");
  const [quizTypes, setQuizTypes] = React.useState<QuizQuestionType[]>([
    "mcq",
    "true_false",
    "identification",
  ]);
  const [quizDrafts, setQuizDrafts] = React.useState<GeneratedQuizQuestionDraft[]>(
    [],
  );
  const [quizOrigin, setQuizOrigin] = React.useState<ContentOrigin>("local_organizer");
  const [savingQuiz, setSavingQuiz] = React.useState(false);

  // Planner integration state
  const [targetDate, setTargetDate] = React.useState("");
  const [linkedExamId, setLinkedExamId] = React.useState("");
  const [planDrafts, setPlanDrafts] = React.useState<GeneratedStudyTaskDraft[]>([]);
  const [savingPlan, setSavingPlan] = React.useState(false);

  // Document Q&A / Explain state
  const [questionText, setQuestionText] = React.useState("");
  const [qaResult, setQaResult] = React.useState<DocumentQaResult | null>(null);
  const [aiBusy, setAiBusy] = React.useState(false);

  const activeSections = React.useMemo(() => {
    if (selectedSectionIds.length === 0) return sections;
    const set = new Set(selectedSectionIds);
    return sections.filter((s) => set.has(s.id));
  }, [sections, selectedSectionIds]);

  const exams = (workspace?.examinations ?? []).filter(
    (e) => !material.subjectId || e.subjectId === material.subjectId,
  );

  async function callGeminiAction(payload: Record<string, unknown>) {
    setAiBusy(true);
    try {
      const res = await fetch("/api/materials/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          materialTitle: material.title,
          sections: activeSections.map((s) => ({
            sourceRef: s.sourceRef,
            title: s.title,
            text: s.content,
          })),
          ...payload,
        }),
      });
      const json = (await res.json()) as {
        configured?: boolean;
        result?: Record<string, unknown>;
        error?: string;
      };
      if (!res.ok) {
        showToast({
          title: "Gemini AI unavailable",
          description: json.error ?? "Falling back to local organizer.",
          type: "info",
        });
        return null;
      }
      return json.result ?? null;
    } catch {
      showToast({
        title: "Network error",
        description: "Could not reach Gemini endpoint; using local organizer instead.",
        type: "info",
      });
      return null;
    } finally {
      setAiBusy(false);
    }
  }

  function handleDraftNotesLocal() {
    const drafts = generateNotesLocally(material, sections, {
      style: noteStyle,
      selectedSectionIds,
    });
    if (drafts.length === 0) {
      showToast({ title: "No sections available to generate notes", type: "info" });
      return;
    }
    setNoteDrafts(drafts);
  }

  async function handleDraftNotesGemini() {
    const aiRes = await callGeminiAction({
      action: "generate_notes",
      noteStyle,
    });
    if (!aiRes) {
      handleDraftNotesLocal();
      return;
    }
    const content = String(aiRes.content ?? "");
    if (!content) {
      handleDraftNotesLocal();
      return;
    }
    setNoteDrafts([
      {
        title: String(aiRes.title ?? `${material.title} — AI Notes`),
        content: `${content}\n\n---\n_Generated by Gemini AI from ${material.title}_`,
        tags: Array.isArray(aiRes.tags)
          ? aiRes.tags.map(String).slice(0, 6)
          : ["gemini-ai", material.fileExtension],
        sourceMaterialId: material.id,
        sourceReference: String(
          aiRes.sourceReference ?? activeSections[0]?.sourceRef ?? "Full Document",
        ),
        generatedBy: "gemini",
      },
    ]);
  }

  async function handleSaveNotes() {
    if (noteDrafts.length === 0) return;
    if (noteDrafts.some((draft) => !draft.title.trim() || !draft.content.trim())) {
      showToast({ title: "Each note needs a title and content", type: "error" });
      return;
    }
    setSavingNotes(true);
    let saved = 0;
    try {
      for (const draft of noteDrafts) {
        await createNote({
          title: draft.title.trim().slice(0, 140),
          subjectId: material.subjectId,
          content: draft.content.slice(0, 20000),
          tags: [...new Set(draft.tags.map((tag) => tag.trim().slice(0, 30)).filter(Boolean))].slice(0, 10),
          isPinned: false,
          sourceMaterialId: material.id,
          sourceReference: draft.sourceReference,
          generatedBy: draft.generatedBy,
        });
        saved++;
      }
      await updateStudyMaterial(material.id, {
        lastStudiedAt: new Date().toISOString(),
      });
      showToast({
        title: `Saved ${noteDrafts.length} note(s) to Notes library`,
        description: "Existing notes were not overwritten.",
        type: "success",
      });
      setNoteDrafts([]);
      onNavigateTab?.("notes");
    } catch {
      setNoteDrafts((drafts) => drafts.slice(saved));
      showToast({ title: "Could not finish saving notes", description: `${saved} saved.`, type: "error" });
    } finally {
      setSavingNotes(false);
    }
  }

  function handleDraftFlashcardsLocal() {
    const drafts = generateFlashcardsLocally(material, sections, {
      count: cardCount,
      focus: cardFocus,
      difficulty: cardDifficulty,
      selectedSectionIds,
    });
    if (drafts.length === 0) {
      showToast({
        title: "No terms/facts found in selected sections",
        description: "Try selecting more sections or switching focus to 'All'.",
        type: "info",
      });
      return;
    }
    setCardDrafts(drafts);
  }

  async function handleDraftFlashcardsGemini() {
    const aiRes = await callGeminiAction({
      action: "generate_flashcards",
      count: cardCount,
      difficulty: cardDifficulty,
    });
    const list = Array.isArray(aiRes?.flashcards)
      ? (aiRes.flashcards as Array<Record<string, unknown>>)
      : null;
    if (!list || list.length === 0) {
      handleDraftFlashcardsLocal();
      return;
    }
    setCardDrafts(
      list.slice(0, cardCount).map((item) => ({
        topic: String(item.topic ?? material.title).slice(0, 80),
        front: String(item.front ?? "").slice(0, 500),
        back: String(item.back ?? "").slice(0, 1000),
        difficulty: cardDifficulty,
        sourceMaterialId: material.id,
        sourceReference: String(item.sourceReference ?? "Document"),
        generatedBy: "gemini",
      })),
    );
  }

  async function handleSaveFlashcards() {
    if (cardDrafts.length === 0) return;
    if (cardDrafts.some((card) => !card.front.trim() || !card.back.trim())) {
      showToast({ title: "Each flashcard needs a prompt and answer", type: "error" });
      return;
    }
    setSavingCards(true);
    let saved = 0;
    try {
      for (const card of cardDrafts) {
        await createFlashcard({
          subjectId: material.subjectId,
          topic: (card.topic.trim() || material.title).slice(0, 80),
          front: card.front.trim().slice(0, 500),
          back: card.back.trim().slice(0, 1000),
          difficulty: card.difficulty,
          sourceMaterialId: material.id,
          sourceReference: card.sourceReference,
          generatedBy: card.generatedBy,
        });
        saved++;
      }
      await updateStudyMaterial(material.id, {
        lastStudiedAt: new Date().toISOString(),
      });
      showToast({
        title: `Added ${cardDrafts.length} flashcard(s) to Flashcards`,
        type: "success",
      });
      setCardDrafts([]);
      onNavigateTab?.("flashcards");
    } catch {
      setCardDrafts((drafts) => drafts.slice(saved));
      showToast({ title: "Could not finish saving flashcards", description: `${saved} saved.`, type: "error" });
    } finally {
      setSavingCards(false);
    }
  }

  function handleDraftQuizLocal() {
    const drafts = generateQuizQuestionsLocally(material, sections, {
      count: quizCount,
      types: quizTypes,
      difficulty: quizDifficulty,
      selectedSectionIds,
    });
    if (drafts.length === 0) {
      showToast({
        title: "Not enough structured content for quiz questions",
        description: "Select more sections or add key terms first.",
        type: "info",
      });
      return;
    }
    setQuizOrigin("local_organizer");
    setQuizDrafts(drafts);
  }

  async function handleDraftQuizGemini() {
    const aiRes = await callGeminiAction({
      action: "generate_quiz",
      count: quizCount,
      difficulty: quizDifficulty,
      questionTypes: quizTypes,
    });
    const list = Array.isArray(aiRes?.questions)
      ? (aiRes.questions as Array<Record<string, unknown>>)
      : null;
    if (!list || list.length === 0) {
      handleDraftQuizLocal();
      return;
    }
    setQuizOrigin("gemini");
    setQuizDrafts(
      list.slice(0, quizCount).map((q) => ({
        questionType: (q.questionType as QuizQuestionType) || "mcq",
        prompt: String(q.prompt ?? ""),
        options: Array.isArray(q.options) ? q.options.map(String) : [],
        correctAnswer: String(q.correctAnswer ?? ""),
        explanation: String(q.explanation ?? ""),
        sourceReference: String(q.sourceReference ?? "Document"),
      })),
    );
  }

  async function handleSaveQuiz() {
    if (quizDrafts.length === 0) return;
    if (quizDrafts.some((question) =>
      !question.prompt.trim() || !question.correctAnswer.trim() ||
      ((question.questionType === "mcq" || question.questionType === "true_false") &&
        (!question.options.includes(question.correctAnswer) ||
          new Set(question.options.filter((option) => option.trim())).size < 2))
    )) {
      showToast({ title: "Each quiz question needs a valid prompt and answer", type: "error" });
      return;
    }
    setSavingQuiz(true);
    let partialQuizId: string | null = null;
    try {
      const quiz = await createQuiz({
        title: quizTitle.trim() || `${material.title} Practice Quiz`,
        description: `Generated from "${material.title}" (${quizDrafts.length} questions · ${
          quizOrigin === "gemini" ? "Gemini AI" : "Local Organizer"
        }).`,
        subjectId: material.subjectId,
        sourceMaterialId: material.id,
        generatedBy: quizOrigin,
      });

      partialQuizId = quiz.id;
      for (let i = 0; i < quizDrafts.length; i++) {
        const q = quizDrafts[i]!;
        await createQuizQuestion({
          quizId: quiz.id,
          questionType: q.questionType,
          prompt: q.prompt,
          options: q.options,
          correctAnswer: q.correctAnswer,
          explanation: q.explanation,
          orderIndex: i,
          sourceReference: q.sourceReference,
        });
      }

      partialQuizId = null;
      setQuizDrafts([]);
      await updateStudyMaterial(material.id, {
        lastStudiedAt: new Date().toISOString(),
      });
      showToast({
        title: `Quiz "${quiz.title}" saved with ${quizDrafts.length} question(s)`,
        type: "success",
      });
      onNavigateTab?.("quizzes");
    } catch {
      if (partialQuizId) await deleteQuiz(partialQuizId).catch(() => undefined);
      showToast({ title: "Could not finish saving the quiz", type: "error" });
    } finally {
      setSavingQuiz(false);
    }
  }

  function handleDraftPlan() {
    const drafts = generateStudyPlanLocally(material, sections, {
      targetDate: targetDate || exams.find((exam) => exam.id === linkedExamId)?.examDate || null,
      includeRevisionTask: true,
    });
    setPlanDrafts(drafts);
  }

  async function handleApprovePlan() {
    if (planDrafts.length === 0) return;
    setSavingPlan(true);
    let saved = 0;
    try {
      for (const task of planDrafts) {
        await createTask({
          title: task.title.slice(0, 120),
          description: task.description.slice(0, 500),
          subjectId: material.subjectId,
          priority: task.priority,
          dueDate: task.dueDate,
          isAssignment: false,
          completed: false,
          sourceMaterialId: material.id,
          sourceReference: task.sourceReference,
          linkedExamId: linkedExamId || null,
        });
        saved++;
      }
      showToast({
        title: `Added ${planDrafts.length} study task(s) to Planner`,
        type: "success",
      });
      setPlanDrafts([]);
    } catch {
      setPlanDrafts((drafts) => drafts.slice(saved));
      showToast({ title: "Could not finish adding planner tasks", description: `${saved} saved.`, type: "error" });
    } finally {
      setSavingPlan(false);
    }
  }

  async function handleAskQuestion(e: React.FormEvent, useGemini: boolean) {
    e.preventDefault();
    const parsed = askDocumentQuestionSchema.safeParse({ question: questionText });
    if (!parsed.success) {
      showToast({
        title: "Enter a question",
        description: parsed.error.issues[0]?.message,
        type: "error",
      });
      return;
    }

    if (useGemini && geminiStatus.configured) {
      const aiRes = await callGeminiAction({
        action: "ask_question",
        question: parsed.data.question,
      });
      if (aiRes) {
        setQaResult({
          foundInDocument: Boolean(aiRes.foundInDocument),
          answerFromDocument: String(aiRes.answerFromDocument ?? ""),
          citations: Array.isArray(aiRes.citations)
            ? (aiRes.citations as Array<{
                sourceRef: string;
                title: string;
                excerpt: string;
              }>)
            : [],
          additionalExplanation: aiRes.additionalExplanation
            ? String(aiRes.additionalExplanation)
            : null,
          origin: "gemini",
        });
        return;
      }
    }

    setQaResult(answerQuestionLocally(parsed.data.question, material, sections));
  }

  async function handleExplainSimply() {
    if (geminiStatus.configured) {
      const aiRes = await callGeminiAction({ action: "explain_topic" });
      if (aiRes) {
        setToolTab("qa");
        setQaResult({
          foundInDocument: true,
          answerFromDocument: String(aiRes.explanationFromDocument ?? ""),
          citations: Array.isArray(aiRes.citations)
            ? aiRes.citations.map((c) => ({
                sourceRef: String(c),
                title: "Referenced Section",
                excerpt: "",
              }))
            : [],
          additionalExplanation: aiRes.simpleAnalogy
            ? `Analogy / Simpler view: ${String(aiRes.simpleAnalogy)}`
            : null,
          origin: "gemini",
        });
        return;
      }
    }

    // Local simple breakdown from section summaries + key terms
    setToolTab("qa");
    const highlights = activeSections
      .slice(0, 4)
      .map(
        (s) =>
          `[${s.sourceRef} — ${s.title}]: ${s.summary || s.content.slice(0, 220)}`,
      )
      .join("\n\n");
    setQaResult({
      foundInDocument: activeSections.length > 0,
      answerFromDocument: highlights || "No sections selected.",
      citations: activeSections.slice(0, 4).map((s) => ({
        sourceRef: s.sourceRef,
        title: s.title,
        excerpt: s.summary,
      })),
      additionalExplanation:
        "Local Organizer simplified breakdown shows the core takeaways and key terms directly from the selected sections.",
      origin: "local",
    });
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <Sparkles className="h-4 w-4 text-primary" />
              Study Assistant Actions
            </CardTitle>
            <CardDescription>
              Scope:{" "}
              {selectedSectionIds.length > 0
                ? `${selectedSectionIds.length} selected section(s)`
                : `Entire document (${sections.length} section(s))`}
            </CardDescription>
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={() => void handleExplainSimply()}
            disabled={aiBusy}
          >
            Explain Selected Topic Simply
          </Button>
        </div>

        <div className="flex flex-wrap gap-1.5 pt-2">
          {(
            [
              ["notes", "Generate Notes", FileText],
              ["flashcards", "Flashcards", Layers],
              ["quiz", "Practice Quiz", HelpCircle],
              ["planner", "Study Plan", CalendarPlus],
              ["qa", "Ask Document", MessageSquare],
            ] as const
          ).map(([id, label, Icon]) => (
            <Button
              key={id}
              size="sm"
              variant={toolTab === id ? "default" : "outline"}
              onClick={() => setToolTab(id)}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </Button>
          ))}
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* 1. NOTES GENERATOR */}
        {toolTab === "notes" && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-end gap-2">
              <div className="space-y-1 flex-1 min-w-[200px]">
                <label className="text-xs font-medium">Note Format</label>
                <Select
                  value={noteStyle}
                  onChange={(e) => setNoteStyle(e.target.value as NoteStyle)}
                >
                  {Object.entries(NOTE_STYLE_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </Select>
              </div>
              <Button onClick={handleDraftNotesLocal}>
                Preview Local Notes
              </Button>
              {geminiStatus.configured && (
                <Button
                  variant="secondary"
                  disabled={aiBusy}
                  onClick={() => void handleDraftNotesGemini()}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Generate with Gemini
                </Button>
              )}
            </div>

            {noteDrafts.length > 0 && (
              <div className="space-y-3 rounded-xl border border-border bg-muted/20 p-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold">
                    Preview & Edit ({noteDrafts.length} note draft) — Existing notes stay untouched
                  </span>
                  <Button
                    size="sm"
                    disabled={savingNotes}
                    onClick={() => void handleSaveNotes()}
                  >
                    <Check className="h-3.5 w-3.5" />
                    {savingNotes ? "Saving..." : "Save to Notes Library"}
                  </Button>
                </div>
                {noteDrafts.map((draft, i) => (
                  <div key={i} className="space-y-2 rounded-lg border border-border bg-card p-2.5">
                    <Input
                      value={draft.title}
                      onChange={(e) =>
                        setNoteDrafts((prev) =>
                          prev.map((d, idx) =>
                            idx === i ? { ...d, title: e.target.value } : d,
                          ),
                        )
                      }
                    />
                    <Textarea
                      rows={5}
                      value={draft.content}
                      onChange={(e) =>
                        setNoteDrafts((prev) =>
                          prev.map((d, idx) =>
                            idx === i ? { ...d, content: e.target.value } : d,
                          ),
                        )
                      }
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 2. FLASHCARDS GENERATOR */}
        {toolTab === "flashcards" && (
          <div className="space-y-3">
            <div className="grid gap-2 sm:grid-cols-3">
              <div className="space-y-1">
                <label className="text-xs font-medium">Focus Type</label>
                <Select
                  value={cardFocus}
                  onChange={(e) =>
                    setCardFocus(
                      e.target.value as
                        | "all"
                        | "definitions"
                        | "formulas"
                        | "dates"
                        | "facts",
                    )
                  }
                >
                  <option value="all">All (Terms, Formulas, Dates, Takeaways)</option>
                  <option value="definitions">Definitions & Key Terms</option>
                  <option value="formulas">Formulas</option>
                  <option value="dates">Historical Dates</option>
                  <option value="facts">Key Section Takeaways</option>
                </Select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium">Number of Cards</label>
                <Input
                  type="number"
                  min={1}
                  max={25}
                  value={cardCount}
                  onChange={(e) => setCardCount(Math.max(1, Number(e.target.value)))}
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium">Difficulty</label>
                <Select
                  value={cardDifficulty}
                  onChange={(e) =>
                    setCardDifficulty(
                      e.target.value as "easy" | "medium" | "hard",
                    )
                  }
                >
                  <option value="easy">Easy</option>
                  <option value="medium">Medium</option>
                  <option value="hard">Hard</option>
                </Select>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button onClick={handleDraftFlashcardsLocal}>
                Generate Local Flashcards
              </Button>
              {geminiStatus.configured && (
                <Button
                  variant="secondary"
                  disabled={aiBusy}
                  onClick={() => void handleDraftFlashcardsGemini()}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Generate with Gemini
                </Button>
              )}
            </div>

            {cardDrafts.length > 0 && (
              <div className="space-y-2 rounded-xl border border-border bg-muted/20 p-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold">
                    Preview & Edit ({cardDrafts.length} flashcards)
                  </span>
                  <Button
                    size="sm"
                    disabled={savingCards}
                    onClick={() => void handleSaveFlashcards()}
                  >
                    <Check className="h-3.5 w-3.5" />
                    {savingCards ? "Saving..." : "Save to Flashcards"}
                  </Button>
                </div>
                {cardDrafts.map((card, i) => (
                  <div
                    key={i}
                    className="grid gap-2 rounded-lg border border-border bg-card p-2.5 sm:grid-cols-2"
                  >
                    <Input
                      value={card.front}
                      placeholder="Front prompt"
                      onChange={(e) =>
                        setCardDrafts((prev) =>
                          prev.map((c, idx) =>
                            idx === i ? { ...c, front: e.target.value } : c,
                          ),
                        )
                      }
                    />
                    <Input
                      value={card.back}
                      placeholder="Back answer"
                      onChange={(e) =>
                        setCardDrafts((prev) =>
                          prev.map((c, idx) =>
                            idx === i ? { ...c, back: e.target.value } : c,
                          ),
                        )
                      }
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 3. QUIZ GENERATOR */}
        {toolTab === "quiz" && (
          <div className="space-y-3">
            <div className="grid gap-2 sm:grid-cols-3">
              <div className="space-y-1 sm:col-span-2">
                <label className="text-xs font-medium">Quiz Title</label>
                <Input
                  value={quizTitle}
                  onChange={(e) => setQuizTitle(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium">Questions</label>
                <Input
                  type="number"
                  min={1}
                  max={20}
                  value={quizCount}
                  onChange={(e) => setQuizCount(Math.max(1, Number(e.target.value)))}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs">
              <span className="font-medium">Question Types:</span>
              {(
                [
                  ["mcq", "Multiple Choice"],
                  ["true_false", "True / False"],
                  ["identification", "Identification"],
                  ["short_answer", "Short Answer"],
                ] as const
              ).map(([typeKey, label]) => {
                const checked = quizTypes.includes(typeKey);
                return (
                  <label key={typeKey} className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setQuizTypes((prev) =>
                          checked
                            ? prev.filter((t) => t !== typeKey)
                            : [...prev, typeKey],
                        )
                      }
                    />
                    {label}
                  </label>
                );
              })}
              <Select
                value={quizDifficulty}
                onChange={(e) =>
                  setQuizDifficulty(e.target.value as "easy" | "medium" | "hard")
                }
                className="w-28"
              >
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </Select>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button onClick={handleDraftQuizLocal}>
                Generate Grounded Quiz (Local)
              </Button>
              {geminiStatus.configured && (
                <Button
                  variant="secondary"
                  disabled={aiBusy}
                  onClick={() => void handleDraftQuizGemini()}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Generate with Gemini
                </Button>
              )}
            </div>

            {quizDrafts.length > 0 && (
              <div className="space-y-2 rounded-xl border border-border bg-muted/20 p-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold">
                    Preview ({quizDrafts.length} grounded questions ·{" "}
                    {quizOrigin === "gemini" ? "Gemini AI" : "Local Organizer"})
                  </span>
                  <Button
                    size="sm"
                    disabled={savingQuiz}
                    onClick={() => void handleSaveQuiz()}
                  >
                    <Check className="h-3.5 w-3.5" />
                    {savingQuiz ? "Saving..." : "Save Quiz"}
                  </Button>
                </div>
                {quizDrafts.map((q, i) => (
                  <div key={i} className="rounded-lg border border-border bg-card p-2.5 text-xs space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant="outline" className="uppercase text-[10px]">
                        {q.questionType.replace("_", " ")}
                      </Badge>
                      <span className="text-[11px] text-muted-foreground">
                        Source: {q.sourceReference}
                      </span>
                    </div>
                    <p className="font-medium">{q.prompt}</p>
                    <p className="text-emerald-600 dark:text-emerald-400">
                      Answer: {q.correctAnswer}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 4. PLANNER INTEGRATION */}
        {toolTab === "planner" && (
          <div className="space-y-3">
            <div className="grid gap-2 sm:grid-cols-2">
              <div className="space-y-1">
                <label className="text-xs font-medium">Target Completion Date</label>
                <Input
                  type="date"
                  value={targetDate}
                  onChange={(e) => {
                    setTargetDate(e.target.value);
                    setPlanDrafts([]);
                  }}
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium">Link to Examination (Optional)</label>
                <Select
                  value={linkedExamId}
                  onChange={(e) => {
                    setLinkedExamId(e.target.value);
                    setPlanDrafts([]);
                  }}
                >
                  <option value="">No specific exam</option>
                  {exams.map((ex) => (
                    <option key={ex.id} value={ex.id}>
                      {ex.title} ({ex.examDate})
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <Button onClick={handleDraftPlan}>
              Preview Study Plan Tasks
            </Button>

            {planDrafts.length > 0 && (
              <div className="space-y-2 rounded-xl border border-border bg-muted/20 p-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold">
                    Proposed Schedule ({planDrafts.length} tasks) — Nothing added until approved
                  </span>
                  <Button
                    size="sm"
                    disabled={savingPlan}
                    onClick={() => void handleApprovePlan()}
                  >
                    <Check className="h-3.5 w-3.5" />
                    {savingPlan ? "Adding..." : "Approve & Add to Planner"}
                  </Button>
                </div>
                {planDrafts.map((t, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between gap-2 rounded-lg border border-border bg-card px-2.5 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-medium truncate">{t.title}</p>
                      <p className="text-[11px] text-muted-foreground truncate">
                        {t.sourceReference} · Priority: {t.priority}
                      </p>
                    </div>
                    <Badge variant="outline">{t.dueDate ?? "Flexible"}</Badge>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 5. GROUNDED DOCUMENT Q&A */}
        {toolTab === "qa" && (
          <div className="space-y-3">
            <form
              onSubmit={(e) => void handleAskQuestion(e, false)}
              className="flex flex-wrap gap-2"
            >
              <Input
                className="flex-1 min-w-[220px]"
                placeholder={`Ask a question about "${material.title}"...`}
                value={questionText}
                onChange={(e) => setQuestionText(e.target.value)}
              />
              <Button type="submit">Search Document (Local)</Button>
              {geminiStatus.configured && (
                <Button
                  type="button"
                  variant="secondary"
                  disabled={aiBusy}
                  onClick={(e) => void handleAskQuestion(e, true)}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Ask Gemini
                </Button>
              )}
            </form>

            {qaResult && (
              <div className="rounded-xl border border-border bg-muted/20 p-3 text-xs space-y-2">
                <div className="flex items-center justify-between">
                  <Badge variant={qaResult.foundInDocument ? "success" : "warning"}>
                    {qaResult.foundInDocument
                      ? "From Uploaded Document"
                      : "Not Found in Document"}
                  </Badge>
                  <Badge variant="outline">
                    {qaResult.origin === "gemini"
                      ? "Gemini AI"
                      : "Local Document Search"}
                  </Badge>
                </div>
                <p className="whitespace-pre-wrap leading-relaxed text-foreground">
                  {qaResult.answerFromDocument}
                </p>
                {qaResult.citations.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {qaResult.citations.map((c, idx) => (
                      <Badge key={idx} variant="secondary" className="text-[10px]">
                        Cited: {c.sourceRef} ({c.title})
                      </Badge>
                    ))}
                  </div>
                )}
                {qaResult.additionalExplanation && (
                  <div className="border-t border-border pt-2 text-muted-foreground">
                    <span className="font-semibold text-foreground">
                      Additional Note / General Explanation:{" "}
                    </span>
                    {qaResult.additionalExplanation}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
