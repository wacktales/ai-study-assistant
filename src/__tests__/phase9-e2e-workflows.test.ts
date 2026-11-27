import { beforeEach, describe, expect, test, vi } from "vitest";
import { createGuestRepository } from "@/lib/repository/guest-storage";
import { scoreQuizSubmission } from "@/lib/learning/quiz-scoring";
import { computeProgressMetrics } from "@/lib/analytics/progress-metrics";
import { migrateGuestDataToSupabase } from "@/lib/repository/migrate-guest";
import type { SupabaseClient } from "@supabase/supabase-js";

describe("Phase 9 End-to-End Student Study Workflow", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  test("executes complete study lifecycle: subjects -> planner -> focus session -> learning -> analytics -> migration", async () => {
    const repo = createGuestRepository();

    // 1. Create Subject, Task, Exam
    const bio = await repo.createSubject({
      name: "AP Biology",
      code: "BIO-201",
      color: "#10b981",
    });
    const task = await repo.createTask({
      subjectId: bio.id,
      title: "Review enzyme kinetics",
      description: "Chapter 6 notes",
      priority: "high",
      completed: false,
      dueDate: "2026-12-01",
      isAssignment: true,
    });
    await repo.createExamination({
      subjectId: bio.id,
      title: "Biology Midterm",
      examDate: "2026-12-10",
      location: "Room 101",
      notes: "Units 1-4",
    });

    // 2. Record a monitored Focus session (1 hour = 3600s) and complete the task
    const now = new Date();
    await repo.recordStudySession({
      subjectId: bio.id,
      taskId: task.id,
      sessionType: "focus",
      plannedDurationSeconds: 3600,
      actualDurationSeconds: 3600,
      startedAt: new Date(now.getTime() - 3600 * 1000).toISOString(),
      endedAt: now.toISOString(),
      completed: true,
      monitoringEnabled: true,
      monitoringSummary: {
        activeMonitoringSeconds: 3550,
        faceMissingEvents: 1,
        lookingAwayEvents: 2,
        prolongedEyeClosureEvents: 0,
        drowsinessIndicators: 0,
        phoneDetectedEvents: 1,
        combinedDistractionIndicators: 3,
        alertEvents: 0,
      },
    });
    await repo.updateTask(task.id, { completed: true });

    // 3. Create Note, Flashcard, Quiz & Attempt
    await repo.createNote({
      subjectId: bio.id,
      title: "Enzymes",
      content: "Catalysts lower activation energy.",
      tags: ["biochem"],
      isPinned: true,
    });
    const card = await repo.createFlashcard({
      subjectId: bio.id,
      topic: "Enzymes",
      front: "What do catalysts alter?",
      back: "Activation energy",
    });
    await repo.updateFlashcard(card.id, { timesReviewed: 10, correctCount: 9 });

    const quiz = await repo.createQuiz({
      subjectId: bio.id,
      title: "Enzymes Quick Check",
      description: "",
    });
    const q1 = await repo.createQuizQuestion({
      quizId: quiz.id,
      questionType: "true_false",
      prompt: "Enzymes are consumed during reactions.",
      options: ["True", "False"],
      correctAnswer: "False",
      explanation: "Enzymes are reusable.",
      orderIndex: 0,
    });
    const scored = scoreQuizSubmission([q1], { [q1.id]: "False" });
    await repo.recordQuizAttempt({
      quizId: quiz.id,
      score: scored.score,
      totalQuestions: scored.totalQuestions,
      answers: scored.answers,
    });

    // 4. Verify live analytics and achievements reflect all activity
    const snapshot = await repo.loadWorkspace();
    const metrics = computeProgressMetrics(snapshot, now);
    expect(metrics.totalFocusMinutes).toBe(60);
    expect(metrics.completedTasksCount).toBe(1);
    expect(metrics.quizAveragePercentage).toBe(100);
    expect(metrics.achievements.find((a) => a.id === "one-hour")?.unlocked).toBe(
      true,
    );
    expect(metrics.achievements.find((a) => a.id === "quiz-ace")?.unlocked).toBe(
      true,
    );

    // 5. Verify full guest-to-cloud migration pushes all tables cleanly in order
    const migratedTables: string[] = [];
    const fakeSupabase = {
      from: vi.fn((table: string) => {
        migratedTables.push(table);
        return {
          upsert: vi.fn().mockResolvedValue({ error: null }),
        };
      }),
    } as unknown as SupabaseClient;

    const migration = await migrateGuestDataToSupabase(
      fakeSupabase,
      "user-final",
      snapshot,
    );
    expect(migration.error).toBeNull();
    expect(migration.migratedItems).toBe(7);
    expect(migratedTables).toEqual([
      "subjects",
      "tasks",
      "examinations",
      "notes",
      "flashcards",
      "quizzes",
      "quiz_questions",
      "quiz_attempts",
      "study_sessions",
    ]);
  });
});
