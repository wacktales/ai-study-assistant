import type { QuizAttemptAnswer, QuizQuestion } from "@/types/study";

export interface ScoredQuizResult {
  score: number;
  totalQuestions: number;
  percentage: number;
  answers: QuizAttemptAnswer[];
}

function normalizeAnswer(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^\w\s]/g, "")
    .replace(/\s+/g, " ");
}

function isTextAnswerCorrect(userAnswer: string, expectedAnswer: string): boolean {
  const userNorm = normalizeAnswer(userAnswer);
  const expectedNorm = normalizeAnswer(expectedAnswer);
  if (!userNorm || !expectedNorm) return false;
  if (userNorm === expectedNorm) return true;

  // For short-answer questions: check if user included the essential key words
  const expectedWords = expectedNorm.split(" ").filter((w) => w.length >= 4);
  if (expectedWords.length === 0) return false;
  const matched = expectedWords.filter((w) => userNorm.includes(w));
  return matched.length / expectedWords.length >= 0.7;
}

/** Scores a quiz attempt against question definitions and builds detailed per-question review entries. */
export function scoreQuizSubmission(
  questions: QuizQuestion[],
  selectedByQuestionId: Record<string, string>,
): ScoredQuizResult {
  const answers: QuizAttemptAnswer[] = questions.map((question) => {
    const selectedAnswer = selectedByQuestionId[question.id] ?? "";
    const isCorrect =
      question.questionType === "identification" ||
      question.questionType === "short_answer"
        ? isTextAnswerCorrect(selectedAnswer, question.correctAnswer)
        : selectedAnswer === question.correctAnswer;

    return {
      questionId: question.id,
      selectedAnswer,
      correctAnswer: question.correctAnswer,
      isCorrect,
    };
  });

  const score = answers.filter((a) => a.isCorrect).length;
  const totalQuestions = questions.length;
  const percentage =
    totalQuestions > 0 ? Math.round((score / totalQuestions) * 100) : 0;

  return { score, totalQuestions, percentage, answers };
}
