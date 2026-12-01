import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address."),
  password: z.string().min(6, "Password must be at least 6 characters."),
});

export const registerSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, "Please enter your name (at least 2 characters).")
      .max(80, "Name must be 80 characters or fewer."),
    email: z.string().trim().email("Please enter a valid email address."),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters.")
      .max(128, "Password is too long."),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address."),
});

export const resetPasswordSchema = z
  .object({
    password: z
      .string()
      .min(8, "Password must be at least 8 characters.")
      .max(128, "Password is too long."),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

export const profileSchema = z.object({
  fullName: z.string().trim().min(2, "Name must be at least 2 characters.").max(80),
  educationLevel: z.string().trim().min(2).max(60),
});

export const subjectSchema = z.object({
  name: z.string().trim().min(1, "Subject name is required.").max(60),
  code: z.string().trim().max(24).default(""),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Invalid color hex.").default("#6366f1"),
});

export const taskSchema = z.object({
  title: z.string().trim().min(1, "Task title is required.").max(120),
  description: z.string().trim().max(500).default(""),
  subjectId: z.string().nullable().default(null),
  priority: z.enum(["low", "medium", "high"]).default("medium"),
  dueDate: z.string().nullable().default(null),
  isAssignment: z.boolean().default(false),
});

export const examSchema = z.object({
  title: z.string().trim().min(1, "Exam title is required.").max(120),
  subjectId: z.string().nullable().default(null),
  examDate: z.string().min(1, "Exam date is required."),
  location: z.string().trim().max(120).default(""),
  notes: z.string().trim().max(500).default(""),
});

export const noteSchema = z.object({
  title: z.string().trim().min(1, "Note title is required.").max(140),
  subjectId: z.string().nullable().default(null),
  content: z.string().max(20000).default(""),
  tags: z.array(z.string().trim().min(1).max(30)).max(10).default([]),
  isPinned: z.boolean().default(false),
});

export const flashcardSchema = z.object({
  subjectId: z.string().nullable().default(null),
  topic: z.string().trim().min(1, "Topic is required.").max(80),
  front: z.string().trim().min(1, "Front prompt is required.").max(500),
  back: z.string().trim().min(1, "Back answer is required.").max(1000),
});

export const materialMetaSchema = z.object({
  title: z.string().trim().min(1, "Material title is required.").max(160),
  subjectId: z.string().nullable().default(null),
  folder: z.string().trim().max(60).default("General"),
});

export const askDocumentQuestionSchema = z.object({
  question: z
    .string()
    .trim()
    .min(2, "Please enter a question about your study material.")
    .max(600),
});
