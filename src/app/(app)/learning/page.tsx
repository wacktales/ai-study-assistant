"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import { FileText, FolderOpen, HelpCircle, Layers } from "lucide-react";
import { Tabs } from "@/components/ui/tabs";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { MaterialsWorkspace } from "@/components/learning/materials-workspace";
import { NotesWorkspace } from "@/components/learning/notes-workspace";
import { FlashcardsWorkspace } from "@/components/learning/flashcards-workspace";
import { QuizzesWorkspace } from "@/components/learning/quizzes-workspace";

export default function LearningPage() {
  const { workspace } = useWorkspace();
  const searchParams = useSearchParams();
  const tabParam = searchParams?.get("tab") ?? null;
  const materialParam = searchParams?.get("materialId") ?? null;

  const [manualTab, setManualTab] = React.useState<string | null>(null);

  const activeTab =
    manualTab ??
    (tabParam &&
    ["materials", "notes", "flashcards", "quizzes"].includes(tabParam)
      ? tabParam
      : "notes");

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-bold tracking-tight">My Learning</h2>
        <p className="text-sm text-muted-foreground">
          Upload study materials, organize structured notes, practice active
          recall with flashcards, and test yourself with custom quizzes.
        </p>
      </div>

      <Tabs
        activeTab={activeTab}
        onChange={(tab) => setManualTab(tab)}
        items={[
          {
            id: "materials",
            label: "Study Materials",
            icon: <FolderOpen className="h-4 w-4" />,
            badge: workspace?.studyMaterials.length ?? 0,
          },
          {
            id: "notes",
            label: "Notes",
            icon: <FileText className="h-4 w-4" />,
            badge: workspace?.notes.length ?? 0,
          },
          {
            id: "flashcards",
            label: "Flashcards",
            icon: <Layers className="h-4 w-4" />,
            badge: workspace?.flashcards.length ?? 0,
          },
          {
            id: "quizzes",
            label: "Quizzes",
            icon: <HelpCircle className="h-4 w-4" />,
            badge: workspace?.quizzes.length ?? 0,
          },
        ]}
      />

      {activeTab === "materials" && (
        <MaterialsWorkspace
          initialMaterialId={materialParam}
          onNavigateTab={(tab) => setManualTab(tab)}
        />
      )}
      {activeTab === "notes" && <NotesWorkspace />}
      {activeTab === "flashcards" && <FlashcardsWorkspace />}
      {activeTab === "quizzes" && <QuizzesWorkspace />}
    </div>
  );
}
