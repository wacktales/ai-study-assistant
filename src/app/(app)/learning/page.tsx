import { BookOpen, FileText, HelpCircle, Layers } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  SAMPLE_FLASHCARDS,
  SAMPLE_NOTES,
  SAMPLE_QUIZZES,
} from "@/lib/placeholder-data";

export default function LearningPage() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">My Learning</h2>
        <p className="text-sm text-muted-foreground">
          Notes, Flashcards, and Quizzes workspace. Full interactive editors and
          quiz runner arrive in Phase 4.
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-primary" />
              Notes
            </CardTitle>
            <CardDescription>
              Organize study notes by subject and tags
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {SAMPLE_NOTES.map((note) => (
              <div
                key={note.id}
                className="rounded-xl border border-border p-3 space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">{note.title}</span>
                  {note.isPinned && <Badge>Pinned</Badge>}
                </div>
                <p className="text-xs text-muted-foreground line-clamp-2">
                  {note.content}
                </p>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Layers className="h-5 w-5 text-primary" />
              Flashcards
            </CardTitle>
            <CardDescription>
              Active recall cards grouped by topic
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {SAMPLE_FLASHCARDS.map((card) => (
              <div
                key={card.id}
                className="rounded-xl border border-border p-3 space-y-1.5"
              >
                <Badge variant="secondary">{card.topic}</Badge>
                <p className="text-sm font-medium">{card.front}</p>
                <p className="text-xs text-muted-foreground">
                  Reviewed {card.timesReviewed} times
                </p>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <HelpCircle className="h-5 w-5 text-primary" />
              Quizzes
            </CardTitle>
            <CardDescription>
              Multiple-choice & true/false self-tests
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {SAMPLE_QUIZZES.map((quiz) => (
              <div
                key={quiz.id}
                className="rounded-xl border border-border p-3 space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">{quiz.title}</span>
                  <BookOpen className="h-4 w-4 text-muted-foreground" />
                </div>
                <p className="text-xs text-muted-foreground">
                  {quiz.description}
                </p>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
