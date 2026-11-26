import { beforeEach, describe, expect, test } from "vitest";
import { createGuestRepository } from "@/lib/repository/guest-storage";
import { scoreQuizSubmission } from "@/lib/learning/quiz-scoring";

describe("Phase 4 Learning Tools (Notes, Flashcards, Quizzes)", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  test("scores MCQ and True/False quiz submissions and builds per-question review", () => {
    const questions = [
      {
        id: "q1",
        quizId: "quiz-1",
        questionType: "mcq" as const,
        prompt: "What is 2 + 2?",
        options: ["3", "4", "5"],
        correctAnswer: "4",
        explanation: "Basic arithmetic.",
        orderIndex: 0,
      },
      {
        id: "q2",
        quizId: "quiz-1",
        questionType: "true_false" as const,
        prompt: "Water boils at 100°C at sea level.",
        options: ["True", "False"],
        correctAnswer: "True",
        explanation: "Standard boiling point.",
        orderIndex: 1,
      },
    ];

    const result = scoreQuizSubmission(questions, {
      q1: "3",
      q2: "True",
    });

    expect(result.score).toBe(1);
    expect(result.totalQuestions).toBe(2);
    expect(result.percentage).toBe(50);
    expect(result.answers[0]?.isCorrect).toBe(false);
    expect(result.answers[0]?.correctAnswer).toBe("4");
    expect(result.answers[1]?.isCorrect).toBe(true);
  });

  test("creates, updates, reviews, and cascades deletes for Notes, Flashcards, and Quizzes", async () => {
    const repo = createGuestRepository();

    const note = await repo.createNote({
      subjectId: null,
      title: "Cell Cycle",
      content: "Mitosis phases: PMAT",
      tags: ["biology"],
      isPinned: true,
    });
    await repo.updateNote(note.id, { content: "Mitosis phases: PMAT + Cytokinesis" });

    const card = await repo.createFlashcard({
      subjectId: null,
      topic: "Biology",
      front: "What does ATP stand for?",
      back: "Adenosine triphosphate",
    });
    await repo.updateFlashcard(card.id, {
      timesReviewed: 1,
      correctCount: 1,
      lastReviewedAt: new Date().toISOString(),
    });

    const quiz = await repo.createQuiz({
      subjectId: null,
      title: "Bio Quiz 1",
      description: "Quick check",
    });
    const question = await repo.createQuizQuestion({
      quizId: quiz.id,
      questionType: "true_false",
      prompt: "DNA is double-stranded.",
      options: ["True", "False"],
      correctAnswer: "True",
      explanation: "",
      orderIndex: 0,
    });
    await repo.recordQuizAttempt({
      quizId: quiz.id,
      score: 1,
      totalQuestions: 1,
      answers: [
        {
          questionId: question.id,
          selectedAnswer: "True",
          correctAnswer: "True",
          isCorrect: true,
        },
      ],
    });

    let snap = await repo.loadWorkspace();
    expect(snap.notes[0]?.content).toContain("Cytokinesis");
    expect(snap.flashcards[0]?.timesReviewed).toBe(1);
    expect(snap.quizAttempts).toHaveLength(1);

    await repo.deleteQuiz(quiz.id);
    snap = await repo.loadWorkspace();
    expect(snap.quizzes).toHaveLength(0);
    expect(snap.quizQuestions).toHaveLength(0);
    expect(snap.quizAttempts).toHaveLength(0);
  });
});
