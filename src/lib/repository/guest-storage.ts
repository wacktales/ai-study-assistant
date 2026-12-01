import {
  DEFAULT_PREFERENCES,
  type StudyRepository,
  type StudyWorkspaceSnapshot,
} from "./types";
import type {
  Examination,
  Flashcard,
  Quiz,
  QuizAttempt,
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

export const GUEST_STORAGE_KEY = "studyflow_guest_data_v1";
export const GUEST_COOKIE_NAME = "studyflow_guest";

export function createEmptyGuestWorkspace(): StudyWorkspaceSnapshot {
  return {
    version: 1,
    profile: {
      id: "guest",
      email: null,
      fullName: "Guest Student",
      educationLevel: "High School / College",
      avatarUrl: null,
      isGuest: true,
    },
    preferences: { ...DEFAULT_PREFERENCES },
    subjects: [],
    tasks: [],
    examinations: [],
    studySessions: [],
    notes: [],
    flashcards: [],
    quizzes: [],
    quizQuestions: [],
    quizAttempts: [],
    studyMaterials: [],
    studyMaterialSections: [],
  };
}

export function enableGuestCookie(): void {
  if (typeof document === "undefined") return;
  document.cookie = `${GUEST_COOKIE_NAME}=true; path=/; max-age=${60 * 60 * 24 * 30}; SameSite=Lax`;
}

export function clearGuestCookie(): void {
  if (typeof document === "undefined") return;
  document.cookie = `${GUEST_COOKIE_NAME}=; path=/; max-age=0; SameSite=Lax`;
}

export function readGuestWorkspace(): StudyWorkspaceSnapshot {
  if (typeof window === "undefined") return createEmptyGuestWorkspace();
  try {
    const raw = window.localStorage.getItem(GUEST_STORAGE_KEY);
    if (!raw) return createEmptyGuestWorkspace();
    const parsed = JSON.parse(raw) as Partial<StudyWorkspaceSnapshot>;
    const base = createEmptyGuestWorkspace();
    return {
      ...base,
      ...parsed,
      studyMaterials: parsed.studyMaterials ?? [],
      studyMaterialSections: parsed.studyMaterialSections ?? [],
      profile: { ...base.profile, ...(parsed.profile ?? {}), isGuest: true },
      preferences: {
        ...base.preferences,
        ...(parsed.preferences ?? {}),
        mlFeatureFlags: {
          ...base.preferences.mlFeatureFlags,
          ...(parsed.preferences?.mlFeatureFlags ?? {}),
        },
        // Ensure new alarm fields have defaults for existing guest data
        distractionAlarmEnabled: parsed.preferences?.distractionAlarmEnabled ?? base.preferences.distractionAlarmEnabled,
        distractionAlarmSoundEnabled: parsed.preferences?.distractionAlarmSoundEnabled ?? base.preferences.distractionAlarmSoundEnabled,
        distractionAlarmSensitivity: parsed.preferences?.distractionAlarmSensitivity ?? base.preferences.distractionAlarmSensitivity,
      },
    };
  } catch {
    return createEmptyGuestWorkspace();
  }
}

export function writeGuestWorkspace(snapshot: StudyWorkspaceSnapshot): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(snapshot));
}

export function clearGuestWorkspace(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(GUEST_STORAGE_KEY);
}

export function createGuestRepository(): StudyRepository {
  return {
    async loadWorkspace() {
      return readGuestWorkspace();
    },

    async updateProfile(patch) {
      const data = readGuestWorkspace();
      const updated: UserProfile = { ...data.profile, ...patch, isGuest: true };
      writeGuestWorkspace({ ...data, profile: updated });
      return updated;
    },

    async updatePreferences(patch: Partial<UserPreferences>) {
      const data = readGuestWorkspace();
      const updated: UserPreferences = {
        ...data.preferences,
        ...patch,
        mlFeatureFlags: {
          ...data.preferences.mlFeatureFlags,
          ...(patch.mlFeatureFlags ?? {}),
        },
      };
      writeGuestWorkspace({ ...data, preferences: updated });
      return updated;
    },

    async createSubject(input) {
      const data = readGuestWorkspace();
      const subject: Subject = {
        ...input,
        id: crypto.randomUUID(),
        createdAt: new Date().toISOString(),
      };
      writeGuestWorkspace({ ...data, subjects: [...data.subjects, subject] });
      return subject;
    },

    async deleteSubject(id) {
      const data = readGuestWorkspace();
      writeGuestWorkspace({
        ...data,
        subjects: data.subjects.filter((s) => s.id !== id),
        tasks: data.tasks.map((t) =>
          t.subjectId === id ? { ...t, subjectId: null } : t,
        ),
        examinations: data.examinations.map((e) =>
          e.subjectId === id ? { ...e, subjectId: null } : e,
        ),
        notes: data.notes.map((n) =>
          n.subjectId === id ? { ...n, subjectId: null } : n,
        ),
        flashcards: data.flashcards.map((f) =>
          f.subjectId === id ? { ...f, subjectId: null } : f,
        ),
        quizzes: data.quizzes.map((q) =>
          q.subjectId === id ? { ...q, subjectId: null } : q,
        ),
        studyMaterials: (data.studyMaterials ?? []).map((m) =>
          m.subjectId === id ? { ...m, subjectId: null } : m,
        ),
      });
    },

    async createTask(input) {
      const data = readGuestWorkspace();
      const task: StudyTask = {
        ...input,
        id: crypto.randomUUID(),
        createdAt: new Date().toISOString(),
        completedAt: input.completed ? new Date().toISOString() : null,
      };
      writeGuestWorkspace({ ...data, tasks: [task, ...data.tasks] });
      return task;
    },

    async updateTask(id, patch) {
      const data = readGuestWorkspace();
      let updatedTask: StudyTask | null = null;
      const tasks = data.tasks.map((task) => {
        if (task.id !== id) return task;
        updatedTask = {
          ...task,
          ...patch,
          completedAt:
            patch.completed !== undefined
              ? patch.completed
                ? new Date().toISOString()
                : null
              : task.completedAt,
        };
        return updatedTask;
      });
      if (!updatedTask) throw new Error("Task not found");
      writeGuestWorkspace({ ...data, tasks });
      return updatedTask;
    },

    async deleteTask(id) {
      const data = readGuestWorkspace();
      writeGuestWorkspace({
        ...data,
        tasks: data.tasks.filter((t) => t.id !== id),
      });
    },

    async createExamination(input) {
      const data = readGuestWorkspace();
      const exam: Examination = {
        ...input,
        id: crypto.randomUUID(),
        createdAt: new Date().toISOString(),
      };
      writeGuestWorkspace({
        ...data,
        examinations: [...data.examinations, exam],
      });
      return exam;
    },

    async deleteExamination(id) {
      const data = readGuestWorkspace();
      writeGuestWorkspace({
        ...data,
        examinations: data.examinations.filter((e) => e.id !== id),
      });
    },

    async recordStudySession(input) {
      const data = readGuestWorkspace();
      const session: StudySession = {
        ...input,
        id: crypto.randomUUID(),
      };
      writeGuestWorkspace({
        ...data,
        studySessions: [session, ...data.studySessions],
      });
      return session;
    },

    async createNote(input) {
      const data = readGuestWorkspace();
      const now = new Date().toISOString();
      const note: StudyNote = {
        ...input,
        id: crypto.randomUUID(),
        createdAt: now,
        updatedAt: now,
      };
      writeGuestWorkspace({ ...data, notes: [note, ...data.notes] });
      return note;
    },

    async updateNote(id, patch) {
      const data = readGuestWorkspace();
      let updatedNote: StudyNote | null = null;
      const notes = data.notes.map((note) => {
        if (note.id !== id) return note;
        updatedNote = {
          ...note,
          ...patch,
          updatedAt: new Date().toISOString(),
        };
        return updatedNote;
      });
      if (!updatedNote) throw new Error("Note not found");
      writeGuestWorkspace({ ...data, notes });
      return updatedNote;
    },

    async deleteNote(id) {
      const data = readGuestWorkspace();
      writeGuestWorkspace({
        ...data,
        notes: data.notes.filter((n) => n.id !== id),
      });
    },

    async createFlashcard(input) {
      const data = readGuestWorkspace();
      const card: Flashcard = {
        ...input,
        id: crypto.randomUUID(),
        timesReviewed: 0,
        correctCount: 0,
        lastReviewedAt: null,
        createdAt: new Date().toISOString(),
      };
      writeGuestWorkspace({ ...data, flashcards: [card, ...data.flashcards] });
      return card;
    },

    async updateFlashcard(id, patch) {
      const data = readGuestWorkspace();
      let updatedCard: Flashcard | null = null;
      const flashcards = data.flashcards.map((card) => {
        if (card.id !== id) return card;
        updatedCard = { ...card, ...patch };
        return updatedCard;
      });
      if (!updatedCard) throw new Error("Flashcard not found");
      writeGuestWorkspace({ ...data, flashcards });
      return updatedCard;
    },

    async deleteFlashcard(id) {
      const data = readGuestWorkspace();
      writeGuestWorkspace({
        ...data,
        flashcards: data.flashcards.filter((f) => f.id !== id),
      });
    },

    async createQuiz(input) {
      const data = readGuestWorkspace();
      const quiz: Quiz = {
        ...input,
        id: crypto.randomUUID(),
        createdAt: new Date().toISOString(),
      };
      writeGuestWorkspace({ ...data, quizzes: [quiz, ...data.quizzes] });
      return quiz;
    },

    async deleteQuiz(id) {
      const data = readGuestWorkspace();
      writeGuestWorkspace({
        ...data,
        quizzes: data.quizzes.filter((q) => q.id !== id),
        quizQuestions: data.quizQuestions.filter((q) => q.quizId !== id),
        quizAttempts: data.quizAttempts.filter((a) => a.quizId !== id),
      });
    },

    async createQuizQuestion(input) {
      const data = readGuestWorkspace();
      const question: QuizQuestion = {
        ...input,
        id: crypto.randomUUID(),
      };
      writeGuestWorkspace({
        ...data,
        quizQuestions: [...data.quizQuestions, question],
      });
      return question;
    },

    async deleteQuizQuestion(id) {
      const data = readGuestWorkspace();
      writeGuestWorkspace({
        ...data,
        quizQuestions: data.quizQuestions.filter((q) => q.id !== id),
      });
    },

    async recordQuizAttempt(input) {
      const data = readGuestWorkspace();
      const attempt: QuizAttempt = {
        ...input,
        id: crypto.randomUUID(),
        completedAt: new Date().toISOString(),
      };
      writeGuestWorkspace({
        ...data,
        quizAttempts: [attempt, ...data.quizAttempts],
      });
      return attempt;
    },

    async createStudyMaterial(input) {
      const data = readGuestWorkspace();
      const now = new Date().toISOString();
      const material: StudyMaterial = {
        ...input,
        id: crypto.randomUUID(),
        createdAt: now,
        updatedAt: now,
      };
      writeGuestWorkspace({
        ...data,
        studyMaterials: [material, ...(data.studyMaterials ?? [])],
      });
      return material;
    },

    async updateStudyMaterial(id, patch) {
      const data = readGuestWorkspace();
      let updatedMaterial: StudyMaterial | null = null;
      const studyMaterials = (data.studyMaterials ?? []).map((mat) => {
        if (mat.id !== id) return mat;
        updatedMaterial = {
          ...mat,
          ...patch,
          updatedAt: new Date().toISOString(),
        };
        return updatedMaterial;
      });
      if (!updatedMaterial) throw new Error("Study material not found");
      writeGuestWorkspace({ ...data, studyMaterials });
      return updatedMaterial;
    },

    async deleteStudyMaterial(id, options) {
      const data = readGuestWorkspace();
      const removeDerived = options?.deleteDerivedResources ?? false;
      const removedQuizIds = new Set(
        removeDerived
          ? data.quizzes.filter((q) => q.sourceMaterialId === id).map((q) => q.id)
          : [],
      );
      writeGuestWorkspace({
        ...data,
        studyMaterials: (data.studyMaterials ?? []).filter((m) => m.id !== id),
        studyMaterialSections: (data.studyMaterialSections ?? []).filter(
          (s) => s.materialId !== id,
        ),
        notes: removeDerived
          ? data.notes.filter((n) => n.sourceMaterialId !== id)
          : data.notes.map((n) =>
              n.sourceMaterialId === id ? { ...n, sourceMaterialId: null } : n,
            ),
        flashcards: removeDerived
          ? data.flashcards.filter((f) => f.sourceMaterialId !== id)
          : data.flashcards.map((f) =>
              f.sourceMaterialId === id ? { ...f, sourceMaterialId: null } : f,
            ),
        quizzes: removeDerived
          ? data.quizzes.filter((q) => q.sourceMaterialId !== id)
          : data.quizzes.map((q) =>
              q.sourceMaterialId === id ? { ...q, sourceMaterialId: null } : q,
            ),
        quizQuestions: removeDerived
          ? data.quizQuestions.filter((q) => !removedQuizIds.has(q.quizId))
          : data.quizQuestions,
        quizAttempts: removeDerived
          ? data.quizAttempts.filter((a) => !removedQuizIds.has(a.quizId))
          : data.quizAttempts,
        tasks: removeDerived
          ? data.tasks.filter((t) => t.sourceMaterialId !== id)
          : data.tasks.map((t) =>
              t.sourceMaterialId === id ? { ...t, sourceMaterialId: null } : t,
            ),
      });
    },

    async replaceMaterialSections(materialId, sectionsInput) {
      const data = readGuestWorkspace();
      const created: StudyMaterialSection[] = sectionsInput.map((sec, idx) => ({
        ...sec,
        id: crypto.randomUUID(),
        materialId,
        sectionIndex: sec.sectionIndex ?? idx,
      }));
      const kept = (data.studyMaterialSections ?? []).filter(
        (s) => s.materialId !== materialId,
      );
      writeGuestWorkspace({
        ...data,
        studyMaterialSections: [...kept, ...created],
      });
      return created;
    },

    async updateMaterialSection(id, patch) {
      const data = readGuestWorkspace();
      let updatedSec: StudyMaterialSection | null = null;
      const studyMaterialSections = (data.studyMaterialSections ?? []).map(
        (sec) => {
          if (sec.id !== id) return sec;
          updatedSec = { ...sec, ...patch };
          return updatedSec;
        },
      );
      if (!updatedSec) throw new Error("Material section not found");
      writeGuestWorkspace({ ...data, studyMaterialSections });
      return updatedSec;
    },
  };
}
