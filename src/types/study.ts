export type ThemePreference = "light" | "dark" | "system";

export type TaskPriority = "low" | "medium" | "high";

export type SessionType = "focus" | "short_break" | "long_break";

export type QuizQuestionType =
  | "mcq"
  | "true_false"
  | "identification"
  | "short_answer";

export type ContentOrigin = "manual" | "local_organizer" | "gemini";

export type MaterialFileExtension = "pdf" | "docx" | "pptx" | "txt" | "md";

export type MaterialStatus =
  | "uploaded"
  | "extracting"
  | "ready"
  | "organized"
  | "error";

export type ProcessingOrigin = "local" | "gemini";

export interface UserProfile {
  id: string;
  email: string | null;
  fullName: string;
  educationLevel: string;
  avatarUrl?: string | null;
  isGuest: boolean;
}

export type DistractionAlarmSensitivity = "low" | "medium" | "high";

export interface UserPreferences {
  theme: ThemePreference;
  focusMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
  focusDurationSeconds?: number | null;
  shortBreakDurationSeconds?: number | null;
  longBreakDurationSeconds?: number | null;
  longBreakInterval: number;
  dailyGoalMinutes: number;
  soundNotifications: boolean;
  browserNotifications: boolean;
  webcamMonitoringDefault: boolean;
  distractionAlarmEnabled: boolean;
  distractionAlarmSoundEnabled: boolean;
  distractionAlarmSensitivity: DistractionAlarmSensitivity;
  mlFeatureFlags: {
    faceDetection: boolean;
    eyeTracking: boolean;
    blinkDetection: boolean;
    headPose: boolean;
    drowsinessIndicator: boolean;
    handDetection: boolean;
    phoneDetection: boolean;
  };
}

export interface Subject {
  id: string;
  name: string;
  code: string;
  color: string;
  createdAt: string;
}

export interface MaterialKeyTerm {
  term: string;
  definition: string;
  sourceRef?: string | null;
}

export interface MaterialFormula {
  expression: string;
  explanation?: string;
  sourceRef?: string | null;
}

export interface StudyMaterial {
  id: string;
  subjectId: string | null;
  folder: string;
  title: string;
  fileName: string;
  fileExtension: MaterialFileExtension;
  mimeType: string;
  fileSizeBytes: number;
  storagePath: string | null;
  status: MaterialStatus;
  errorMessage: string | null;
  pageOrSlideCount: number | null;
  wordCount: number;
  processingOrigin: ProcessingOrigin;
  summary: string;
  keyTopics: string[];
  glossaryTerms: MaterialKeyTerm[];
  formulas: MaterialFormula[];
  examTopics: string[];
  lastStudiedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface StudyMaterialSection {
  id: string;
  materialId: string;
  sectionIndex: number;
  title: string;
  sourceRef: string;
  content: string;
  summary: string;
  keyTerms: MaterialKeyTerm[];
  formulas: string[];
  isExamRelevant: boolean;
  studied: boolean;
  origin: ProcessingOrigin;
}

export interface StudyTask {
  id: string;
  subjectId: string | null;
  title: string;
  description: string;
  priority: TaskPriority;
  completed: boolean;
  dueDate: string | null;
  isAssignment: boolean;
  sourceMaterialId?: string | null;
  sourceReference?: string | null;
  linkedExamId?: string | null;
  createdAt: string;
  completedAt: string | null;
}

export interface Examination {
  id: string;
  subjectId: string | null;
  title: string;
  examDate: string;
  location: string;
  notes: string;
  createdAt: string;
}

export interface MonitoringSessionSummary {
  activeMonitoringSeconds: number;
  faceMissingEvents: number;
  lookingAwayEvents: number;
  prolongedEyeClosureEvents: number;
  drowsinessIndicators: number;
  phoneDetectedEvents: number;
  combinedDistractionIndicators: number;
  alertEvents: number;
}

export interface StudySession {
  id: string;
  subjectId: string | null;
  taskId: string | null;
  sessionType: SessionType;
  plannedDurationSeconds: number;
  actualDurationSeconds: number;
  startedAt: string;
  endedAt: string;
  completed: boolean;
  monitoringEnabled: boolean;
  monitoringSummary: MonitoringSessionSummary | null;
}

export interface StudyNote {
  id: string;
  subjectId: string | null;
  title: string;
  content: string;
  tags: string[];
  isPinned: boolean;
  sourceMaterialId?: string | null;
  sourceReference?: string | null;
  generatedBy?: ContentOrigin;
  createdAt: string;
  updatedAt: string;
}

export interface Flashcard {
  id: string;
  subjectId: string | null;
  topic: string;
  front: string;
  back: string;
  timesReviewed: number;
  correctCount: number;
  lastReviewedAt: string | null;
  sourceMaterialId?: string | null;
  sourceReference?: string | null;
  difficulty?: "easy" | "medium" | "hard";
  generatedBy?: ContentOrigin;
  createdAt: string;
}

export interface Quiz {
  id: string;
  subjectId: string | null;
  title: string;
  description: string;
  sourceMaterialId?: string | null;
  generatedBy?: ContentOrigin;
  createdAt: string;
}

export interface QuizQuestion {
  id: string;
  quizId: string;
  questionType: QuizQuestionType;
  prompt: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
  orderIndex: number;
  sourceReference?: string | null;
}

export interface QuizAttemptAnswer {
  questionId: string;
  selectedAnswer: string;
  correctAnswer: string;
  isCorrect: boolean;
}

export interface QuizAttempt {
  id: string;
  quizId: string;
  score: number;
  totalQuestions: number;
  answers: QuizAttemptAnswer[];
  completedAt: string;
}
