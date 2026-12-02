import type { Metadata } from "next";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "About Aqedivo",
};

export default function AboutPage() {
  return (
    <div className="max-w-2xl space-y-6">
      <div className="space-y-1">
        <h2 className="text-lg font-bold tracking-tight">About &amp; Credits</h2>
        <p className="text-sm text-muted-foreground">
          Aqedivo is an AI study assistant for organizing coursework, planning study sessions,
          and practicing with your own materials.
        </p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Why we built Aqedivo</CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          <p>
            We built Aqedivo to help students spend less time switching between
            apps for deadlines, lecture files, timers, and revision. We wanted
            those tools in one place, with study materials processed in the
            browser by default and focus monitoring available as an option.
          </p>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>How to use it</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="list-disc space-y-2 pl-5 text-sm text-muted-foreground">
            <li>Use Planner to organize assignments and exams by subject.</li>
            <li>Use Focus Room to time study sessions and breaks.</li>
            <li>Upload lecture files in My Learning and turn them into notes, flashcards, or practice quizzes.</li>
            <li>Check Progress to see what you’ve studied and which topics need more practice.</li>
          </ul>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Created by</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="space-y-2 text-sm">
            <li>Paolo Gavino</li>
            <li>Kraus Angeles</li>
            <li>Jondict Sanga</li>
          </ul>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>AI and technology credits</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="space-y-4 text-sm">
            <div>
              <dt className="font-semibold">Google Gemini</dt>
              <dd className="text-muted-foreground">
                Optional AI for organizing documents and generating study resources.
              </dd>
            </div>
            <div>
              <dt className="font-semibold">Google MediaPipe</dt>
              <dd className="text-muted-foreground">
                Powers optional on-device webcam focus monitoring.
              </dd>
            </div>
            <div>
              <dt className="font-semibold">Aqedivo Local Organizer</dt>
              <dd className="text-muted-foreground">
                Organizes documents and generates practice materials in your browser by default.
              </dd>
            </div>
          </dl>
        </CardContent>
      </Card>
    </div>
  );
}
