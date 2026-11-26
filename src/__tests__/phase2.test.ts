import { beforeEach, describe, expect, test, vi } from "vitest";
import {
  clearGuestWorkspace,
  createGuestRepository,
  GUEST_STORAGE_KEY,
} from "@/lib/repository/guest-storage";
import {
  countGuestItems,
  migrateGuestDataToSupabase,
} from "@/lib/repository/migrate-guest";
import {
  loginSchema,
  registerSchema,
  subjectSchema,
  taskSchema,
} from "@/lib/validation/study";
import type { SupabaseClient } from "@supabase/supabase-js";

describe("Phase 2 Validation, Guest Repository, and Migration", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  test("validates auth and entity schemas properly", () => {
    expect(
      loginSchema.safeParse({ email: "bad-email", password: "123" }).success,
    ).toBe(false);
    expect(
      loginSchema.safeParse({ email: "alex@edu.org", password: "password123" })
        .success,
    ).toBe(true);

    const mismatch = registerSchema.safeParse({
      fullName: "Alex",
      email: "alex@edu.org",
      password: "password123",
      confirmPassword: "differentPassword",
    });
    expect(mismatch.success).toBe(false);

    expect(
      subjectSchema.safeParse({ name: "Physics", code: "PHY-101", color: "#10b981" })
        .success,
    ).toBe(true);
    expect(
      taskSchema.safeParse({ title: "Read Chapter 3", priority: "high" }).success,
    ).toBe(true);
  });

  test("Guest Repository performs CRUD in localStorage and nullifies subject refs on delete", async () => {
    const repo = createGuestRepository();
    const subject = await repo.createSubject({
      name: "Biology",
      code: "BIO-101",
      color: "#10b981",
    });
    const task = await repo.createTask({
      subjectId: subject.id,
      title: "Lab prep",
      description: "",
      priority: "high",
      completed: false,
      dueDate: "2026-12-01",
      isAssignment: true,
    });

    let snapshot = await repo.loadWorkspace();
    expect(snapshot.subjects).toHaveLength(1);
    expect(snapshot.tasks).toHaveLength(1);
    expect(snapshot.tasks[0]?.subjectId).toBe(subject.id);

    await repo.deleteSubject(subject.id);
    snapshot = await repo.loadWorkspace();
    expect(snapshot.subjects).toHaveLength(0);
    expect(snapshot.tasks[0]?.subjectId).toBeNull();

    await repo.updateTask(task.id, { completed: true });
    snapshot = await repo.loadWorkspace();
    expect(snapshot.tasks[0]?.completed).toBe(true);
    expect(snapshot.tasks[0]?.completedAt).not.toBeNull();

    expect(window.localStorage.getItem(GUEST_STORAGE_KEY)).not.toBeNull();
    clearGuestWorkspace();
    expect(window.localStorage.getItem(GUEST_STORAGE_KEY)).toBeNull();
  });

  test("migrates guest items to Supabase in dependency order", async () => {
    const repo = createGuestRepository();
    const subj = await repo.createSubject({
      name: "Math",
      code: "M101",
      color: "#6366f1",
    });
    await repo.createTask({
      subjectId: subj.id,
      title: "Practice integrals",
      description: "",
      priority: "medium",
      completed: false,
      dueDate: null,
      isAssignment: false,
    });

    const snapshot = await repo.loadWorkspace();
    expect(countGuestItems(snapshot).total).toBe(2);

    const calledTables: string[] = [];
    const fakeSupabase = {
      from: vi.fn((table: string) => {
        calledTables.push(table);
        return {
          upsert: vi.fn().mockResolvedValue({ error: null }),
        };
      }),
    } as unknown as SupabaseClient;

    const result = await migrateGuestDataToSupabase(
      fakeSupabase,
      "user-123",
      snapshot,
    );
    expect(result.error).toBeNull();
    expect(result.migratedItems).toBe(2);
    expect(calledTables).toEqual(["subjects", "tasks"]);
  });
});
