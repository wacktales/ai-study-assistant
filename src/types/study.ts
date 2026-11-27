export type ThemePreference = "light" | "dark" | "system";

export type TaskPriority = "low" | "medium" | "high";

export type SessionType = "focus" | "short_break" | "long_break";

export type QuizQuestionType = "mcq" | "true_false";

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

export interface StudyTask {
  id: string;
  subjectId: string | null;
  title: string;
  description: string;
  priority: TaskPriority;
  completed: boolean;
  dueDate: string | null;
  isAssignment: boolean;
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
  createdAt: string;
}

export interface Quiz {
  id: string;
  subjectId: string | null;
  title: string;
  description: string;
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
