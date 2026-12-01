"use client";

import * as React from "react";
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Download,
  Edit3,
  Eye,
  FileText,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input, Select, Textarea } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { useToast } from "@/components/ui/toast";
import { formatFileSize } from "@/lib/materials/file-validation";
import {
  getLocalFileBlob,
  getPrivateMaterialSignedUrl,
} from "@/lib/materials/file-blob-storage";
import {
  DEFAULT_ORGANIZATION_OPTIONS,
  organizeExtractedDocumentLocally,
  type OrganizationOptions,
} from "@/lib/materials/local-organizer";
import { MaterialGeneratorsPanel } from "./material-generators-panel";
import type { StudyMaterial, StudyMaterialSection } from "@/types/study";

interface MaterialDetailViewProps {
  material: StudyMaterial;
  sections: StudyMaterialSection[];
  geminiStatus: { configured: boolean; model: string | null };
  initialOrganizePrompt?: boolean;
  onBack: () => void;
  onNavigateTab?: (tab: "notes" | "flashcards" | "quizzes") => void;
}

export function MaterialDetailView({
  material,
  sections,
  geminiStatus,
  initialOrganizePrompt = false,
  onBack,
  onNavigateTab,
}: MaterialDetailViewProps) {
  const {
    workspace,
    isGuest,
    updateStudyMaterial,
    replaceMaterialSections,
    updateMaterialSection,
  } = useWorkspace();
  const { showToast } = useToast();

  const subjects = workspace?.subjects ?? [];
  const [selectedSectionIds, setSelectedSectionIds] = React.useState<string[]>(
    [],
  );
  const [editingMeta, setEditingMeta] = React.useState(false);
  const [titleDraft, setTitleDraft] = React.useState(material.title);
  const [subjectDraft, setSubjectDraft] = React.useState(
    material.subjectId ?? "",
  );
  const [folderDraft, setFolderDraft] = React.useState(material.folder);

  // Original file preview URL
  const [previewUrl, setPreviewUrl] = React.useState<string | null>(null);
  const [showOriginalPreview, setShowOriginalPreview] = React.useState(true);

  // Organization Assistant Dialog
  const [orgModalOpen, setOrgModalOpen] = React.useState(initialOrganizePrompt);
  const [orgOptions, setOrgOptions] = React.useState<OrganizationOptions>(
    DEFAULT_ORGANIZATION_OPTIONS,
  );
  const [orgPreviewSummary, setOrgPreviewSummary] = React.useState(
    material.summary,
  );
  const [orgPreviewTitle, setOrgPreviewTitle] = React.useState(material.title);
  const [organizing, setOrganizing] = React.useState(false);

  // Section edit modal
  const [editingSection, setEditingSection] =
    React.useState<StudyMaterialSection | null>(null);
  const [secTitleDraft, setSecTitleDraft] = React.useState("");
  const [secSummaryDraft, setSecSummaryDraft] = React.useState("");
  const [secContentDraft, setSecContentDraft] = React.useState("");

  React.useEffect(() => {
    let active = true;
    let objectUrl: string | null = null;

    async function loadPreview() {
      if (isGuest || !material.storagePath) {
        const blob = await getLocalFileBlob(material.id);
        if (blob && active) {
          objectUrl = URL.createObjectURL(blob);
          setPreviewUrl(objectUrl);
        }
      } else {
        const signed = await getPrivateMaterialSignedUrl(material.storagePath);
        if (signed && active) {
          setPreviewUrl(signed);
        }
      }
    }

    void loadPreview();
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [material.id, material.storagePath, isGuest]);

  const sortedSections = [...sections].sort(
    (a, b) => a.sectionIndex - b.sectionIndex,
  );

  async function handleSaveMeta(e: React.FormEvent) {
    e.preventDefault();
    if (!titleDraft.trim()) return;
    await updateStudyMaterial(material.id, {
      title: titleDraft.trim(),
      subjectId: subjectDraft || null,
      folder: folderDraft.trim() || "General",
    });
    setEditingMeta(false);
    showToast({ title: "Material details updated", type: "success" });
  }

  function handlePreviewOrganization() {
    const extractionInput = {
      title: material.title,
      rawText: sortedSections.map((s) => s.content).join("\n\n"),
      units: sortedSections.map((s, idx) => ({
        unitNumber: idx + 1,
        sourceRef: s.sourceRef,
        title: s.title,
        text: s.content,
      })),
      pageOrSlideCount: material.pageOrSlideCount,
      wordCount: material.wordCount,
    };
    const organized = organizeExtractedDocumentLocally(extractionInput, orgOptions);
    setOrgPreviewTitle(organized.title);
    setOrgPreviewSummary(organized.summary);
    showToast({
      title: "Preview updated",
      description: `${organized.sections.length} section(s), ${organized.glossaryTerms.length} key term(s), ${organized.examTopics.length} exam topic(s) identified.`,
      type: "info",
    });
  }

  async function handleApplyOrganization(useGemini: boolean) {
    if (sortedSections.length === 0) return;
    setOrganizing(true);
    try {
      const extractionInput = {
        title: orgPreviewTitle.trim() || material.title,
        rawText: sortedSections.map((s) => s.content).join("\n\n"),
        units: sortedSections.map((s, idx) => ({
          unitNumber: idx + 1,
          sourceRef: s.sourceRef,
          title: s.title,
          text: s.content,
        })),
        pageOrSlideCount: material.pageOrSlideCount,
        wordCount: material.wordCount,
      };
      const localOrg = organizeExtractedDocumentLocally(extractionInput, orgOptions);

      if (useGemini && geminiStatus.configured) {
        const res = await fetch("/api/materials/ai", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "organize",
            materialTitle: material.title,
            sections: sortedSections.map((s) => ({
              sourceRef: s.sourceRef,
              title: s.title,
              text: s.content,
            })),
          }),
        });
        if (res.ok) {
          const json = (await res.json()) as { result?: Record<string, unknown> };
          const ai = json.result ?? {};
          await updateStudyMaterial(material.id, {
            title: orgPreviewTitle.trim() || material.title,
            status: "organized",
            processingOrigin: "gemini",
            summary: String(ai.summary ?? (orgPreviewSummary || localOrg.summary)),
            keyTopics: Array.isArray(ai.keyTopics)
              ? ai.keyTopics.map(String)
              : localOrg.keyTopics,
            examTopics: Array.isArray(ai.examTopics)
              ? ai.examTopics.map(String)
              : localOrg.examTopics,
            glossaryTerms: Array.isArray(ai.glossaryTerms)
              ? (ai.glossaryTerms as StudyMaterial["glossaryTerms"])
              : localOrg.glossaryTerms,
            formulas: localOrg.formulas,
          });
          setOrgModalOpen(false);
          showToast({ title: "Material organized with Gemini AI", type: "success" });
          return;
        }
      }

      const studiedSections = new Set(
        sortedSections.filter((section) => section.studied).map((section) => section.content),
      );
      await replaceMaterialSections(material.id, localOrg.sections.map((section) => ({
        ...section,
        studied: studiedSections.has(section.content),
      })));
      await updateStudyMaterial(material.id, {
        title: orgPreviewTitle.trim() || material.title,
        status: "organized",
        processingOrigin: "local",
        summary: orgPreviewSummary.trim() || localOrg.summary,
        keyTopics: localOrg.keyTopics,
        glossaryTerms: localOrg.glossaryTerms,
        formulas: localOrg.formulas,
        examTopics: localOrg.examTopics,
      });
      setOrgModalOpen(false);
      showToast({
        title: "Material organized locally",
        description: "Original document preserved; existing notes untouched.",
        type: "success",
      });
    } catch {
      showToast({ title: "Could not organize material", type: "error" });
    } finally {
      setOrganizing(false);
    }
  }

  function openEditSection(sec: StudyMaterialSection) {
    setEditingSection(sec);
    setSecTitleDraft(sec.title);
    setSecSummaryDraft(sec.summary);
    setSecContentDraft(sec.content);
  }

  async function handleSaveSection(e: React.FormEvent) {
    e.preventDefault();
    if (!editingSection) return;
    await updateMaterialSection(editingSection.id, {
      title: secTitleDraft.trim() || editingSection.title,
      summary: secSummaryDraft.trim(),
      content: secContentDraft,
    });
    setEditingSection(null);
    showToast({ title: "Section updated", type: "success" });
  }

  const derivedNotesCount =
    workspace?.notes.filter((n) => n.sourceMaterialId === material.id).length ?? 0;
  const derivedCardsCount =
    workspace?.flashcards.filter((f) => f.sourceMaterialId === material.id).length ?? 0;
  const derivedQuizzesCount =
    workspace?.quizzes.filter((q) => q.sourceMaterialId === material.id).length ?? 0;

  return (
    <div className="space-y-4">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={onBack}>
            <ArrowLeft className="h-4 w-4" />
            Back to Library
          </Button>
          <Badge variant="outline" className="uppercase">
            {material.fileExtension}
          </Badge>
          <Badge
            variant={
              material.processingOrigin === "gemini" ? "default" : "secondary"
            }
          >
            {material.processingOrigin === "gemini"
              ? "Organized via Gemini AI"
              : "Organized Locally (On-Device)"}
          </Badge>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => setShowOriginalPreview((v) => !v)}
          >
            <Eye className="h-3.5 w-3.5" />
            {showOriginalPreview ? "Hide Original Preview" : "Show Original Preview"}
          </Button>
          <Button size="sm" onClick={() => setOrgModalOpen(true)}>
            <Sparkles className="h-3.5 w-3.5" />
            {material.status === "organized"
              ? "Re-organize Material"
              : "Organize Study Material"}
          </Button>
        </div>
      </div>

      {/* Prompt Banner if Ready but Not Yet Organized */}
      {material.status === "ready" && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-primary/40 bg-primary/10 px-4 py-3 text-xs">
          <div>
            <p className="font-semibold text-foreground">
              Would you like the assistant to organize your study material?
            </p>
            <p className="text-muted-foreground">
              Extract chapters, glossary key terms, formulas, section summaries, and exam topics while keeping the original file intact.
            </p>
          </div>
          <Button size="sm" onClick={() => setOrgModalOpen(true)}>
            Choose Organization Options
          </Button>
        </div>
      )}

      {/* Material Metadata Card */}
      <Card>
        <CardHeader className="pb-3">
          {!editingMeta ? (
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <CardTitle className="text-lg">{material.title}</CardTitle>
                <CardDescription>
                  {material.fileName} · {formatFileSize(material.fileSizeBytes)} ·{" "}
                  {material.pageOrSlideCount ?? sortedSections.length}{" "}
                  {material.fileExtension === "pptx" ? "slide(s)" : "page(s)/section(s)"} ·{" "}
                  {material.wordCount} words
                </CardDescription>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setEditingMeta(true)}
              >
                <Edit3 className="h-3.5 w-3.5" />
                Edit Details
              </Button>
            </div>
          ) : (
            <form onSubmit={handleSaveMeta} className="grid gap-2 sm:grid-cols-4">
              <Input
                value={titleDraft}
                onChange={(e) => setTitleDraft(e.target.value)}
                placeholder="Material title"
              />
              <Select
                value={subjectDraft}
                onChange={(e) => setSubjectDraft(e.target.value)}
              >
                <option value="">No Subject</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </Select>
              <Input
                value={folderDraft}
                onChange={(e) => setFolderDraft(e.target.value)}
                placeholder="Folder"
              />
              <div className="flex gap-2">
                <Button type="submit" size="sm">Save</Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setEditingMeta(false)}
                >
                  Cancel
                </Button>
              </div>
            </form>
          )}
        </CardHeader>
        <CardContent className="space-y-3 text-xs">
          {material.summary && (
            <div className="rounded-xl bg-muted/40 p-3 border border-border">
              <p className="font-semibold text-foreground mb-1">Overview Summary</p>
              <p className="text-muted-foreground leading-relaxed">{material.summary}</p>
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <Badge variant="outline">Notes: {derivedNotesCount}</Badge>
            <Badge variant="outline">Flashcards: {derivedCardsCount}</Badge>
            <Badge variant="outline">Quizzes: {derivedQuizzesCount}</Badge>
            {material.keyTopics.slice(0, 6).map((topic) => (
              <Badge key={topic} variant="secondary">
                {topic}
              </Badge>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Main Split View: Original Preview + Organized Sections */}
      <div
        className={`grid gap-4 ${
          showOriginalPreview ? "lg:grid-cols-2" : "grid-cols-1"
        }`}
      >
        {showOriginalPreview && (
          <Card className="flex flex-col">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="flex items-center gap-2 text-sm">
                  <FileText className="h-4 w-4 text-primary" />
                  Original Document Preview
                </CardTitle>
                {previewUrl && (
                  <a
                    href={previewUrl}
                    download={material.fileName}
                    className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download
                  </a>
                )}
              </div>
            </CardHeader>
            <CardContent className="flex-1">
              {previewUrl && material.fileExtension === "pdf" ? (
                <iframe
                  title={`Preview of ${material.fileName}`}
                  src={previewUrl}
                  className="h-[460px] w-full rounded-xl border border-border bg-white"
                />
              ) : (
                <div className="h-[460px] overflow-y-auto rounded-xl border border-border bg-muted/20 p-3 space-y-3 text-xs">
                  {sortedSections.map((sec) => (
                    <div key={sec.id} className="space-y-1">
                      <p className="font-semibold text-primary">
                        [{sec.sourceRef}] {sec.title}
                      </p>
                      <p className="whitespace-pre-wrap text-muted-foreground leading-relaxed">
                        {sec.content}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Organized Sections & Glossary */}
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2 text-sm">
                <BookOpen className="h-4 w-4 text-primary" />
                Organized Chapters & Sections ({sortedSections.length})
              </CardTitle>
              {selectedSectionIds.length > 0 && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setSelectedSectionIds([])}
                >
                  Clear selection ({selectedSectionIds.length})
                </Button>
              )}
            </div>
            <CardDescription>
              Select specific sections to generate targeted notes, flashcards, or quizzes.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5 max-h-[460px] overflow-y-auto">
            {sortedSections.map((sec) => {
              const selected = selectedSectionIds.includes(sec.id);
              return (
                <div
                  key={sec.id}
                  className={`rounded-xl border p-3 text-xs space-y-1.5 transition-colors ${
                    selected
                      ? "border-primary bg-primary/5"
                      : "border-border bg-card"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <label className="flex items-start gap-2 cursor-pointer flex-1">
                      <input
                        type="checkbox"
                        checked={selected}
                        onChange={() =>
                          setSelectedSectionIds((prev) =>
                            selected
                              ? prev.filter((id) => id !== sec.id)
                              : [...prev, sec.id],
                          )
                        }
                        className="mt-0.5"
                      />
                      <div>
                        <p className="font-semibold text-foreground">
                          {sec.title}
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          Source: {sec.sourceRef}
                        </p>
                      </div>
                    </label>
                    <div className="flex items-center gap-1">
                      {sec.isExamRelevant && (
                        <Badge variant="warning" className="text-[10px]">
                          Exam Topic
                        </Badge>
                      )}
                      <Button
                        size="sm"
                        variant={sec.studied ? "default" : "outline"}
                        className="h-6 px-2 text-[10px]"
                        onClick={() =>
                          void updateMaterialSection(sec.id, {
                            studied: !sec.studied,
                          })
                        }
                      >
                        <CheckCircle2 className="h-3 w-3" />
                        {sec.studied ? "Studied" : "Mark Studied"}
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-6 w-6"
                        aria-label={`Edit ${sec.title}`}
                        onClick={() => openEditSection(sec)}
                      >
                        <Edit3 className="h-3 w-3" />
                      </Button>
                    </div>
                  </div>
                  {sec.summary && (
                    <p className="text-muted-foreground">{sec.summary}</p>
                  )}
                  {sec.keyTerms.length > 0 && (
                    <p className="text-[11px] text-primary">
                      Key terms: {sec.keyTerms.map((t) => t.term).join(", ")}
                    </p>
                  )}
                </div>
              );
            })}
          </CardContent>
        </Card>
      </div>

      {/* Glossary & Formulas Summary Card */}
      {(material.glossaryTerms.length > 0 || material.formulas.length > 0) && (
        <div className="grid gap-4 md:grid-cols-2">
          {material.glossaryTerms.length > 0 && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">
                  Extracted Glossary ({material.glossaryTerms.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-1.5 text-xs max-h-52 overflow-y-auto">
                {material.glossaryTerms.map((g, i) => (
                  <div key={i} className="rounded-lg bg-muted/40 px-2.5 py-1.5">
                    <span className="font-semibold">{g.term}</span>{" "}
                    {g.sourceRef && (
                      <span className="text-[10px] text-muted-foreground">
                        ({g.sourceRef})
                      </span>
                    )}
                    : {g.definition}
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
          {material.formulas.length > 0 && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">
                  Identified Formulas ({material.formulas.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-1.5 text-xs max-h-52 overflow-y-auto">
                {material.formulas.map((f, i) => (
                  <div key={i} className="rounded-lg bg-muted/40 px-2.5 py-1.5">
                    <code className="font-mono font-semibold text-primary">
                      {f.expression}
                    </code>
                    {f.sourceRef && (
                      <span className="ml-2 text-[10px] text-muted-foreground">
                        ({f.sourceRef})
                      </span>
                    )}
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* Integrated Generators & Document Q&A */}
      <MaterialGeneratorsPanel
        material={material}
        sections={sortedSections}
        selectedSectionIds={selectedSectionIds}
        geminiStatus={geminiStatus}
        onNavigateTab={onNavigateTab}
      />

      {/* Organization Assistant Dialog */}
      <Dialog
        open={orgModalOpen}
        onOpenChange={setOrgModalOpen}
        title="Organize Study Material"
        description="Choose what to extract and structure. You can preview edits before applying; existing notes are never overwritten."
      >
        <div className="space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {(
              [
                ["organizeIntoChapters", "Organize into chapters / topics"],
                ["splitLargeSections", "Divide large parts into sections"],
                ["groupRelatedConcepts", "Group related concepts"],
                ["highlightKeyConcepts", "Highlight important concepts"],
                ["identifyKeyTerms", "Identify key terms & definitions"],
                ["createGlossary", "Build glossary"],
                ["identifyFormulas", "Identify formulas & equations"],
                ["generateSectionSummaries", "Generate section summaries"],
                ["identifyExamTopics", "Flag potential exam topics"],
              ] as const
            ).map(([key, label]) => (
              <label key={key} className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={orgOptions[key]}
                  onChange={(e) =>
                    setOrgOptions((prev) => ({ ...prev, [key]: e.target.checked }))
                  }
                />
                <span>{label}</span>
              </label>
            ))}
          </div>

          <div className="space-y-1.5 pt-2 border-t border-border">
            <label className="font-medium">Editable Title Preview</label>
            <Input
              value={orgPreviewTitle}
              onChange={(e) => setOrgPreviewTitle(e.target.value)}
            />
            <label className="font-medium">Editable Summary Preview</label>
            <Textarea
              rows={3}
              value={orgPreviewSummary}
              onChange={(e) => setOrgPreviewSummary(e.target.value)}
            />
          </div>

          <div className="flex flex-wrap justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={handlePreviewOrganization}
            >
              Refresh Preview
            </Button>
            <Button
              type="button"
              disabled={organizing}
              onClick={() => void handleApplyOrganization(false)}
            >
              {organizing ? "Applying..." : "Apply Local Organization"}
            </Button>
            {geminiStatus.configured && (
              <Button
                type="button"
                variant="secondary"
                disabled={organizing}
                onClick={() => void handleApplyOrganization(true)}
              >
                <Sparkles className="h-3.5 w-3.5" />
                Organize with Gemini
              </Button>
            )}
          </div>
        </div>
      </Dialog>

      {/* Edit Section Dialog */}
      <Dialog
        open={Boolean(editingSection)}
        onOpenChange={(open) => !open && setEditingSection(null)}
        title="Edit Extracted Section"
      >
        <form onSubmit={handleSaveSection} className="space-y-3">
          <div className="space-y-1">
            <label className="text-xs font-medium">Section Title</label>
            <Input
              value={secTitleDraft}
              onChange={(e) => setSecTitleDraft(e.target.value)}
              required
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium">Section Summary</label>
            <Textarea
              rows={2}
              value={secSummaryDraft}
              onChange={(e) => setSecSummaryDraft(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium">Extracted Content</label>
            <Textarea
              rows={6}
              value={secContentDraft}
              onChange={(e) => setSecContentDraft(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setEditingSection(null)}
            >
              Cancel
            </Button>
            <Button type="submit">Save Section</Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
