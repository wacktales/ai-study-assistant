"use client";

import * as React from "react";
import { Edit3, FileText, Pin, Plus, Search, Trash2 } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input, Select, Textarea } from "@/components/ui/input";
import { ConfirmDialog, Dialog } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { useToast } from "@/components/ui/toast";
import { noteSchema } from "@/lib/validation/study";
import type { StudyNote } from "@/types/study";

export function NotesWorkspace() {
  const { workspace, createNote, updateNote, deleteNote } = useWorkspace();
  const { showToast } = useToast();

  const subjects = workspace?.subjects ?? [];
  const notes = workspace?.notes ?? [];
  const materials = workspace?.studyMaterials ?? [];

  const [searchQuery, setSearchQuery] = React.useState("");
  const [subjectFilter, setSubjectFilter] = React.useState("all");

  const [editorOpen, setEditorOpen] = React.useState(false);
  const [editingNote, setEditingNote] = React.useState<StudyNote | null>(null);
  const [title, setTitle] = React.useState("");
  const [subjectId, setSubjectId] = React.useState("");
  const [content, setContent] = React.useState("");
  const [tagsText, setTagsText] = React.useState("");
  const [isPinned, setIsPinned] = React.useState(false);

  const [deleteTarget, setDeleteTarget] = React.useState<StudyNote | null>(null);

  const filteredNotes = [...notes]
    .filter((note) => {
      if (subjectFilter !== "all" && note.subjectId !== subjectFilter) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const inTitle = note.title.toLowerCase().includes(q);
        const inContent = note.content.toLowerCase().includes(q);
        const inTags = note.tags.some((t) => t.toLowerCase().includes(q));
        return inTitle || inContent || inTags;
      }
      return true;
    })
    .sort((a, b) => Number(b.isPinned) - Number(a.isPinned));

  function openNewNote() {
    setEditingNote(null);
    setTitle("");
    setSubjectId("");
    setContent("");
    setTagsText("");
    setIsPinned(false);
    setEditorOpen(true);
  }

  function openEditNote(note: StudyNote) {
    setEditingNote(note);
    setTitle(note.title);
    setSubjectId(note.subjectId ?? "");
    setContent(note.content);
    setTagsText(note.tags.join(", "));
    setIsPinned(note.isPinned);
    setEditorOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const tags = tagsText
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);

    const parsed = noteSchema.safeParse({
      title,
      subjectId: subjectId || null,
      content,
      tags,
      isPinned,
    });
    if (!parsed.success) {
      showToast({
        title: "Invalid note",
        description: parsed.error.issues[0]?.message,
        type: "error",
      });
      return;
    }

    if (editingNote) {
      await updateNote(editingNote.id, parsed.data);
      showToast({ title: "Note updated", type: "success" });
    } else {
      await createNote(parsed.data);
      showToast({ title: "Note created", type: "success" });
    }
    setEditorOpen(false);
  }

  async function handleDeleteConfirmed() {
    if (!deleteTarget) return;
    await deleteNote(deleteTarget.id);
    showToast({ title: `Deleted "${deleteTarget.title}"`, type: "info" });
    setDeleteTarget(null);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-wrap gap-2">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              aria-label="Search notes"
              placeholder="Search notes by title, content, or tag..."
              className="pl-9"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <Select
            aria-label="Filter notes by subject"
            className="w-44"
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value)}
          >
            <option value="all">All Subjects</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </Select>
        </div>
        <Button onClick={openNewNote}>
          <Plus className="h-4 w-4" />
          New Note
        </Button>
      </div>

      {filteredNotes.length === 0 ? (
        <EmptyState
          icon={<FileText className="h-6 w-6" />}
          title="No notes found"
          description="Write structured study notes, organize them by subject, and tag key exam concepts."
          action={
            <Button onClick={openNewNote}>
              <Plus className="h-4 w-4" />
              Create First Note
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredNotes.map((note) => {
            const subj = subjects.find((s) => s.id === note.subjectId);
            return (
              <Card key={note.id} className="flex flex-col justify-between">
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <CardTitle className="text-base truncate">
                        {note.title}
                      </CardTitle>
                      <CardDescription>
                        {subj?.name ?? "General"} · Updated{" "}
                        {note.updatedAt.slice(0, 10)}
                      </CardDescription>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={note.isPinned ? "Unpin note" : "Pin note"}
                      onClick={() =>
                        void updateNote(note.id, { isPinned: !note.isPinned })
                      }
                    >
                      <Pin
                        className={`h-4 w-4 ${
                          note.isPinned
                            ? "text-primary fill-primary"
                            : "text-muted-foreground"
                        }`}
                      />
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  <p className="text-sm text-muted-foreground whitespace-pre-line line-clamp-4">
                    {note.content || "Empty note"}
                  </p>
                  {note.sourceMaterialId && (
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-primary">
                      <Badge variant="outline" className="text-[10px]">
                        From:{" "}
                        {materials.find((m) => m.id === note.sourceMaterialId)
                          ?.title ?? "Uploaded Material"}
                        {note.sourceReference ? ` (${note.sourceReference})` : ""}
                      </Badge>
                    </div>
                  )}
                  {note.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {note.tags.map((tag) => (
                        <Badge key={tag} variant="secondary">
                          #{tag}
                        </Badge>
                      ))}
                    </div>
                  )}
                  <div className="flex justify-end gap-1 pt-2 border-t border-border">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => openEditNote(note)}
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      Edit
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setDeleteTarget(note)}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-destructive" />
                      Delete
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <Dialog
        open={editorOpen}
        onOpenChange={setEditorOpen}
        title={editingNote ? "Edit Study Note" : "Create Study Note"}
      >
        <form onSubmit={handleSave} className="space-y-3">
          <div className="space-y-1">
            <label htmlFor="note-title" className="text-xs font-medium">
              Title
            </label>
            <Input
              id="note-title"
              placeholder="Mitochondria & ATP Summary"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label htmlFor="note-subject" className="text-xs font-medium">
                Subject
              </label>
              <Select
                id="note-subject"
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
              >
                <option value="">General</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1">
              <label htmlFor="note-tags" className="text-xs font-medium">
                Tags (comma-separated)
              </label>
              <Input
                id="note-tags"
                placeholder="exam, chapter-4"
                value={tagsText}
                onChange={(e) => setTagsText(e.target.value)}
              />
            </div>
          </div>
          <div className="space-y-1">
            <label htmlFor="note-content" className="text-xs font-medium">
              Content
            </label>
            <Textarea
              id="note-content"
              className="min-h-[160px]"
              placeholder="Write your notes here..."
              value={content}
              onChange={(e) => setContent(e.target.value)}
            />
          </div>
          <label className="flex items-center gap-2 text-xs">
            <input
              type="checkbox"
              checked={isPinned}
              onChange={(e) => setIsPinned(e.target.checked)}
            />
            Pin this note to the top
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setEditorOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">
              {editingNote ? "Save Changes" : "Create Note"}
            </Button>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete note?"
        description={`Are you sure you want to delete "${deleteTarget?.title ?? ""}"?`}
        confirmLabel="Delete"
        destructive
        onConfirm={handleDeleteConfirmed}
      />
    </div>
  );
}
