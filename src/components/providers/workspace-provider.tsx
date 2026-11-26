"use client";

import * as React from "react";
import { useTheme } from "next-themes";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import {
  clearGuestCookie,
  clearGuestWorkspace,
  createGuestRepository,
  enableGuestCookie,
  GUEST_COOKIE_NAME,
  readGuestWorkspace,
} from "@/lib/repository/guest-storage";
import { createSupabaseRepository } from "@/lib/repository/supabase-repo";
import {
  countGuestItems,
  migrateGuestDataToSupabase,
  type GuestItemCounts,
} from "@/lib/repository/migrate-guest";
import type {
  StudyRepository,
  StudyWorkspaceSnapshot,
} from "@/lib/repository/types";
import type {
  Examination,
  Flashcard,
  Quiz,
  QuizAttempt,
  QuizQuestion,
  StudyNote,
  StudySession,
  StudyTask,
  Subject,
  UserPreferences,
  UserProfile,
} from "@/types/study";

interface WorkspaceContextValue {
  workspace: StudyWorkspaceSnapshot | null;
  loading: boolean;
  error: string | null;
  isGuest: boolean;
  supabaseEnabled: boolean;
  pendingGuestCounts: GuestItemCounts | null;
  refreshWorkspace: () => Promise<void>;
  enterGuestMode: () => Promise<void>;
  signOut: () => Promise<void>;
  migrateGuestData: () => Promise<{ migratedItems: number; error: string | null }>;
  dismissGuestMigration: (clearLocal?: boolean) => void;
  exportUserDataJson: () => void;
  updateProfile: (
    patch: Partial<Pick<UserProfile, "fullName" | "educationLevel">>,
  ) => Promise<void>;
  updatePreferences: (patch: Partial<UserPreferences>) => Promise<void>;
  createSubject: (input: Omit<Subject, "id" | "createdAt">) => Promise<Subject>;
  deleteSubject: (id: string) => Promise<void>;
  createTask: (
    input: Omit<StudyTask, "id" | "createdAt" | "completedAt">,
  ) => Promise<StudyTask>;
  updateTask: (id: string, patch: Partial<StudyTask>) => Promise<StudyTask>;
  deleteTask: (id: string) => Promise<void>;
  createExamination: (
    input: Omit<Examination, "id" | "createdAt">,
  ) => Promise<Examination>;
  deleteExamination: (id: string) => Promise<void>;
  recordStudySession: (
    input: Omit<StudySession, "id">,
  ) => Promise<StudySession>;
  createNote: (
    input: Omit<StudyNote, "id" | "createdAt" | "updatedAt">,
  ) => Promise<StudyNote>;
  updateNote: (id: string, patch: Partial<StudyNote>) => Promise<StudyNote>;
  deleteNote: (id: string) => Promise<void>;
  createFlashcard: (
    input: Omit<
      Flashcard,
      "id" | "timesReviewed" | "correctCount" | "lastReviewedAt" | "createdAt"
    >,
  ) => Promise<Flashcard>;
  updateFlashcard: (
    id: string,
    patch: Partial<Flashcard>,
  ) => Promise<Flashcard>;
  deleteFlashcard: (id: string) => Promise<void>;
  createQuiz: (input: Omit<Quiz, "id" | "createdAt">) => Promise<Quiz>;
  deleteQuiz: (id: string) => Promise<void>;
  createQuizQuestion: (
    input: Omit<QuizQuestion, "id">,
  ) => Promise<QuizQuestion>;
  deleteQuizQuestion: (id: string) => Promise<void>;
  recordQuizAttempt: (
    input: Omit<QuizAttempt, "id" | "completedAt">,
  ) => Promise<QuizAttempt>;
}

const WorkspaceContext = React.createContext<WorkspaceContextValue | null>(null);

function hasGuestCookie(): boolean {
  if (typeof document === "undefined") return false;
  return document.cookie
    .split(";")
    .some((part) => part.trim().startsWith(`${GUEST_COOKIE_NAME}=true`));
}

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const supabaseEnabled = isSupabaseConfigured();
  const { setTheme } = useTheme();
  const [workspace, setWorkspace] =
    React.useState<StudyWorkspaceSnapshot | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [pendingGuestCounts, setPendingGuestCounts] =
    React.useState<GuestItemCounts | null>(null);

  const repoRef = React.useRef<StudyRepository>(createGuestRepository());

  const fetchSnapshot = React.useCallback(async () => {
    if (supabaseEnabled) {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user) {
        const supaRepo = createSupabaseRepository(supabase);
        repoRef.current = supaRepo;
        const snapshot = await supaRepo.loadWorkspace();
        const guestSnapshot = readGuestWorkspace();
        const guestCounts = countGuestItems(guestSnapshot);
        return {
          snapshot,
          guestCounts: guestCounts.total > 0 ? guestCounts : null,
        };
      }
    }

    if (!hasGuestCookie()) {
      enableGuestCookie();
    }
    const guestRepo = createGuestRepository();
    repoRef.current = guestRepo;
    const snapshot = await guestRepo.loadWorkspace();
    return { snapshot, guestCounts: null };
  }, [supabaseEnabled]);

  const refreshWorkspace = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { snapshot, guestCounts } = await fetchSnapshot();
      setWorkspace(snapshot);
      setTheme(snapshot.preferences.theme);
      setPendingGuestCounts(guestCounts);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load study workspace.",
      );
    } finally {
      setLoading(false);
    }
  }, [fetchSnapshot, setTheme]);

  React.useEffect(() => {
    let active = true;
    fetchSnapshot()
      .then(({ snapshot, guestCounts }) => {
        if (!active) return;
        setWorkspace(snapshot);
        setTheme(snapshot.preferences.theme);
        setPendingGuestCounts(guestCounts);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error ? err.message : "Failed to load study workspace.",
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchSnapshot, setTheme]);

  const enterGuestMode = React.useCallback(async () => {
    enableGuestCookie();
    await refreshWorkspace();
  }, [refreshWorkspace]);

  const signOut = React.useCallback(async () => {
    if (supabaseEnabled) {
      const supabase = createClient();
      await supabase.auth.signOut();
    }
    clearGuestCookie();
    setPendingGuestCounts(null);
    await refreshWorkspace();
  }, [supabaseEnabled, refreshWorkspace]);

  const migrateGuestData = React.useCallback(async () => {
    if (!supabaseEnabled) {
      return { migratedItems: 0, error: "Supabase is not configured." };
    }
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return { migratedItems: 0, error: "No authenticated user found." };
    }
    const guestSnapshot = readGuestWorkspace();
    const result = await migrateGuestDataToSupabase(
      supabase,
      user.id,
      guestSnapshot,
    );
    if (!result.error) {
      clearGuestWorkspace();
      clearGuestCookie();
      setPendingGuestCounts(null);
      await refreshWorkspace();
    }
    return result;
  }, [supabaseEnabled, refreshWorkspace]);

  const dismissGuestMigration = React.useCallback((clearLocal = false) => {
    if (clearLocal) {
      clearGuestWorkspace();
      clearGuestCookie();
    }
    setPendingGuestCounts(null);
  }, []);

  const exportUserDataJson = React.useCallback(() => {
    if (!workspace) return;
    const exportPayload = {
      exportedAt: new Date().toISOString(),
      app: "StudyFlow AI Study Assistant",
      ...workspace,
    };
    const blob = new Blob([JSON.stringify(exportPayload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `studyflow-export-${new Date().toISOString().slice(0, 10)}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  }, [workspace]);

  const value: WorkspaceContextValue = {
    workspace,
    loading,
    error,
    isGuest: workspace?.profile.isGuest ?? true,
    supabaseEnabled,
    pendingGuestCounts,
    refreshWorkspace,
    enterGuestMode,
    signOut,
    migrateGuestData,
    dismissGuestMigration,
    exportUserDataJson,

    async updateProfile(patch) {
      const profile = await repoRef.current.updateProfile(patch);
      setWorkspace((prev) => (prev ? { ...prev, profile } : prev));
    },

    async updatePreferences(patch) {
      const preferences = await repoRef.current.updatePreferences(patch);
      if (patch.theme) setTheme(patch.theme);
      setWorkspace((prev) => (prev ? { ...prev, preferences } : prev));
    },

    async createSubject(input) {
      const subject = await repoRef.current.createSubject(input);
      setWorkspace((prev) =>
        prev ? { ...prev, subjects: [...prev.subjects, subject] } : prev,
      );
      return subject;
    },

    async deleteSubject(id) {
      await repoRef.current.deleteSubject(id);
      setWorkspace((prev) =>
        prev
          ? {
              ...prev,
              subjects: prev.subjects.filter((s) => s.id !== id),
              tasks: prev.tasks.map((t) =>
                t.subjectId === id ? { ...t, subjectId: null } : t,
              ),
              examinations: prev.examinations.map((e) =>
                e.subjectId === id ? { ...e, subjectId: null } : e,
              ),
              notes: prev.notes.map((n) =>
                n.subjectId === id ? { ...n, subjectId: null } : n,
              ),
              flashcards: prev.flashcards.map((f) =>
                f.subjectId === id ? { ...f, subjectId: null } : f,
              ),
              quizzes: prev.quizzes.map((q) =>
                q.subjectId === id ? { ...q, subjectId: null } : q,
              ),
            }
          : prev,
      );
    },

    async createTask(input) {
      const task = await repoRef.current.createTask(input);
      setWorkspace((prev) =>
        prev ? { ...prev, tasks: [task, ...prev.tasks] } : prev,
      );
      return task;
    },

    async updateTask(id, patch) {
      const updated = await repoRef.current.updateTask(id, patch);
      setWorkspace((prev) =>
        prev
          ? {
              ...prev,
              tasks: prev.tasks.map((t) => (t.id === id ? updated : t)),
            }
          : prev,
      );
      return updated;
    },

    async deleteTask(id) {
      await repoRef.current.deleteTask(id);
      setWorkspace((prev) =>
        prev
          ? { ...prev, tasks: prev.tasks.filter((t) => t.id !== id) }
          : prev,
      );
    },

    async createExamination(input) {
      const exam = await repoRef.current.createExamination(input);
      setWorkspace((prev) =>
        prev ? { ...prev, examinations: [...prev.examinations, exam] } : prev,
      );
      return exam;
    },

    async deleteExamination(id) {
      await repoRef.current.deleteExamination(id);
      setWorkspace((prev) =>
        prev
          ? {
              ...prev,
              examinations: prev.examinations.filter((e) => e.id !== id),
            }
          : prev,
      );
    },

    async recordStudySession(input) {
      const session = await repoRef.current.recordStudySession(input);
      setWorkspace((prev) =>
        prev
          ? { ...prev, studySessions: [session, ...prev.studySessions] }
          : prev,
      );
      return session;
    },

    async createNote(input) {
      const note = await repoRef.current.createNote(input);
      setWorkspace((prev) =>
        prev ? { ...prev, notes: [note, ...prev.notes] } : prev,
      );
      return note;
    },

    async updateNote(id, patch) {
      const updated = await repoRef.current.updateNote(id, patch);
      setWorkspace((prev) =>
        prev
          ? {
              ...prev,
              notes: prev.notes.map((n) => (n.id === id ? updated : n)),
            }
          : prev,
      );
      return updated;
    },

    async deleteNote(id) {
      await repoRef.current.deleteNote(id);
      setWorkspace((prev) =>
        prev
          ? { ...prev, notes: prev.notes.filter((n) => n.id !== id) }
          : prev,
      );
    },

    async createFlashcard(input) {
      const card = await repoRef.current.createFlashcard(input);
      setWorkspace((prev) =>
        prev ? { ...prev, flashcards: [card, ...prev.flashcards] } : prev,
      );
      return card;
    },

    async updateFlashcard(id, patch) {
      const updated = await repoRef.current.updateFlashcard(id, patch);
      setWorkspace((prev) =>
        prev
          ? {
              ...prev,
              flashcards: prev.flashcards.map((f) =>
                f.id === id ? updated : f,
              ),
            }
          : prev,
      );
      return updated;
    },

    async deleteFlashcard(id) {
      await repoRef.current.deleteFlashcard(id);
      setWorkspace((prev) =>
        prev
          ? { ...prev, flashcards: prev.flashcards.filter((f) => f.id !== id) }
          : prev,
      );
    },

    async createQuiz(input) {
      const quiz = await repoRef.current.createQuiz(input);
      setWorkspace((prev) =>
        prev ? { ...prev, quizzes: [quiz, ...prev.quizzes] } : prev,
      );
      return quiz;
    },

    async deleteQuiz(id) {
      await repoRef.current.deleteQuiz(id);
      setWorkspace((prev) =>
        prev
          ? {
              ...prev,
              quizzes: prev.quizzes.filter((q) => q.id !== id),
              quizQuestions: prev.quizQuestions.filter((q) => q.quizId !== id),
              quizAttempts: prev.quizAttempts.filter((a) => a.quizId !== id),
            }
          : prev,
      );
    },

    async createQuizQuestion(input) {
      const question = await repoRef.current.createQuizQuestion(input);
      setWorkspace((prev) =>
        prev
          ? { ...prev, quizQuestions: [...prev.quizQuestions, question] }
          : prev,
      );
      return question;
    },

    async deleteQuizQuestion(id) {
      await repoRef.current.deleteQuizQuestion(id);
      setWorkspace((prev) =>
        prev
          ? {
              ...prev,
              quizQuestions: prev.quizQuestions.filter((q) => q.id !== id),
            }
          : prev,
      );
    },

    async recordQuizAttempt(input) {
      const attempt = await repoRef.current.recordQuizAttempt(input);
      setWorkspace((prev) =>
        prev
          ? { ...prev, quizAttempts: [attempt, ...prev.quizAttempts] }
          : prev,
      );
      return attempt;
    },
  };

  return (
    <WorkspaceContext.Provider value={value}>
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace() {
  const ctx = React.useContext(WorkspaceContext);
  if (!ctx) {
    throw new Error("useWorkspace must be used inside WorkspaceProvider");
  }
  return ctx;
}
