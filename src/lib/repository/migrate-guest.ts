import type { SupabaseClient } from "@supabase/supabase-js";
import type { StudyWorkspaceSnapshot } from "./types";

export interface GuestItemCounts {
  subjects: number;
  tasks: number;
  examinations: number;
  studySessions: number;
  notes: number;
  flashcards: number;
  quizzes: number;
  total: number;
}

export function countGuestItems(snapshot: StudyWorkspaceSnapshot): GuestItemCounts {
  const counts = {
    subjects: snapshot.subjects.length,
    tasks: snapshot.tasks.length,
    examinations: snapshot.examinations.length,
    studySessions: snapshot.studySessions.length,
    notes: snapshot.notes.length,
    flashcards: snapshot.flashcards.length,
    quizzes: snapshot.quizzes.length,
  };
  return {
    ...counts,
    total:
      counts.subjects +
      counts.tasks +
      counts.examinations +
      counts.studySessions +
      counts.notes +
      counts.flashcards +
      counts.quizzes,
  };
}

export interface MigrationResult {
  migratedItems: number;
  error: string | null;
}

/**
 * Safely migrates guest localStorage data into an authenticated user's Supabase tables
 * in foreign-key dependency order. Uses client-generated UUIDs with upsert so retries are safe.
 */
export async function migrateGuestDataToSupabase(
  supabase: SupabaseClient,
  userId: string,
  guestData: StudyWorkspaceSnapshot,
): Promise<MigrationResult> {
  const counts = countGuestItems(guestData);
  if (counts.total === 0) {
    return { migratedItems: 0, error: null };
  }

  try {
    // 1. Subjects first (referenced by tasks, exams, notes, flashcards, quizzes, sessions)
    if (guestData.subjects.length > 0) {
      const { error } = await supabase.from("subjects").upsert(
        guestData.subjects.map((s) => ({
          id: s.id,
          user_id: userId,
          name: s.name,
          code: s.code,
          color: s.color,
          created_at: s.createdAt,
        })),
      );
      if (error) throw new Error(`Subjects migration failed: ${error.message}`);
    }

    // 2. Tasks
    if (guestData.tasks.length > 0) {
      const { error } = await supabase.from("tasks").upsert(
        guestData.tasks.map((t) => ({
          id: t.id,
          user_id: userId,
          subject_id: t.subjectId,
          title: t.title,
          description: t.description,
          priority: t.priority,
          completed: t.completed,
          due_date: t.dueDate,
          is_assignment: t.isAssignment,
          created_at: t.createdAt,
          completed_at: t.completedAt,
        })),
      );
      if (error) throw new Error(`Tasks migration failed: ${error.message}`);
    }

    // 3. Examinations
    if (guestData.examinations.length > 0) {
      const { error } = await supabase.from("examinations").upsert(
        guestData.examinations.map((e) => ({
          id: e.id,
          user_id: userId,
          subject_id: e.subjectId,
          title: e.title,
          exam_date: e.examDate,
          location: e.location,
          notes: e.notes,
          created_at: e.createdAt,
        })),
      );
      if (error) throw new Error(`Examinations migration failed: ${error.message}`);
    }

    // 4. Notes
    if (guestData.notes.length > 0) {
      const { error } = await supabase.from("notes").upsert(
        guestData.notes.map((n) => ({
          id: n.id,
          user_id: userId,
          subject_id: n.subjectId,
          title: n.title,
          content: n.content,
          tags: n.tags,
          is_pinned: n.isPinned,
          created_at: n.createdAt,
          updated_at: n.updatedAt,
        })),
      );
      if (error) throw new Error(`Notes migration failed: ${error.message}`);
    }

    // 5. Flashcards
    if (guestData.flashcards.length > 0) {
      const { error } = await supabase.from("flashcards").upsert(
        guestData.flashcards.map((f) => ({
          id: f.id,
          user_id: userId,
          subject_id: f.subjectId,
          topic: f.topic,
          front: f.front,
          back: f.back,
          times_reviewed: f.timesReviewed,
          correct_count: f.correctCount,
          last_reviewed_at: f.lastReviewedAt,
          created_at: f.createdAt,
        })),
      );
      if (error) throw new Error(`Flashcards migration failed: ${error.message}`);
    }

    // 6. Quizzes -> Quiz Questions -> Quiz Attempts
    if (guestData.quizzes.length > 0) {
      const { error } = await supabase.from("quizzes").upsert(
        guestData.quizzes.map((q) => ({
          id: q.id,
          user_id: userId,
          subject_id: q.subjectId,
          title: q.title,
          description: q.description,
          created_at: q.createdAt,
        })),
      );
      if (error) throw new Error(`Quizzes migration failed: ${error.message}`);
    }

    if (guestData.quizQuestions.length > 0) {
      const { error } = await supabase.from("quiz_questions").upsert(
        guestData.quizQuestions.map((qq) => ({
          id: qq.id,
          quiz_id: qq.quizId,
          user_id: userId,
          question_type: qq.questionType,
          prompt: qq.prompt,
          options: qq.options,
          correct_answer: qq.correctAnswer,
          explanation: qq.explanation,
          order_index: qq.orderIndex,
        })),
      );
      if (error)
        throw new Error(`Quiz questions migration failed: ${error.message}`);
    }

    if (guestData.quizAttempts.length > 0) {
      const { error } = await supabase.from("quiz_attempts").upsert(
        guestData.quizAttempts.map((qa) => ({
          id: qa.id,
          quiz_id: qa.quizId,
          user_id: userId,
          score: qa.score,
          total_questions: qa.totalQuestions,
          answers: qa.answers,
          completed_at: qa.completedAt,
        })),
      );
      if (error)
        throw new Error(`Quiz attempts migration failed: ${error.message}`);
    }

    // 7. Study Sessions (after subjects and tasks)
    if (guestData.studySessions.length > 0) {
      const { error } = await supabase.from("study_sessions").upsert(
        guestData.studySessions.map((ss) => ({
          id: ss.id,
          user_id: userId,
          subject_id: ss.subjectId,
          task_id: ss.taskId,
          session_type: ss.sessionType,
          planned_duration_seconds: ss.plannedDurationSeconds,
          actual_duration_seconds: ss.actualDurationSeconds,
          started_at: ss.startedAt,
          ended_at: ss.endedAt,
          completed: ss.completed,
          monitoring_enabled: ss.monitoringEnabled,
          monitoring_summary: ss.monitoringSummary,
        })),
      );
      if (error)
        throw new Error(`Study sessions migration failed: ${error.message}`);
    }

    return { migratedItems: counts.total, error: null };
  } catch (err) {
    return {
      migratedItems: 0,
      error: err instanceof Error ? err.message : "Unknown migration error",
    };
  }
}
