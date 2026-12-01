"use client";

import * as React from "react";
import {
  CheckCircle2,
  HelpCircle,
  History,
  Play,
  Plus,
  Trash2,
  XCircle,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input, Select, Textarea } from "@/components/ui/input";
import { ConfirmDialog, Dialog } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { useToast } from "@/components/ui/toast";
import { scoreQuizSubmission } from "@/lib/learning/quiz-scoring";
import type { Quiz, QuizAttempt, QuizQuestionType } from "@/types/study";

export function QuizzesWorkspace() {
  const {
    workspace,
    createQuiz,
    deleteQuiz,
    createQuizQuestion,
    deleteQuizQuestion,
    recordQuizAttempt,
  } = useWorkspace();
  const { showToast } = useToast();

  const subjects = workspace?.subjects ?? [];
  const quizzes = workspace?.quizzes ?? [];
  const allQuestions = workspace?.quizQuestions ?? [];
  const allAttempts = workspace?.quizAttempts ?? [];
  const materials = workspace?.studyMaterials ?? [];

  const [selectedQuizId, setSelectedQuizId] = React.useState<string | null>(
    null,
  );
  const [takingQuiz, setTakingQuiz] = React.useState(false);
  const [answersByQuestion, setAnswersByQuestion] = React.useState<
    Record<string, string>
  >({});
  const [latestAttempt, setLatestAttempt] = React.useState<QuizAttempt | null>(
    null,
  );

  // Create quiz modal
  const [quizModalOpen, setQuizModalOpen] = React.useState(false);
  const [quizTitle, setQuizTitle] = React.useState("");
  const [quizDesc, setQuizDesc] = React.useState("");
  const [quizSubjectId, setQuizSubjectId] = React.useState("");

  // Add question modal
  const [questionModalOpen, setQuestionModalOpen] = React.useState(false);
  const [qType, setQType] = React.useState<QuizQuestionType>("mcq");
  const [qPrompt, setQPrompt] = React.useState("");
  const [qOptions, setQOptions] = React.useState(["", "", "", ""]);
  const [qCorrect, setQCorrect] = React.useState("");
  const [qExplanation, setQExplanation] = React.useState("");

  const [deleteQuizTarget, setDeleteQuizTarget] = React.useState<Quiz | null>(
    null,
  );

  const activeQuiz = quizzes.find((q) => q.id === selectedQuizId) ?? null;
  const activeQuestions = activeQuiz
    ? allQuestions
        .filter((q) => q.quizId === activeQuiz.id)
        .sort((a, b) => a.orderIndex - b.orderIndex)
    : [];
  const activeAttempts = activeQuiz
    ? allAttempts.filter((a) => a.quizId === activeQuiz.id)
    : [];

  async function handleCreateQuiz(e: React.FormEvent) {
    e.preventDefault();
    if (!quizTitle.trim()) return;
    const quiz = await createQuiz({
      title: quizTitle.trim(),
      description: quizDesc.trim(),
      subjectId: quizSubjectId || null,
    });
    setQuizTitle("");
    setQuizDesc("");
    setQuizModalOpen(false);
    setSelectedQuizId(quiz.id);
    showToast({ title: "Quiz created", type: "success" });
  }

  async function handleCreateQuestion(e: React.FormEvent) {
    e.preventDefault();
    if (!activeQuiz || !qPrompt.trim()) return;

    const isTextType =
      qType === "identification" || qType === "short_answer";
    const options =
      qType === "true_false"
        ? ["True", "False"]
        : isTextType
          ? []
          : qOptions.map((o) => o.trim()).filter(Boolean);

    if (!isTextType && options.length < 2) {
      showToast({
        title: "Need at least 2 options",
        type: "error",
      });
      return;
    }

    if (isTextType && !qCorrect.trim()) {
      showToast({
        title: "Please enter the expected correct answer",
        type: "error",
      });
      return;
    }

    const correctAnswer = isTextType
      ? qCorrect.trim()
      : options.includes(qCorrect)
        ? qCorrect
        : options[0];

    await createQuizQuestion({
      quizId: activeQuiz.id,
      questionType: qType,
      prompt: qPrompt.trim(),
      options,
      correctAnswer,
      explanation: qExplanation.trim(),
      orderIndex: activeQuestions.length,
    });

    setQPrompt("");
    setQOptions(["", "", "", ""]);
    setQCorrect("");
    setQExplanation("");
    setQuestionModalOpen(false);
    showToast({ title: "Question added", type: "success" });
  }

  function startQuizAttempt() {
    setAnswersByQuestion({});
    setLatestAttempt(null);
    setTakingQuiz(true);
  }

  async function handleSubmitQuiz(e: React.FormEvent) {
    e.preventDefault();
    if (!activeQuiz || activeQuestions.length === 0) return;

    const result = scoreQuizSubmission(activeQuestions, answersByQuestion);
    const attempt = await recordQuizAttempt({
      quizId: activeQuiz.id,
      score: result.score,
      totalQuestions: result.totalQuestions,
      answers: result.answers,
    });
    setLatestAttempt(attempt);
    setTakingQuiz(false);
    showToast({
      title: `Quiz scored: ${result.score} / ${result.totalQuestions} (${result.percentage}%)`,
      type: result.percentage >= 70 ? "success" : "info",
    });
  }

  // Active Quiz Taking View
  if (activeQuiz && takingQuiz) {
    return (
      <Card className="mx-auto max-w-3xl">
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>{activeQuiz.title}</CardTitle>
            <CardDescription>
              Answer all {activeQuestions.length} question(s) and submit to see
              detailed feedback
            </CardDescription>
          </div>
          <Button variant="ghost" onClick={() => setTakingQuiz(false)}>
            Cancel
          </Button>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmitQuiz} className="space-y-6">
            {activeQuestions.map((q, idx) => (
              <div
                key={q.id}
                className="rounded-xl border border-border p-4 space-y-3"
              >
                <p className="text-sm font-semibold">
                  {idx + 1}. {q.prompt}
                </p>
                {q.questionType === "identification" ||
                q.questionType === "short_answer" ? (
                  <Input
                    aria-label={`Answer for question ${idx + 1}`}
                    placeholder={
                      q.questionType === "identification"
                        ? "Type the exact term..."
                        : "Write your brief answer..."
                    }
                    value={answersByQuestion[q.id] ?? ""}
                    onChange={(e) =>
                      setAnswersByQuestion((prev) => ({
                        ...prev,
                        [q.id]: e.target.value,
                      }))
                    }
                    required
                  />
                ) : (
                  <div className="space-y-2">
                    {q.options.map((opt) => (
                      <label
                        key={opt}
                        className="flex items-center gap-2.5 rounded-lg border border-border px-3 py-2 text-sm cursor-pointer hover:bg-muted/50"
                      >
                        <input
                          type="radio"
                          name={`q-${q.id}`}
                          value={opt}
                          checked={answersByQuestion[q.id] === opt}
                          onChange={() =>
                            setAnswersByQuestion((prev) => ({
                              ...prev,
                              [q.id]: opt,
                            }))
                          }
                          required
                        />
                        <span>{opt}</span>
                      </label>
                    ))}
                  </div>
                )}
              </div>
            ))}
            <Button type="submit" size="lg">
              Submit Answers & Score
            </Button>
          </form>
        </CardContent>
      </Card>
    );
  }

  // Selected Quiz Detail + Review View
  if (activeQuiz) {
    const incorrectReview = latestAttempt
      ? latestAttempt.answers.filter((a) => !a.isCorrect)
      : [];

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setSelectedQuizId(null);
                setLatestAttempt(null);
              }}
              className="mb-1 px-0"
            >
              ← All Quizzes
            </Button>
            <h3 className="text-xl font-bold">{activeQuiz.title}</h3>
            <p className="text-sm text-muted-foreground">
              {activeQuiz.description || "Custom self-test quiz"}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              onClick={() => setQuestionModalOpen(true)}
            >
              <Plus className="h-4 w-4" />
              Add Question
            </Button>
            <Button
              disabled={activeQuestions.length === 0}
              onClick={startQuizAttempt}
            >
              <Play className="h-4 w-4" />
              Start Quiz ({activeQuestions.length})
            </Button>
          </div>
        </div>

        {/* Latest Attempt Feedback & Incorrect Review */}
        {latestAttempt && (
          <Card className="border-primary/40">
            <CardHeader>
              <CardTitle>
                Results: {latestAttempt.score} / {latestAttempt.totalQuestions}{" "}
                (
                {Math.round(
                  (latestAttempt.score / latestAttempt.totalQuestions) * 100,
                )}
                %)
              </CardTitle>
              <CardDescription>
                {incorrectReview.length === 0
                  ? "Perfect score! Every question answered correctly."
                  : `Review ${incorrectReview.length} missed question(s) below:`}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {latestAttempt.answers.map((ans) => {
                const q = activeQuestions.find((item) => item.id === ans.questionId);
                if (!q) return null;
                return (
                  <div
                    key={ans.questionId}
                    className={`rounded-xl border p-3.5 text-sm space-y-1 ${
                      ans.isCorrect
                        ? "border-emerald-500/30 bg-emerald-500/5"
                        : "border-red-500/30 bg-red-500/5"
                    }`}
                  >
                    <div className="flex items-center gap-2 font-medium">
                      {ans.isCorrect ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
                      ) : (
                        <XCircle className="h-4 w-4 text-red-500 shrink-0" />
                      )}
                      <span>{q.prompt}</span>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Your answer:{" "}
                      <strong>{ans.selectedAnswer || "None"}</strong> · Correct
                      answer: <strong>{ans.correctAnswer}</strong>
                      {q.sourceReference ? ` · Ref: ${q.sourceReference}` : ""}
                    </p>
                    {q.explanation && (
                      <p className="text-xs text-muted-foreground">
                        Explanation: {q.explanation}
                      </p>
                    )}
                  </div>
                );
              })}
            </CardContent>
          </Card>
        )}

        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>Questions ({activeQuestions.length})</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {activeQuestions.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No questions yet. Add Multiple Choice or True/False questions
                  to begin.
                </p>
              ) : (
                activeQuestions.map((q, idx) => (
                  <div
                    key={q.id}
                    className="flex items-start justify-between gap-3 rounded-xl border border-border p-3.5"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <Badge variant="secondary">
                          {q.questionType === "true_false"
                            ? "True / False"
                            : q.questionType === "identification"
                              ? "Identification"
                              : q.questionType === "short_answer"
                                ? "Short Answer"
                                : "Multiple Choice"}
                        </Badge>
                        {q.sourceReference && (
                          <Badge variant="outline" className="text-[10px]">
                            {q.sourceReference}
                          </Badge>
                        )}
                        <span className="text-sm font-medium">
                          {idx + 1}. {q.prompt}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Answer: {q.correctAnswer}
                      </p>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Delete question"
                      onClick={() => void deleteQuizQuestion(q.id)}
                    >
                      <Trash2 className="h-4 w-4 text-muted-foreground hover:text-destructive" />
                    </Button>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <History className="h-4 w-4 text-primary" />
                Attempt History
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {activeAttempts.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No attempts recorded yet.
                </p>
              ) : (
                activeAttempts.map((att) => (
                  <div
                    key={att.id}
                    className="flex items-center justify-between rounded-lg border border-border px-3 py-2 text-xs"
                  >
                    <span>{att.completedAt.slice(0, 10)}</span>
                    <Badge>
                      {att.score}/{att.totalQuestions} (
                      {Math.round((att.score / att.totalQuestions) * 100)}%)
                    </Badge>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>

        <Dialog
          open={questionModalOpen}
          onOpenChange={setQuestionModalOpen}
          title="Add Quiz Question"
        >
          <form onSubmit={handleCreateQuestion} className="space-y-3">
            <div className="space-y-1">
              <label htmlFor="q-type" className="text-xs font-medium">
                Question Type
              </label>
              <Select
                id="q-type"
                value={qType}
                onChange={(e) => {
                  const next = e.target.value as QuizQuestionType;
                  setQType(next);
                  setQCorrect(next === "true_false" ? "True" : "");
                }}
              >
                <option value="mcq">Multiple Choice</option>
                <option value="true_false">True / False</option>
                <option value="identification">Identification</option>
                <option value="short_answer">Short Answer</option>
              </Select>
            </div>
            <div className="space-y-1">
              <label htmlFor="q-prompt" className="text-xs font-medium">
                Question Prompt
              </label>
              <Textarea
                id="q-prompt"
                placeholder="Enter your question..."
                value={qPrompt}
                onChange={(e) => setQPrompt(e.target.value)}
                required
              />
            </div>

            {qType === "mcq" ? (
              <div className="space-y-2">
                <span className="text-xs font-medium">
                  Answer Choices (enter 2–4 options)
                </span>
                {qOptions.map((opt, idx) => (
                  <Input
                    key={idx}
                    placeholder={`Option ${idx + 1}`}
                    value={opt}
                    onChange={(e) => {
                      const copy = [...qOptions];
                      copy[idx] = e.target.value;
                      setQOptions(copy);
                    }}
                  />
                ))}
                <div className="space-y-1">
                  <label htmlFor="q-correct" className="text-xs font-medium">
                    Correct Option
                  </label>
                  <Select
                    id="q-correct"
                    value={qCorrect}
                    onChange={(e) => setQCorrect(e.target.value)}
                  >
                    <option value="">Select correct choice</option>
                    {qOptions
                      .map((o) => o.trim())
                      .filter(Boolean)
                      .map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                  </Select>
                </div>
              </div>
            ) : qType === "true_false" ? (
              <div className="space-y-1">
                <label htmlFor="q-tf" className="text-xs font-medium">
                  Correct Answer
                </label>
                <Select
                  id="q-tf"
                  value={qCorrect || "True"}
                  onChange={(e) => setQCorrect(e.target.value)}
                >
                  <option value="True">True</option>
                  <option value="False">False</option>
                </Select>
              </div>
            ) : (
              <div className="space-y-1">
                <label htmlFor="q-text-answer" className="text-xs font-medium">
                  Expected Answer
                </label>
                <Input
                  id="q-text-answer"
                  placeholder="Enter expected answer..."
                  value={qCorrect}
                  onChange={(e) => setQCorrect(e.target.value)}
                  required
                />
              </div>
            )}

            <div className="space-y-1">
              <label htmlFor="q-exp" className="text-xs font-medium">
                Explanation (Optional)
              </label>
              <Input
                id="q-exp"
                placeholder="Why is this the correct answer?"
                value={qExplanation}
                onChange={(e) => setQExplanation(e.target.value)}
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                variant="outline"
                onClick={() => setQuestionModalOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit">Add Question</Button>
            </div>
          </form>
        </Dialog>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          Build self-check quizzes with Multiple Choice and True/False questions.
        </p>
        <Button onClick={() => setQuizModalOpen(true)}>
          <Plus className="h-4 w-4" />
          New Quiz
        </Button>
      </div>

      {quizzes.length === 0 ? (
        <EmptyState
          icon={<HelpCircle className="h-6 w-6" />}
          title="No quizzes created yet"
          description="Create custom Multiple Choice and True/False quizzes to test your knowledge and review wrong answers."
          action={
            <Button onClick={() => setQuizModalOpen(true)}>
              <Plus className="h-4 w-4" />
              Create First Quiz
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {quizzes.map((quiz) => {
            const subj = subjects.find((s) => s.id === quiz.subjectId);
            const qCount = allQuestions.filter(
              (q) => q.quizId === quiz.id,
            ).length;
            const attempts = allAttempts.filter((a) => a.quizId === quiz.id);
            return (
              <Card key={quiz.id}>
                <CardHeader>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <CardTitle className="text-base">{quiz.title}</CardTitle>
                      <CardDescription>
                        {subj?.name ?? "General"} · {qCount} question(s)
                        {quiz.sourceMaterialId
                          ? ` · Source: ${
                              materials.find((m) => m.id === quiz.sourceMaterialId)
                                ?.title ?? "Material"
                            }`
                          : ""}
                      </CardDescription>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Delete quiz ${quiz.title}`}
                      onClick={() => setDeleteQuizTarget(quiz)}
                    >
                      <Trash2 className="h-4 w-4 text-muted-foreground hover:text-destructive" />
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  {quiz.description && (
                    <p className="text-xs text-muted-foreground">
                      {quiz.description}
                    </p>
                  )}
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-muted-foreground">
                      {attempts.length} attempt(s)
                    </span>
                    <Button
                      size="sm"
                      onClick={() => setSelectedQuizId(quiz.id)}
                    >
                      Open Quiz
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <Dialog
        open={quizModalOpen}
        onOpenChange={setQuizModalOpen}
        title="Create Quiz"
      >
        <form onSubmit={handleCreateQuiz} className="space-y-3">
          <div className="space-y-1">
            <label htmlFor="quiz-title" className="text-xs font-medium">
              Quiz Title
            </label>
            <Input
              id="quiz-title"
              placeholder="AP Biology Chapter 6 Self-Check"
              value={quizTitle}
              onChange={(e) => setQuizTitle(e.target.value)}
              required
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="quiz-subject" className="text-xs font-medium">
              Subject
            </label>
            <Select
              id="quiz-subject"
              value={quizSubjectId}
              onChange={(e) => setQuizSubjectId(e.target.value)}
            >
              <option value="">General</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1">
            <label htmlFor="quiz-desc" className="text-xs font-medium">
              Description (Optional)
            </label>
            <Textarea
              id="quiz-desc"
              placeholder="Covers enzyme kinetics and ATP..."
              value={quizDesc}
              onChange={(e) => setQuizDesc(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setQuizModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Create Quiz</Button>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteQuizTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteQuizTarget(null);
        }}
        title="Delete quiz?"
        description={`This removes "${deleteQuizTarget?.title ?? ""}" along with its questions and attempt history.`}
        confirmLabel="Delete"
        destructive
        onConfirm={async () => {
          if (!deleteQuizTarget) return;
          await deleteQuiz(deleteQuizTarget.id);
          setDeleteQuizTarget(null);
        }}
      />
    </div>
  );
}
