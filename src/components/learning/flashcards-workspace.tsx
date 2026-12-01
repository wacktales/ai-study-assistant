"use client";

import * as React from "react";
import {
  Check,
  Edit3,
  Layers,
  Play,
  Plus,
  RotateCw,
  Trash2,
  X,
} from "lucide-react";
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
import { flashcardSchema } from "@/lib/validation/study";
import type { Flashcard } from "@/types/study";

export function FlashcardsWorkspace() {
  const { workspace, createFlashcard, updateFlashcard, deleteFlashcard } =
    useWorkspace();
  const { showToast } = useToast();

  const subjects = workspace?.subjects ?? [];
  const flashcards = workspace?.flashcards ?? [];
  const materials = workspace?.studyMaterials ?? [];

  const [subjectFilter, setSubjectFilter] = React.useState("all");
  const [topicFilter, setTopicFilter] = React.useState("all");

  // Create / Edit modal
  const [createOpen, setCreateOpen] = React.useState(false);
  const [editingCard, setEditingCard] = React.useState<Flashcard | null>(null);
  const [subjectId, setSubjectId] = React.useState("");
  const [topic, setTopic] = React.useState("");
  const [front, setFront] = React.useState("");
  const [back, setBack] = React.useState("");

  // Review mode
  const [reviewing, setReviewing] = React.useState(false);
  const [reviewIndex, setReviewIndex] = React.useState(0);
  const [flipped, setFlipped] = React.useState(false);
  const [deleteTarget, setDeleteTarget] = React.useState<Flashcard | null>(
    null,
  );

  const topics = Array.from(new Set(flashcards.map((c) => c.topic)));

  const filteredCards = flashcards.filter((card) => {
    if (subjectFilter !== "all" && card.subjectId !== subjectFilter) {
      return false;
    }
    if (topicFilter !== "all" && card.topic !== topicFilter) return false;
    return true;
  });

  function openNewCardModal() {
    setEditingCard(null);
    setSubjectId("");
    setTopic("");
    setFront("");
    setBack("");
    setCreateOpen(true);
  }

  function openEditCardModal(card: Flashcard) {
    setEditingCard(card);
    setSubjectId(card.subjectId ?? "");
    setTopic(card.topic);
    setFront(card.front);
    setBack(card.back);
    setCreateOpen(true);
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const parsed = flashcardSchema.safeParse({
      subjectId: subjectId || null,
      topic,
      front,
      back,
    });
    if (!parsed.success) {
      showToast({
        title: "Invalid flashcard",
        description: parsed.error.issues[0]?.message,
        type: "error",
      });
      return;
    }
    if (editingCard) {
      await updateFlashcard(editingCard.id, parsed.data);
      showToast({ title: "Flashcard updated", type: "success" });
    } else {
      await createFlashcard(parsed.data);
      showToast({ title: "Flashcard added", type: "success" });
    }
    setEditingCard(null);
    setFront("");
    setBack("");
    setCreateOpen(false);
  }

  function startReview() {
    if (filteredCards.length === 0) return;
    setReviewIndex(0);
    setFlipped(false);
    setReviewing(true);
  }

  async function markReviewResult(gotIt: boolean) {
    const card = filteredCards[reviewIndex];
    if (!card) return;
    await updateFlashcard(card.id, {
      timesReviewed: card.timesReviewed + 1,
      correctCount: card.correctCount + (gotIt ? 1 : 0),
      lastReviewedAt: new Date().toISOString(),
    });
    if (reviewIndex + 1 < filteredCards.length) {
      setReviewIndex((i) => i + 1);
      setFlipped(false);
    } else {
      setReviewing(false);
      showToast({
        title: "Review complete!",
        description: `Reviewed ${filteredCards.length} flashcard(s).`,
        type: "success",
      });
    }
  }

  if (reviewing && filteredCards[reviewIndex]) {
    const card = filteredCards[reviewIndex];
    return (
      <Card className="mx-auto max-w-2xl">
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>
              Revision Mode ({reviewIndex + 1} / {filteredCards.length})
            </CardTitle>
            <CardDescription>Topic: {card.topic}</CardDescription>
          </div>
          <Button variant="ghost" size="sm" onClick={() => setReviewing(false)}>
            Exit Review
          </Button>
        </CardHeader>
        <CardContent className="space-y-6">
          <button
            type="button"
            onClick={() => setFlipped((f) => !f)}
            className="w-full min-h-[220px] rounded-2xl border-2 border-dashed border-primary/40 bg-muted/30 p-8 text-center transition-colors hover:bg-muted/50 cursor-pointer flex flex-col items-center justify-center gap-3"
          >
            <Badge variant={flipped ? "success" : "default"}>
              {flipped ? "Answer" : "Question / Prompt"}
            </Badge>
            <p className="text-lg font-medium">
              {flipped ? card.back : card.front}
            </p>
            <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
              <RotateCw className="h-3.5 w-3.5" />
              Click card to flip
            </span>
          </button>

          <div className="flex flex-wrap justify-center gap-3">
            {!flipped ? (
              <Button onClick={() => setFlipped(true)}>
                <RotateCw className="h-4 w-4" />
                Reveal Answer
              </Button>
            ) : (
              <>
                <Button
                  variant="outline"
                  onClick={() => void markReviewResult(false)}
                >
                  <X className="h-4 w-4 text-amber-500" />
                  Needs More Review
                </Button>
                <Button onClick={() => void markReviewResult(true)}>
                  <Check className="h-4 w-4" />
                  Got It Right
                </Button>
              </>
            )}
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          <Select
            aria-label="Filter flashcards by subject"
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
          <Select
            aria-label="Filter flashcards by topic"
            className="w-44"
            value={topicFilter}
            onChange={(e) => setTopicFilter(e.target.value)}
          >
            <option value="all">All Topics</option>
            {topics.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </Select>
        </div>

        <div className="flex gap-2">
          <Button
            variant="outline"
            disabled={filteredCards.length === 0}
            onClick={startReview}
          >
            <Play className="h-4 w-4" />
            Study Deck ({filteredCards.length})
          </Button>
          <Button onClick={openNewCardModal}>
            <Plus className="h-4 w-4" />
            Add Flashcard
          </Button>
        </div>
      </div>

      {filteredCards.length === 0 ? (
        <EmptyState
          icon={<Layers className="h-6 w-6" />}
          title="No flashcards yet"
          description="Create question-and-answer flashcards grouped by topic for fast active-recall revision."
          action={
            <Button onClick={openNewCardModal}>
              <Plus className="h-4 w-4" />
              Create Flashcard
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredCards.map((card) => {
            const subj = subjects.find((s) => s.id === card.subjectId);
            const mat = card.sourceMaterialId
              ? materials.find((m) => m.id === card.sourceMaterialId)
              : null;
            const accuracy =
              card.timesReviewed > 0
                ? Math.round((card.correctCount / card.timesReviewed) * 100)
                : null;
            return (
              <Card key={card.id}>
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="secondary">{card.topic}</Badge>
                    <div className="flex items-center gap-0.5">
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Edit flashcard"
                        onClick={() => openEditCardModal(card)}
                      >
                        <Edit3 className="h-3.5 w-3.5 text-muted-foreground" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Delete flashcard"
                        onClick={() => setDeleteTarget(card)}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-muted-foreground hover:text-destructive" />
                      </Button>
                    </div>
                  </div>
                  <CardDescription>{subj?.name ?? "General"}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-2">
                  <p className="text-sm font-medium">{card.front}</p>
                  <p className="text-xs text-muted-foreground border-t border-border pt-2">
                    Answer: {card.back}
                  </p>
                  {(mat || card.sourceReference) && (
                    <Badge variant="outline" className="text-[10px]">
                      Source: {mat?.title ?? "Material"}
                      {card.sourceReference ? ` (${card.sourceReference})` : ""}
                    </Badge>
                  )}
                  <p className="text-[11px] text-muted-foreground">
                    Reviewed {card.timesReviewed}x
                    {accuracy !== null ? ` · ${accuracy}% recall` : ""}
                  </p>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <Dialog
        open={createOpen}
        onOpenChange={(open) => {
          setCreateOpen(open);
          if (!open) setEditingCard(null);
        }}
        title={editingCard ? "Edit Flashcard" : "Add Flashcard"}
      >
        <form onSubmit={handleCreate} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label htmlFor="fc-subject" className="text-xs font-medium">
                Subject
              </label>
              <Select
                id="fc-subject"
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
              <label htmlFor="fc-topic" className="text-xs font-medium">
                Topic / Deck
              </label>
              <Input
                id="fc-topic"
                placeholder="Cell Biology"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                required
              />
            </div>
          </div>
          <div className="space-y-1">
            <label htmlFor="fc-front" className="text-xs font-medium">
              Front (Question)
            </label>
            <Textarea
              id="fc-front"
              placeholder="What is the powerhouse of the cell?"
              value={front}
              onChange={(e) => setFront(e.target.value)}
              required
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="fc-back" className="text-xs font-medium">
              Back (Answer)
            </label>
            <Textarea
              id="fc-back"
              placeholder="The mitochondrion."
              value={back}
              onChange={(e) => setBack(e.target.value)}
              required
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save Flashcard</Button>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete flashcard?"
        description="This removes the flashcard and its review count."
        confirmLabel="Delete"
        destructive
        onConfirm={async () => {
          if (!deleteTarget) return;
          await deleteFlashcard(deleteTarget.id);
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}
