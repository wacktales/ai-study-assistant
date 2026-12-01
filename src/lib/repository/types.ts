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

export const DEFAULT_PREFERENCES: UserPreferences = {
  theme: "system",
  focusMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  longBreakInterval: 4,
  dailyGoalMinutes: 120,
  soundNotifications: true,
  browserNotifications: false,
  webcamMonitoringDefault: false,
  distractionAlarmEnabled: true,
  distractionAlarmSoundEnabled: true,
  distractionAlarmSensitivity: "medium",
  mlFeatureFlags: {
    faceDetection: true,
    eyeTracking: true,
    blinkDetection: true,
    headPose: true,
    drowsinessIndicator: true,
    handDetection: true,
    phoneDetection: true,
  },
};

export interface StudyWorkspaceSnapshot {
  version: number;
  profile: UserProfile;
  preferences: UserPreferences;
  subjects: Subject[];
  tasks: StudyTask[];
  examinations: Examination[];
  studySessions: StudySession[];
  notes: StudyNote[];
  flashcards: Flashcard[];
  quizzes: Quiz[];
  quizQuestions: QuizQuestion[];
  quizAttempts: QuizAttempt[];
  studyMaterials: StudyMaterial[];
  studyMaterialSections: StudyMaterialSection[];
}

export interface StudyRepository {
  loadWorkspace(): Promise<StudyWorkspaceSnapshot>;
  updateProfile(patch: Partial<Pick<UserProfile, "fullName" | "educationLevel">>): Promise<UserProfile>;
  updatePreferences(patch: Partial<UserPreferences>): Promise<UserPreferences>;
  createSubject(input: Omit<Subject, "id" | "createdAt">): Promise<Subject>;
  deleteSubject(id: string): Promise<void>;
  createTask(input: Omit<StudyTask, "id" | "createdAt" | "completedAt">): Promise<StudyTask>;
  updateTask(id: string, patch: Partial<StudyTask>): Promise<StudyTask>;
  deleteTask(id: string): Promise<void>;
  createExamination(input: Omit<Examination, "id" | "createdAt">): Promise<Examination>;
  deleteExamination(id: string): Promise<void>;
  recordStudySession(input: Omit<StudySession, "id">): Promise<StudySession>;
  createNote(input: Omit<StudyNote, "id" | "createdAt" | "updatedAt">): Promise<StudyNote>;
  updateNote(id: string, patch: Partial<StudyNote>): Promise<StudyNote>;
  deleteNote(id: string): Promise<void>;
  createFlashcard(input: Omit<Flashcard, "id" | "timesReviewed" | "correctCount" | "lastReviewedAt" | "createdAt">): Promise<Flashcard>;
  updateFlashcard(id: string, patch: Partial<Flashcard>): Promise<Flashcard>;
  deleteFlashcard(id: string): Promise<void>;
  createQuiz(input: Omit<Quiz, "id" | "createdAt">): Promise<Quiz>;
  deleteQuiz(id: string): Promise<void>;
  createQuizQuestion(input: Omit<QuizQuestion, "id">): Promise<QuizQuestion>;
  deleteQuizQuestion(id: string): Promise<void>;
  recordQuizAttempt(input: Omit<QuizAttempt, "id" | "completedAt">): Promise<QuizAttempt>;
  createStudyMaterial(
    input: Omit<StudyMaterial, "id" | "createdAt" | "updatedAt">,
  ): Promise<StudyMaterial>;
  updateStudyMaterial(
    id: string,
    patch: Partial<StudyMaterial>,
  ): Promise<StudyMaterial>;
  deleteStudyMaterial(
    id: string,
    options?: { deleteDerivedResources?: boolean },
  ): Promise<void>;
  replaceMaterialSections(
    materialId: string,
    sections: Array<Omit<StudyMaterialSection, "id" | "materialId">>,
  ): Promise<StudyMaterialSection[]>;
  updateMaterialSection(
    id: string,
    patch: Partial<StudyMaterialSection>,
  ): Promise<StudyMaterialSection>;
}
