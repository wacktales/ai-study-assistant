import type {
  Examination,
  Flashcard,
  Quiz,
  StudyNote,
  StudySession,
  StudyTask,
  Subject,
} from "@/types/study";

export const SAMPLE_SUBJECTS: Subject[] = [
  {
    id: "subj-bio",
    name: "AP Biology",
    code: "BIO-201",
    color: "#10b981",
    createdAt: "2026-11-20T09:00:00.000Z",
  },
  {
    id: "subj-calc",
    name: "Calculus II",
    code: "MATH-102",
    color: "#6366f1",
    createdAt: "2026-11-20T09:05:00.000Z",
  },
  {
    id: "subj-hist",
    name: "Modern World History",
    code: "HIST-110",
    color: "#f59e0b",
    createdAt: "2026-11-20T09:10:00.000Z",
  },
];

export const SAMPLE_TASKS: StudyTask[] = [
  {
    id: "task-1",
    subjectId: "subj-calc",
    title: "Complete Integration by Parts problem set",
    description: "Problems 1–14 from Chapter 7 workbook",
    priority: "high",
    completed: false,
    dueDate: "2026-11-27",
    isAssignment: true,
    createdAt: "2026-11-25T10:00:00.000Z",
    completedAt: null,
  },
  {
    id: "task-2",
    subjectId: "subj-bio",
    title: "Review cellular respiration pathways",
    description: "Compare glycolysis, Krebs cycle, and oxidative phosphorylation",
    priority: "medium",
    completed: false,
    dueDate: "2026-11-28",
    isAssignment: false,
    createdAt: "2026-11-25T11:00:00.000Z",
    completedAt: null,
  },
  {
    id: "task-3",
    subjectId: "subj-hist",
    title: "Outline primary sources essay",
    description: "Draft thesis and 3 supporting arguments",
    priority: "low",
    completed: true,
    dueDate: "2026-11-26",
    isAssignment: true,
    createdAt: "2026-11-24T15:00:00.000Z",
    completedAt: "2026-11-25T19:00:00.000Z",
  },
];

export const SAMPLE_EXAMINATIONS: Examination[] = [
  {
    id: "exam-1",
    subjectId: "subj-calc",
    title: "Calculus II Midterm Exam",
    examDate: "2026-12-04",
    location: "Hall B — Room 204",
    notes: "Covers chapters 5–7; bring scientific calculator",
    createdAt: "2026-11-20T09:30:00.000Z",
  },
  {
    id: "exam-2",
    subjectId: "subj-bio",
    title: "Cellular Energetics Quiz",
    examDate: "2026-12-01",
    location: "Science Lab 102",
    notes: "Focus on ATP yield and enzyme regulation",
    createdAt: "2026-11-21T09:30:00.000Z",
  },
];

export const SAMPLE_SESSIONS: StudySession[] = [
  {
    id: "sess-1",
    subjectId: "subj-calc",
    taskId: "task-1",
    sessionType: "focus",
    plannedDurationSeconds: 1500,
    actualDurationSeconds: 1500,
    startedAt: "2026-11-26T07:00:00.000Z",
    endedAt: "2026-11-26T07:25:00.000Z",
    completed: true,
    monitoringEnabled: false,
    monitoringSummary: null,
  },
  {
    id: "sess-2",
    subjectId: "subj-bio",
    taskId: "task-2",
    sessionType: "focus",
    plannedDurationSeconds: 1500,
    actualDurationSeconds: 1500,
    startedAt: "2026-11-25T18:00:00.000Z",
    endedAt: "2026-11-25T18:25:00.000Z",
    completed: true,
    monitoringEnabled: false,
    monitoringSummary: null,
  },
];

export const SAMPLE_NOTES: StudyNote[] = [
  {
    id: "note-1",
    subjectId: "subj-bio",
    title: "ATP Yield Breakdown",
    content:
      "Glycolysis yields 2 net ATP + 2 NADH. Citric Acid Cycle adds 2 ATP + 6 NADH + 2 FADH2 per glucose.",
    tags: ["metabolism", "midterm"],
    isPinned: true,
    createdAt: "2026-11-22T12:00:00.000Z",
    updatedAt: "2026-11-25T14:00:00.000Z",
  },
];

export const SAMPLE_FLASHCARDS: Flashcard[] = [
  {
    id: "fc-1",
    subjectId: "subj-bio",
    topic: "Cellular Respiration",
    front: "Where does the Krebs (Citric Acid) cycle occur in eukaryotic cells?",
    back: "In the mitochondrial matrix.",
    timesReviewed: 3,
    correctCount: 3,
    lastReviewedAt: "2026-11-25T16:00:00.000Z",
    createdAt: "2026-11-22T12:15:00.000Z",
  },
];

export const SAMPLE_QUIZZES: Quiz[] = [
  {
    id: "quiz-1",
    subjectId: "subj-calc",
    title: "Integration Techniques Check",
    description: "Quick self-check on u-substitution and integration by parts.",
    createdAt: "2026-11-24T10:00:00.000Z",
  },
];
