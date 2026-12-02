import type { SupabaseClient } from "@supabase/supabase-js";
import {
  DEFAULT_PREFERENCES,
  type StudyRepository,
  type StudyWorkspaceSnapshot,
} from "./types";
import type {
  ContentOrigin,
  Examination,
  Flashcard,
  MaterialFileExtension,
  MaterialFormula,
  MaterialKeyTerm,
  MaterialStatus,
  MonitoringSessionSummary,
  ProcessingOrigin,
  Quiz,
  QuizAttempt,
  QuizAttemptAnswer,
  QuizQuestion,
  StudyMaterial,
  StudyMaterialSection,
  StudyNote,
  StudySession,
  StudyTask,
  Subject,
  UserPreferences,
  UserProfile,
} from "@/types/study";

async function requireUserId(supabase: SupabaseClient): Promise<string> {
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user) {
    throw new Error("You must be signed in to perform this action.");
  }
  return user.id;
}

export function createSupabaseRepository(
  supabase: SupabaseClient,
): StudyRepository {
  return {
    async loadWorkspace(): Promise<StudyWorkspaceSnapshot> {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();
      if (userError || !user) {
        throw new Error("Not authenticated");
      }

      const [
        profileRes,
        prefRes,
        subjectsRes,
        tasksRes,
        examsRes,
        sessionsRes,
        notesRes,
        flashcardsRes,
        quizzesRes,
        questionsRes,
        attemptsRes,
        materialsRes,
        sectionsRes,
      ] = await Promise.all([
        supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
        supabase
          .from("preferences")
          .select("*")
          .eq("user_id", user.id)
          .maybeSingle(),
        supabase
          .from("subjects")
          .select("*")
          .order("created_at", { ascending: true }),
        supabase
          .from("tasks")
          .select("*")
          .order("created_at", { ascending: false }),
        supabase
          .from("examinations")
          .select("*")
          .order("exam_date", { ascending: true }),
        supabase
          .from("study_sessions")
          .select("*")
          .order("started_at", { ascending: false }),
        supabase
          .from("notes")
          .select("*")
          .order("updated_at", { ascending: false }),
        supabase
          .from("flashcards")
          .select("*")
          .order("created_at", { ascending: false }),
        supabase
          .from("quizzes")
          .select("*")
          .order("created_at", { ascending: false }),
        supabase
          .from("quiz_questions")
          .select("*")
          .order("order_index", { ascending: true }),
        supabase
          .from("quiz_attempts")
          .select("*")
          .order("completed_at", { ascending: false }),
        supabase
          .from("study_materials")
          .select("*")
          .order("updated_at", { ascending: false }),
        supabase
          .from("study_material_sections")
          .select("*")
          .order("section_index", { ascending: true }),
      ]);

      const profileRow = profileRes.data;
      const profile: UserProfile = {
        id: user.id,
        email: user.email ?? profileRow?.email ?? null,
        fullName:
          profileRow?.full_name ??
          (user.user_metadata?.full_name as string | undefined) ??
          "Student",
        educationLevel: profileRow?.education_level ?? "High School",
        avatarUrl: profileRow?.avatar_url ?? null,
        isGuest: false,
      };

      const prefRow = prefRes.data;
      const preferences: UserPreferences = prefRow
        ? {
            theme: prefRow.theme ?? DEFAULT_PREFERENCES.theme,
            focusMinutes: prefRow.focus_minutes ?? DEFAULT_PREFERENCES.focusMinutes,
            shortBreakMinutes:
              prefRow.short_break_minutes ?? DEFAULT_PREFERENCES.shortBreakMinutes,
            longBreakMinutes:
              prefRow.long_break_minutes ?? DEFAULT_PREFERENCES.longBreakMinutes,
            focusDurationSeconds: prefRow.focus_duration_seconds,
            shortBreakDurationSeconds: prefRow.short_break_duration_seconds,
            longBreakDurationSeconds: prefRow.long_break_duration_seconds,
            longBreakInterval:
              prefRow.long_break_interval ?? DEFAULT_PREFERENCES.longBreakInterval,
            dailyGoalMinutes:
              prefRow.daily_goal_minutes ?? DEFAULT_PREFERENCES.dailyGoalMinutes,
            soundNotifications:
              prefRow.sound_notifications ??
              DEFAULT_PREFERENCES.soundNotifications,
            browserNotifications:
              prefRow.browser_notifications ??
              DEFAULT_PREFERENCES.browserNotifications,
            webcamMonitoringDefault:
              prefRow.webcam_monitoring_default ??
              DEFAULT_PREFERENCES.webcamMonitoringDefault,
            mlFeatureFlags: {
              ...DEFAULT_PREFERENCES.mlFeatureFlags,
              ...(prefRow.ml_feature_flags ?? {}),
            },
            distractionAlarmEnabled:
              prefRow.distraction_alarm_enabled ??
              DEFAULT_PREFERENCES.distractionAlarmEnabled,
            distractionAlarmSoundEnabled:
              prefRow.distraction_alarm_sound_enabled ??
              DEFAULT_PREFERENCES.distractionAlarmSoundEnabled,
            distractionAlarmSensitivity:
              prefRow.distraction_alarm_sensitivity ??
              DEFAULT_PREFERENCES.distractionAlarmSensitivity,
          }
        : { ...DEFAULT_PREFERENCES };

      return {
        version: 1,
        profile,
        preferences,
        subjects: (subjectsRes.data ?? []).map((row) => ({
          id: row.id,
          name: row.name,
          code: row.code ?? "",
          color: row.color ?? "#6366f1",
          createdAt: row.created_at,
        })),
        tasks: (tasksRes.data ?? []).map((row) => ({
          id: row.id,
          subjectId: row.subject_id,
          title: row.title,
          description: row.description ?? "",
          priority: row.priority,
          completed: row.completed,
          dueDate: row.due_date,
          isAssignment: row.is_assignment,
          sourceMaterialId: row.source_material_id ?? null,
          sourceReference: row.source_reference ?? null,
          linkedExamId: row.linked_exam_id ?? null,
          createdAt: row.created_at,
          completedAt: row.completed_at,
        })),
        examinations: (examsRes.data ?? []).map((row) => ({
          id: row.id,
          subjectId: row.subject_id,
          title: row.title,
          examDate: row.exam_date,
          location: row.location ?? "",
          notes: row.notes ?? "",
          createdAt: row.created_at,
        })),
        studySessions: (sessionsRes.data ?? []).map((row) => ({
          id: row.id,
          subjectId: row.subject_id,
          taskId: row.task_id,
          sessionType: row.session_type,
          plannedDurationSeconds: row.planned_duration_seconds,
          actualDurationSeconds: row.actual_duration_seconds,
          startedAt: row.started_at,
          endedAt: row.ended_at,
          completed: row.completed,
          monitoringEnabled: row.monitoring_enabled,
          monitoringSummary:
            (row.monitoring_summary as MonitoringSessionSummary | null) ?? null,
        })),
        notes: (notesRes.data ?? []).map((row) => ({
          id: row.id,
          subjectId: row.subject_id,
          title: row.title,
          content: row.content ?? "",
          tags: row.tags ?? [],
          isPinned: row.is_pinned ?? false,
          sourceMaterialId: row.source_material_id ?? null,
          sourceReference: row.source_reference ?? null,
          generatedBy: (row.generated_by as ContentOrigin | undefined) ?? "manual",
          createdAt: row.created_at,
          updatedAt: row.updated_at,
        })),
        flashcards: (flashcardsRes.data ?? []).map((row) => ({
          id: row.id,
          subjectId: row.subject_id,
          topic: row.topic ?? "General",
          front: row.front,
          back: row.back,
          timesReviewed: row.times_reviewed ?? 0,
          correctCount: row.correct_count ?? 0,
          lastReviewedAt: row.last_reviewed_at,
          sourceMaterialId: row.source_material_id ?? null,
          sourceReference: row.source_reference ?? null,
          difficulty: (row.difficulty as "easy" | "medium" | "hard" | undefined) ?? "medium",
          generatedBy: (row.generated_by as ContentOrigin | undefined) ?? "manual",
          createdAt: row.created_at,
        })),
        quizzes: (quizzesRes.data ?? []).map((row) => ({
          id: row.id,
          subjectId: row.subject_id,
          title: row.title,
          description: row.description ?? "",
          sourceMaterialId: row.source_material_id ?? null,
          generatedBy: (row.generated_by as ContentOrigin | undefined) ?? "manual",
          createdAt: row.created_at,
        })),
        quizQuestions: (questionsRes.data ?? []).map((row) => ({
          id: row.id,
          quizId: row.quiz_id,
          questionType: row.question_type,
          prompt: row.prompt,
          options: (row.options as string[]) ?? [],
          correctAnswer: row.correct_answer,
          explanation: row.explanation ?? "",
          orderIndex: row.order_index ?? 0,
          sourceReference: row.source_reference ?? null,
        })),
        quizAttempts: (attemptsRes.data ?? []).map((row) => ({
          id: row.id,
          quizId: row.quiz_id,
          score: row.score,
          totalQuestions: row.total_questions,
          answers: (row.answers as QuizAttemptAnswer[]) ?? [],
          completedAt: row.completed_at,
        })),
        studyMaterials: (materialsRes.data ?? []).map((row) => ({
          id: row.id,
          subjectId: row.subject_id ?? null,
          folder: row.folder ?? "General",
          title: row.title,
          fileName: row.file_name,
          fileExtension: row.file_extension as MaterialFileExtension,
          mimeType: row.mime_type ?? "application/octet-stream",
          fileSizeBytes: Number(row.file_size_bytes ?? 0),
          storagePath: row.storage_path ?? null,
          status: (row.status as MaterialStatus) ?? "ready",
          errorMessage: row.error_message ?? null,
          pageOrSlideCount: row.page_or_slide_count ?? null,
          wordCount: row.word_count ?? 0,
          processingOrigin: (row.processing_origin as ProcessingOrigin) ?? "local",
          summary: row.summary ?? "",
          keyTopics: (row.key_topics as string[]) ?? [],
          glossaryTerms: (row.glossary_terms as MaterialKeyTerm[]) ?? [],
          formulas: (row.formulas as MaterialFormula[]) ?? [],
          examTopics: (row.exam_topics as string[]) ?? [],
          lastStudiedAt: row.last_studied_at ?? null,
          createdAt: row.created_at,
          updatedAt: row.updated_at,
        })),
        studyMaterialSections: (sectionsRes.data ?? []).map((row) => ({
          id: row.id,
          materialId: row.material_id,
          sectionIndex: row.section_index ?? 0,
          title: row.title,
          sourceRef: row.source_ref ?? "Section 1",
          content: row.content ?? "",
          summary: row.summary ?? "",
          keyTerms: (row.key_terms as MaterialKeyTerm[]) ?? [],
          formulas: (row.formulas as string[]) ?? [],
          isExamRelevant: row.is_exam_relevant ?? false,
          studied: row.studied ?? false,
          origin: (row.origin as ProcessingOrigin) ?? "local",
        })),
      };
    },

    async updateProfile(patch) {
      const userId = await requireUserId(supabase);
      const { data, error } = await supabase
        .from("profiles")
        .upsert({
          id: userId,
          full_name: patch.fullName,
          education_level: patch.educationLevel,
          updated_at: new Date().toISOString(),
        })
        .select()
        .single();
      if (error) throw new Error(error.message);
      return {
        id: data.id,
        email: data.email ?? null,
        fullName: data.full_name,
        educationLevel: data.education_level,
        avatarUrl: data.avatar_url ?? null,
        isGuest: false,
      };
    },

    async updatePreferences(patch) {
      const userId = await requireUserId(supabase);
      const current = await this.loadWorkspace();
      const merged: UserPreferences = {
        ...current.preferences,
        ...patch,
        mlFeatureFlags: {
          ...current.preferences.mlFeatureFlags,
          ...(patch.mlFeatureFlags ?? {}),
        },
      };
      const { error } = await supabase.from("preferences").upsert({
        user_id: userId,
        theme: merged.theme,
        focus_minutes: merged.focusMinutes,
        short_break_minutes: merged.shortBreakMinutes,
        long_break_minutes: merged.longBreakMinutes,
        ...(patch.focusDurationSeconds !== undefined && {
          focus_duration_seconds: patch.focusDurationSeconds,
        }),
        ...(patch.shortBreakDurationSeconds !== undefined && {
          short_break_duration_seconds: patch.shortBreakDurationSeconds,
        }),
        ...(patch.longBreakDurationSeconds !== undefined && {
          long_break_duration_seconds: patch.longBreakDurationSeconds,
        }),
        long_break_interval: merged.longBreakInterval,
        daily_goal_minutes: merged.dailyGoalMinutes,
        sound_notifications: merged.soundNotifications,
        browser_notifications: merged.browserNotifications,
        webcam_monitoring_default: merged.webcamMonitoringDefault,
        distraction_alarm_enabled: merged.distractionAlarmEnabled,
        distraction_alarm_sound_enabled: merged.distractionAlarmSoundEnabled,
        distraction_alarm_sensitivity: merged.distractionAlarmSensitivity,
        ml_feature_flags: merged.mlFeatureFlags,
        updated_at: new Date().toISOString(),
      });
      if (error) throw new Error(error.message);
      return merged;
    },

    async createSubject(input): Promise<Subject> {
      const userId = await requireUserId(supabase);
      const { data, error } = await supabase
        .from("subjects")
        .insert({
          user_id: userId,
          name: input.name,
          code: input.code,
          color: input.color,
        })
        .select()
        .single();
      if (error) throw new Error(error.message);
      return {
        id: data.id,
        name: data.name,
        code: data.code ?? "",
        color: data.color ?? "#6366f1",
        createdAt: data.created_at,
      };
    },

    async deleteSubject(id) {
      const userId = await requireUserId(supabase);
      const { error } = await supabase
        .from("subjects")
        .delete()
        .eq("id", id)
        .eq("user_id", userId);
      if (error) throw new Error(error.message);
    },

    async createTask(input): Promise<StudyTask> {
      const userId = await requireUserId(supabase);
      const { data, error } = await supabase
        .from("tasks")
        .insert({
          user_id: userId,
          subject_id: input.subjectId,
          title: input.title,
          description: input.description,
          priority: input.priority,
          completed: input.completed,
          due_date: input.dueDate,
          is_assignment: input.isAssignment,
          source_material_id: input.sourceMaterialId ?? null,
          source_reference: input.sourceReference ?? null,
          linked_exam_id: input.linkedExamId ?? null,
          completed_at: input.completed ? new Date().toISOString() : null,
        })
        .select()
        .single();
      if (error) throw new Error(error.message);
      return {
        id: data.id,
        subjectId: data.subject_id,
        title: data.title,
        description: data.description ?? "",
        priority: data.priority,
        completed: data.completed,
        dueDate: data.due_date,
        isAssignment: data.is_assignment,
        sourceMaterialId: data.source_material_id ?? null,
        sourceReference: data.source_reference ?? null,
        linkedExamId: data.linked_exam_id ?? null,
        createdAt: data.created_at,
        completedAt: data.completed_at,
      };
    },

    async updateTask(id, patch): Promise<StudyTask> {
      const userId = await requireUserId(supabase);
      const updatePayload: Record<string, unknown> = {};
      if (patch.title !== undefined) updatePayload.title = patch.title;
      if (patch.description !== undefined)
        updatePayload.description = patch.description;
      if (patch.subjectId !== undefined)
        updatePayload.subject_id = patch.subjectId;
      if (patch.priority !== undefined) updatePayload.priority = patch.priority;
      if (patch.dueDate !== undefined) updatePayload.due_date = patch.dueDate;
      if (patch.isAssignment !== undefined)
        updatePayload.is_assignment = patch.isAssignment;
      if (patch.completed !== undefined) {
        updatePayload.completed = patch.completed;
        updatePayload.completed_at = patch.completed
          ? new Date().toISOString()
          : null;
      }

      const { data, error } = await supabase
        .from("tasks")
        .update(updatePayload)
        .eq("id", id)
        .eq("user_id", userId)
        .select()
        .single();
      if (error) throw new Error(error.message);
      return {
        id: data.id,
        subjectId: data.subject_id,
        title: data.title,
        description: data.description ?? "",
        priority: data.priority,
        completed: data.completed,
        dueDate: data.due_date,
        isAssignment: data.is_assignment,
        createdAt: data.created_at,
        completedAt: data.completed_at,
      };
    },

    async deleteTask(id) {
      const userId = await requireUserId(supabase);
      const { error } = await supabase
        .from("tasks")
        .delete()
        .eq("id", id)
        .eq("user_id", userId);
      if (error) throw new Error(error.message);
    },

    async createExamination(input): Promise<Examination> {
      const userId = await requireUserId(supabase);
      const { data, error } = await supabase
        .from("examinations")
        .insert({
          user_id: userId,
          subject_id: input.subjectId,
          title: input.title,
          exam_date: input.examDate,
          location: input.location,
          notes: input.notes,
        })
        .select()
        .single();
      if (error) throw new Error(error.message);
      return {
        id: data.id,
        subjectId: data.subject_id,
        title: data.title,
        examDate: data.exam_date,
        location: data.location ?? "",
        notes: data.notes ?? "",
        createdAt: data.created_at,
      };
    },

    async deleteExamination(id) {
      const userId = await requireUserId(supabase);
      const { error } = await supabase
        .from("examinations")
        .delete()
        .eq("id", id)
        .eq("user_id", userId);
      if (error) throw new Error(error.message);
    },

    async recordStudySession(input): Promise<StudySession> {
      const userId = await requireUserId(supabase);
      const { data, error } = await supabase
        .from("study_sessions")
        .insert({
          user_id: userId,
          subject_id: input.subjectId,
          task_id: input.taskId,
          session_type: input.sessionType,
          planned_duration_seconds: input.plannedDurationSeconds,
          actual_duration_seconds: input.actualDurationSeconds,
          started_at: input.startedAt,
          ended_at: input.endedAt,
          completed: input.completed,
          monitoring_enabled: input.monitoringEnabled,
          monitoring_summary: input.monitoringSummary,
        })
        .select()
        .single();
      if (error) throw new Error(error.message);
      return {
        id: data.id,
        subjectId: data.subject_id,
        taskId: data.task_id,
        sessionType: data.session_type,
        plannedDurationSeconds: data.planned_duration_seconds,
        actualDurationSeconds: data.actual_duration_seconds,
        startedAt: data.started_at,
        endedAt: data.ended_at,
        completed: data.completed,
        monitoringEnabled: data.monitoring_enabled,
        monitoringSummary:
          (data.monitoring_summary as MonitoringSessionSummary | null) ?? null,
      };
    },

    async createNote(input): Promise<StudyNote> {
      const userId = await requireUserId(supabase);
      const { data, error } = await supabase
        .from("notes")
        .insert({
          user_id: userId,
          subject_id: input.subjectId,
          title: input.title,
          content: input.content,
          tags: input.tags,
          is_pinned: input.isPinned,
          source_material_id: input.sourceMaterialId ?? null,
          source_reference: input.sourceReference ?? null,
          generated_by: input.generatedBy ?? "manual",
        })
        .select()
        .single();
      if (error) throw new Error(error.message);
      return {
        id: data.id,
        subjectId: data.subject_id,
        title: data.title,
        content: data.content ?? "",
        tags: data.tags ?? [],
        isPinned: data.is_pinned ?? false,
        sourceMaterialId: data.source_material_id ?? null,
        sourceReference: data.source_reference ?? null,
        generatedBy: (data.generated_by as ContentOrigin | undefined) ?? "manual",
        createdAt: data.created_at,
        updatedAt: data.updated_at,
      };
    },

    async updateNote(id, patch): Promise<StudyNote> {
      const userId = await requireUserId(supabase);
      const updatePayload: Record<string, unknown> = {
        updated_at: new Date().toISOString(),
      };
      if (patch.title !== undefined) updatePayload.title = patch.title;
      if (patch.content !== undefined) updatePayload.content = patch.content;
      if (patch.subjectId !== undefined)
        updatePayload.subject_id = patch.subjectId;
      if (patch.tags !== undefined) updatePayload.tags = patch.tags;
      if (patch.isPinned !== undefined) updatePayload.is_pinned = patch.isPinned;

      const { data, error } = await supabase
        .from("notes")
        .update(updatePayload)
        .eq("id", id)
        .eq("user_id", userId)
        .select()
        .single();
      if (error) throw new Error(error.message);
      return {
        id: data.id,
        subjectId: data.subject_id,
        title: data.title,
        content: data.content ?? "",
        tags: data.tags ?? [],
        isPinned: data.is_pinned ?? false,
        createdAt: data.created_at,
        updatedAt: data.updated_at,
      };
    },

    async deleteNote(id) {
      const userId = await requireUserId(supabase);
      const { error } = await supabase
        .from("notes")
        .delete()
        .eq("id", id)
        .eq("user_id", userId);
      if (error) throw new Error(error.message);
    },

    async createFlashcard(input): Promise<Flashcard> {
      const userId = await requireUserId(supabase);
      const { data, error } = await supabase
        .from("flashcards")
        .insert({
          user_id: userId,
          subject_id: input.subjectId,
          topic: input.topic,
          front: input.front,
          back: input.back,
          source_material_id: input.sourceMaterialId ?? null,
          source_reference: input.sourceReference ?? null,
          difficulty: input.difficulty ?? "medium",
          generated_by: input.generatedBy ?? "manual",
        })
        .select()
        .single();
      if (error) throw new Error(error.message);
      return {
        id: data.id,
        subjectId: data.subject_id,
        topic: data.topic,
        front: data.front,
        back: data.back,
        timesReviewed: data.times_reviewed ?? 0,
        correctCount: data.correct_count ?? 0,
        lastReviewedAt: data.last_reviewed_at,
        sourceMaterialId: data.source_material_id ?? null,
        sourceReference: data.source_reference ?? null,
        difficulty: (data.difficulty as "easy" | "medium" | "hard" | undefined) ?? "medium",
        generatedBy: (data.generated_by as ContentOrigin | undefined) ?? "manual",
        createdAt: data.created_at,
      };
    },

    async updateFlashcard(id, patch): Promise<Flashcard> {
      const userId = await requireUserId(supabase);
      const updatePayload: Record<string, unknown> = {};
      if (patch.subjectId !== undefined)
        updatePayload.subject_id = patch.subjectId;
      if (patch.topic !== undefined) updatePayload.topic = patch.topic;
      if (patch.front !== undefined) updatePayload.front = patch.front;
      if (patch.back !== undefined) updatePayload.back = patch.back;
      if (patch.timesReviewed !== undefined)
        updatePayload.times_reviewed = patch.timesReviewed;
      if (patch.correctCount !== undefined)
        updatePayload.correct_count = patch.correctCount;
      if (patch.lastReviewedAt !== undefined)
        updatePayload.last_reviewed_at = patch.lastReviewedAt;

      const { data, error } = await supabase
        .from("flashcards")
        .update(updatePayload)
        .eq("id", id)
        .eq("user_id", userId)
        .select()
        .single();
      if (error) throw new Error(error.message);
      return {
        id: data.id,
        subjectId: data.subject_id,
        topic: data.topic,
        front: data.front,
        back: data.back,
        timesReviewed: data.times_reviewed ?? 0,
        correctCount: data.correct_count ?? 0,
        lastReviewedAt: data.last_reviewed_at,
        createdAt: data.created_at,
      };
    },

    async deleteFlashcard(id) {
      const userId = await requireUserId(supabase);
      const { error } = await supabase
        .from("flashcards")
        .delete()
        .eq("id", id)
        .eq("user_id", userId);
      if (error) throw new Error(error.message);
    },

    async createQuiz(input): Promise<Quiz> {
      const userId = await requireUserId(supabase);
      const { data, error } = await supabase
        .from("quizzes")
        .insert({
          user_id: userId,
          subject_id: input.subjectId,
          title: input.title,
          description: input.description,
          source_material_id: input.sourceMaterialId ?? null,
          generated_by: input.generatedBy ?? "manual",
        })
        .select()
        .single();
      if (error) throw new Error(error.message);
      return {
        id: data.id,
        subjectId: data.subject_id,
        title: data.title,
        description: data.description ?? "",
        sourceMaterialId: data.source_material_id ?? null,
        generatedBy: (data.generated_by as ContentOrigin | undefined) ?? "manual",
        createdAt: data.created_at,
      };
    },

    async deleteQuiz(id) {
      const userId = await requireUserId(supabase);
      const { error } = await supabase
        .from("quizzes")
        .delete()
        .eq("id", id)
        .eq("user_id", userId);
      if (error) throw new Error(error.message);
    },

    async createQuizQuestion(input): Promise<QuizQuestion> {
      const userId = await requireUserId(supabase);
      const { data, error } = await supabase
        .from("quiz_questions")
        .insert({
          quiz_id: input.quizId,
          user_id: userId,
          question_type: input.questionType,
          prompt: input.prompt,
          options: input.options,
          correct_answer: input.correctAnswer,
          explanation: input.explanation,
          order_index: input.orderIndex,
          source_reference: input.sourceReference ?? null,
        })
        .select()
        .single();
      if (error) throw new Error(error.message);
      return {
        id: data.id,
        quizId: data.quiz_id,
        questionType: data.question_type,
        prompt: data.prompt,
        options: (data.options as string[]) ?? [],
        correctAnswer: data.correct_answer,
        explanation: data.explanation ?? "",
        orderIndex: data.order_index ?? 0,
        sourceReference: data.source_reference ?? null,
      };
    },

    async deleteQuizQuestion(id) {
      const userId = await requireUserId(supabase);
      const { error } = await supabase
        .from("quiz_questions")
        .delete()
        .eq("id", id)
        .eq("user_id", userId);
      if (error) throw new Error(error.message);
    },

    async recordQuizAttempt(input): Promise<QuizAttempt> {
      const userId = await requireUserId(supabase);
      const { data, error } = await supabase
        .from("quiz_attempts")
        .insert({
          quiz_id: input.quizId,
          user_id: userId,
          score: input.score,
          total_questions: input.totalQuestions,
          answers: input.answers,
        })
        .select()
        .single();
      if (error) throw new Error(error.message);
      return {
        id: data.id,
        quizId: data.quiz_id,
        score: data.score,
        totalQuestions: data.total_questions,
        answers: (data.answers as QuizAttemptAnswer[]) ?? [],
        completedAt: data.completed_at,
      };
    },

    async createStudyMaterial(input): Promise<StudyMaterial> {
      const userId = await requireUserId(supabase);
      const { data, error } = await supabase
        .from("study_materials")
        .insert({
          user_id: userId,
          subject_id: input.subjectId,
          folder: input.folder,
          title: input.title,
          file_name: input.fileName,
          file_extension: input.fileExtension,
          mime_type: input.mimeType,
          file_size_bytes: input.fileSizeBytes,
          storage_path: input.storagePath,
          status: input.status,
          error_message: input.errorMessage,
          page_or_slide_count: input.pageOrSlideCount,
          word_count: input.wordCount,
          processing_origin: input.processingOrigin,
          summary: input.summary,
          key_topics: input.keyTopics,
          glossary_terms: input.glossaryTerms,
          formulas: input.formulas,
          exam_topics: input.examTopics,
          last_studied_at: input.lastStudiedAt,
        })
        .select()
        .single();
      if (error) throw new Error(error.message);
      return {
        id: data.id,
        subjectId: data.subject_id ?? null,
        folder: data.folder ?? "General",
        title: data.title,
        fileName: data.file_name,
        fileExtension: data.file_extension as MaterialFileExtension,
        mimeType: data.mime_type,
        fileSizeBytes: Number(data.file_size_bytes ?? 0),
        storagePath: data.storage_path ?? null,
        status: data.status as MaterialStatus,
        errorMessage: data.error_message ?? null,
        pageOrSlideCount: data.page_or_slide_count ?? null,
        wordCount: data.word_count ?? 0,
        processingOrigin: data.processing_origin as ProcessingOrigin,
        summary: data.summary ?? "",
        keyTopics: (data.key_topics as string[]) ?? [],
        glossaryTerms: (data.glossary_terms as MaterialKeyTerm[]) ?? [],
        formulas: (data.formulas as MaterialFormula[]) ?? [],
        examTopics: (data.exam_topics as string[]) ?? [],
        lastStudiedAt: data.last_studied_at ?? null,
        createdAt: data.created_at,
        updatedAt: data.updated_at,
      };
    },

    async updateStudyMaterial(id, patch): Promise<StudyMaterial> {
      const userId = await requireUserId(supabase);
      const payload: Record<string, unknown> = {
        updated_at: new Date().toISOString(),
      };
      if (patch.subjectId !== undefined) payload.subject_id = patch.subjectId;
      if (patch.folder !== undefined) payload.folder = patch.folder;
      if (patch.title !== undefined) payload.title = patch.title;
      if (patch.storagePath !== undefined) payload.storage_path = patch.storagePath;
      if (patch.status !== undefined) payload.status = patch.status;
      if (patch.errorMessage !== undefined) payload.error_message = patch.errorMessage;
      if (patch.pageOrSlideCount !== undefined) payload.page_or_slide_count = patch.pageOrSlideCount;
      if (patch.wordCount !== undefined) payload.word_count = patch.wordCount;
      if (patch.processingOrigin !== undefined) payload.processing_origin = patch.processingOrigin;
      if (patch.summary !== undefined) payload.summary = patch.summary;
      if (patch.keyTopics !== undefined) payload.key_topics = patch.keyTopics;
      if (patch.glossaryTerms !== undefined) payload.glossary_terms = patch.glossaryTerms;
      if (patch.formulas !== undefined) payload.formulas = patch.formulas;
      if (patch.examTopics !== undefined) payload.exam_topics = patch.examTopics;
      if (patch.lastStudiedAt !== undefined) payload.last_studied_at = patch.lastStudiedAt;

      const { data, error } = await supabase
        .from("study_materials")
        .update(payload)
        .eq("id", id)
        .eq("user_id", userId)
        .select()
        .single();
      if (error) throw new Error(error.message);
      return {
        id: data.id,
        subjectId: data.subject_id ?? null,
        folder: data.folder ?? "General",
        title: data.title,
        fileName: data.file_name,
        fileExtension: data.file_extension as MaterialFileExtension,
        mimeType: data.mime_type,
        fileSizeBytes: Number(data.file_size_bytes ?? 0),
        storagePath: data.storage_path ?? null,
        status: data.status as MaterialStatus,
        errorMessage: data.error_message ?? null,
        pageOrSlideCount: data.page_or_slide_count ?? null,
        wordCount: data.word_count ?? 0,
        processingOrigin: data.processing_origin as ProcessingOrigin,
        summary: data.summary ?? "",
        keyTopics: (data.key_topics as string[]) ?? [],
        glossaryTerms: (data.glossary_terms as MaterialKeyTerm[]) ?? [],
        formulas: (data.formulas as MaterialFormula[]) ?? [],
        examTopics: (data.exam_topics as string[]) ?? [],
        lastStudiedAt: data.last_studied_at ?? null,
        createdAt: data.created_at,
        updatedAt: data.updated_at,
      };
    },

    async deleteStudyMaterial(id, options) {
      const userId = await requireUserId(supabase);
      if (options?.deleteDerivedResources) {
        await Promise.all([
          supabase.from("notes").delete().eq("source_material_id", id).eq("user_id", userId),
          supabase.from("flashcards").delete().eq("source_material_id", id).eq("user_id", userId),
          supabase.from("quizzes").delete().eq("source_material_id", id).eq("user_id", userId),
          supabase.from("tasks").delete().eq("source_material_id", id).eq("user_id", userId),
        ]);
      }
      const { error } = await supabase
        .from("study_materials")
        .delete()
        .eq("id", id)
        .eq("user_id", userId);
      if (error) throw new Error(error.message);
    },

    async replaceMaterialSections(materialId, sectionsInput): Promise<StudyMaterialSection[]> {
      const { data, error } = await supabase.rpc("replace_study_material_sections", {
        p_material_id: materialId,
        p_sections: sectionsInput.map((sec, idx) => ({
          section_index: sec.sectionIndex ?? idx,
          title: sec.title,
          source_ref: sec.sourceRef,
          content: sec.content,
          summary: sec.summary,
          key_terms: sec.keyTerms,
          formulas: sec.formulas,
          is_exam_relevant: sec.isExamRelevant,
          studied: sec.studied,
          origin: sec.origin,
        })),
      });
      if (error) throw new Error(error.message);
      return (data ?? []).map((row: {
        id: string;
        material_id: string;
        section_index: number;
        title: string;
        source_ref: string;
        content: string;
        summary: string;
        key_terms: MaterialKeyTerm[];
        formulas: string[];
        is_exam_relevant: boolean;
        studied: boolean;
        origin: ProcessingOrigin;
      }) => ({
        id: row.id,
        materialId: row.material_id,
        sectionIndex: row.section_index ?? 0,
        title: row.title,
        sourceRef: row.source_ref ?? "Section 1",
        content: row.content ?? "",
        summary: row.summary ?? "",
        keyTerms: (row.key_terms as MaterialKeyTerm[]) ?? [],
        formulas: (row.formulas as string[]) ?? [],
        isExamRelevant: row.is_exam_relevant ?? false,
        studied: row.studied ?? false,
        origin: (row.origin as ProcessingOrigin) ?? "local",
      }));
    },

    async updateMaterialSection(id, patch): Promise<StudyMaterialSection> {
      const userId = await requireUserId(supabase);
      const payload: Record<string, unknown> = {};
      if (patch.title !== undefined) payload.title = patch.title;
      if (patch.content !== undefined) payload.content = patch.content;
      if (patch.summary !== undefined) payload.summary = patch.summary;
      if (patch.keyTerms !== undefined) payload.key_terms = patch.keyTerms;
      if (patch.formulas !== undefined) payload.formulas = patch.formulas;
      if (patch.isExamRelevant !== undefined) payload.is_exam_relevant = patch.isExamRelevant;
      if (patch.studied !== undefined) payload.studied = patch.studied;
      if (patch.origin !== undefined) payload.origin = patch.origin;

      const { data, error } = await supabase
        .from("study_material_sections")
        .update(payload)
        .eq("id", id)
        .eq("user_id", userId)
        .select()
        .single();
      if (error) throw new Error(error.message);
      return {
        id: data.id,
        materialId: data.material_id,
        sectionIndex: data.section_index ?? 0,
        title: data.title,
        sourceRef: data.source_ref ?? "Section 1",
        content: data.content ?? "",
        summary: data.summary ?? "",
        keyTerms: (data.key_terms as MaterialKeyTerm[]) ?? [],
        formulas: (data.formulas as string[]) ?? [],
        isExamRelevant: data.is_exam_relevant ?? false,
        studied: data.studied ?? false,
        origin: (data.origin as ProcessingOrigin) ?? "local",
      };
    },
  };
}
