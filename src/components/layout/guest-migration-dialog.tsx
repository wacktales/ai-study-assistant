"use client";

import * as React from "react";
import { CloudUpload } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { useToast } from "@/components/ui/toast";

export function GuestMigrationDialog() {
  const { pendingGuestCounts, migrateGuestData, dismissGuestMigration } =
    useWorkspace();
  const { showToast } = useToast();
  const [migrating, setMigrating] = React.useState(false);

  if (!pendingGuestCounts || pendingGuestCounts.total === 0) return null;

  async function handleImport() {
    setMigrating(true);
    const result = await migrateGuestData();
    setMigrating(false);
    if (result.error) {
      showToast({
        title: "Migration failed",
        description: result.error,
        type: "error",
      });
    } else {
      showToast({
        title: "Guest data imported",
        description: `Safely synced ${result.migratedItems} local study items to your cloud account.`,
        type: "success",
      });
    }
  }

  return (
    <Dialog
      open={true}
      onOpenChange={(open) => {
        if (!open && !migrating) dismissGuestMigration(false);
      }}
      title="Import your Guest Mode study data?"
      description="We found local study items saved on this browser from Guest Mode. You can safely copy them into your cloud account."
    >
      <div className="space-y-4">
        <div className="rounded-xl border border-border bg-muted/40 p-3.5 text-sm space-y-1">
          <div className="flex items-center gap-2 font-medium">
            <CloudUpload className="h-4 w-4 text-primary" />
            <span>{pendingGuestCounts.total} total items ready to import</span>
          </div>
          <p className="text-xs text-muted-foreground">
            Subjects: {pendingGuestCounts.subjects} · Tasks:{" "}
            {pendingGuestCounts.tasks} · Exams: {pendingGuestCounts.examinations}{" "}
            · Sessions: {pendingGuestCounts.studySessions} · Notes:{" "}
            {pendingGuestCounts.notes} · Flashcards:{" "}
            {pendingGuestCounts.flashcards} · Quizzes:{" "}
            {pendingGuestCounts.quizzes}
          </p>
        </div>

        <div className="flex flex-wrap justify-end gap-2">
          <Button
            variant="outline"
            disabled={migrating}
            onClick={() => dismissGuestMigration(false)}
          >
            Remind me later
          </Button>
          <Button
            variant="ghost"
            disabled={migrating}
            onClick={() => dismissGuestMigration(true)}
          >
            Discard local data
          </Button>
          <Button disabled={migrating} onClick={handleImport}>
            {migrating ? "Importing..." : "Import to My Account"}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
