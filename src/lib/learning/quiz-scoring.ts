import type { QuizAttemptAnswer, QuizQuestion } from "@/types/study";

export interface ScoredQuizResult {
  score: number;
  totalQuestions: number;
  percentage: number;
  answers: QuizAttemptAnswer[];
}

/** Scores a quiz attempt against question definitions and builds detailed per-question review entries. */
export function scoreQuizSubmission(
  questions: QuizQuestion[],
  selectedByQuestionId: Record<string, string>,
): ScoredQuizResult {
  const answers: QuizAttemptAnswer[] = questions.map((question) => {
    const selectedAnswer = selectedByQuestionId[question.id] ?? "";
    const isCorrect = selectedAnswer === question.correctAnswer;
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
