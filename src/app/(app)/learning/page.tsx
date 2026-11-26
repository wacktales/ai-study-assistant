"use client";

import * as React from "react";
import { FileText, HelpCircle, Layers } from "lucide-react";
import { Tabs } from "@/components/ui/tabs";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { NotesWorkspace } from "@/components/learning/notes-workspace";
import { FlashcardsWorkspace } from "@/components/learning/flashcards-workspace";
import { QuizzesWorkspace } from "@/components/learning/quizzes-workspace";

export default function LearningPage() {
  const { workspace } = useWorkspace();
  const [activeTab, setActiveTab] = React.useState("notes");

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">My Learning</h2>
        <p className="text-sm text-muted-foreground">
          Organize study notes, practice active recall with flippable
          flashcards, and test yourself with custom quizzes.
        </p>
      </div>

      <Tabs
        activeTab={activeTab}
        onChange={setActiveTab}
        items={[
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

      {activeTab === "notes" && <NotesWorkspace />}
      {activeTab === "flashcards" && <FlashcardsWorkspace />}
      {activeTab === "quizzes" && <QuizzesWorkspace />}
    </div>
  );
}
