"use client";

import * as React from "react";
import {
  AlertCircle,
  BookOpen,
  FileText,
  FolderOpen,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Upload,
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
import { Input, Select } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { ConfirmDialog, Dialog } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { useToast } from "@/components/ui/toast";
import {
  formatFileSize,
  sanitizeMaterialTitle,
  validateMaterialFile,
} from "@/lib/materials/file-validation";
import { extractStudyMaterialFile } from "@/lib/materials/extractors";
import {
  DEFAULT_ORGANIZATION_OPTIONS,
  organizeExtractedDocumentLocally,
} from "@/lib/materials/local-organizer";
import {
  deleteLocalFileBlob,
  deletePrivateMaterialObject,
  saveLocalFileBlob,
  uploadMaterialToPrivateStorage,
} from "@/lib/materials/file-blob-storage";
import { MaterialDetailView } from "./material-detail-view";
import type { StudyMaterial } from "@/types/study";

interface UploadQueueItem {
  localId: string;
  fileName: string;
  fileSizeBytes: number;
  progress: number;
  stage: string;
  status: "processing" | "done" | "error" | "cancelled";
  error?: string;
  abortController: AbortController;
}

interface MaterialsWorkspaceProps {
  initialMaterialId?: string | null;
  onNavigateTab?: (tab: "notes" | "flashcards" | "quizzes") => void;
}

export function MaterialsWorkspace({
  initialMaterialId = null,
  onNavigateTab,
}: MaterialsWorkspaceProps) {
  const {
    workspace,
    isGuest,
    createSubject,
    createStudyMaterial,
    updateStudyMaterial,
    deleteStudyMaterial,
    replaceMaterialSections,
  } = useWorkspace();
  const { showToast } = useToast();

  const subjects = workspace?.subjects ?? [];
  const materials = workspace?.studyMaterials ?? [];
  const allSections = workspace?.studyMaterialSections ?? [];

  const [serverGeminiStatus, setGeminiStatus] = React.useState<{
    configured: boolean;
    model: string | null;
  }>({ configured: false, model: null });

  const geminiStatus = isGuest ? { configured: false, model: null } : serverGeminiStatus;

  React.useEffect(() => {
    let active = true;
    fetch("/api/materials/ai")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { configured?: boolean; model?: string | null } | null) => {
        if (!active || !data) return;
        setGeminiStatus({
          configured: Boolean(data.configured),
          model: data.model ?? null,
        });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Upload controls
  const [uploadSubjectId, setUploadSubjectId] = React.useState("");
  const [uploadFolder, setUploadFolder] = React.useState("General");
  const [newSubjOpen, setNewSubjOpen] = React.useState(false);
  const [newSubjName, setNewSubjName] = React.useState("");
  const [dragActive, setDragActive] = React.useState(false);
  const [queue, setQueue] = React.useState<UploadQueueItem[]>([]);
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  // Library filters
  const [searchQuery, setSearchQuery] = React.useState("");
  const [subjectFilter, setSubjectFilter] = React.useState("all");
  const [sortBy, setSortBy] = React.useState<"newest" | "oldest" | "title">(
    "newest",
  );

  // Selected material view & prompt flow
  const [activeMaterialId, setActiveMaterialId] = React.useState<string | null>(
    initialMaterialId,
  );
  const [promptOrgForId, setPromptOrgForId] = React.useState<string | null>(
    null,
  );

  // Rename / Delete modals
  const [renameTarget, setRenameTarget] = React.useState<StudyMaterial | null>(
    null,
  );
  const [renameTitle, setRenameTitle] = React.useState("");
  const [deleteTarget, setDeleteTarget] = React.useState<StudyMaterial | null>(
    null,
  );
  const [deleteDerived, setDeleteDerived] = React.useState(false);

  const activeMaterial =
    materials.find((m) => m.id === activeMaterialId) ?? null;

  async function processSingleFile(file: File) {
    const localId = crypto.randomUUID();
    const controller = new AbortController();

    setQueue((prev) => [
      {
        localId,
        fileName: file.name,
        fileSizeBytes: file.size,
        progress: 5,
        stage: "Validating file...",
        status: "processing",
        abortController: controller,
      },
      ...prev,
    ]);

    function updateQueue(patch: Partial<UploadQueueItem>) {
      setQueue((prev) =>
        prev.map((item) =>
          item.localId === localId ? { ...item, ...patch } : item,
        ),
      );
    }

    try {
      const validation = await validateMaterialFile(file);
      if (!validation.valid || !validation.extension) {
        updateQueue({
          status: "error",
          progress: 100,
          stage: "Validation failed",
          error: validation.error,
        });
        showToast({
          title: "Upload rejected",
          description: validation.error,
          type: "error",
        });
        return;
      }

      const extraction = await extractStudyMaterialFile(
        file,
        validation.extension,
        {
          signal: controller.signal,
          onProgress: (percent, stage) => {
            updateQueue({ progress: percent, stage });
          },
        },
      );

      controller.signal.throwIfAborted();

      updateQueue({ progress: 92, stage: "Saving material..." });
      const localOrg = organizeExtractedDocumentLocally(
        extraction,
        DEFAULT_ORGANIZATION_OPTIONS,
      );

      const created = await createStudyMaterial({
        subjectId: uploadSubjectId || null,
        folder: uploadFolder.trim() || "General",
        title: extraction.title || sanitizeMaterialTitle(file.name),
        fileName: file.name,
        fileExtension: validation.extension,
        mimeType: file.type || "application/octet-stream",
        fileSizeBytes: file.size,
        storagePath: null,
        status: "extracting",
        errorMessage: null,
        pageOrSlideCount: extraction.pageOrSlideCount,
        wordCount: extraction.wordCount,
        processingOrigin: "local",
        summary: localOrg.summary,
        keyTopics: localOrg.keyTopics,
        glossaryTerms: localOrg.glossaryTerms,
        formulas: localOrg.formulas,
        examTopics: localOrg.examTopics,
        lastStudiedAt: null,
      });

      try {
        await replaceMaterialSections(created.id, localOrg.sections);
        await updateStudyMaterial(created.id, { status: "ready" });
      } catch (error) {
        await deleteStudyMaterial(created.id);
        throw error;
      }

      // Persist original file privately (IndexedDB in Guest Mode, private Supabase bucket in Cloud Mode)
      try {
        if (isGuest) {
          await saveLocalFileBlob(created.id, file);
        } else {
          const storagePath = await uploadMaterialToPrivateStorage(
            created.id,
            file,
          );
          if (!storagePath) throw new Error("Private storage is unavailable.");
          try {
            await updateStudyMaterial(created.id, { storagePath });
          } catch (error) {
            await deletePrivateMaterialObject(storagePath);
            throw error;
          }
        }
      } catch {
        showToast({
          title: "Original file unavailable",
          description: "The extracted sections are saved, but the original could not be stored.",
          type: "error",
        });
      }

      updateQueue({ progress: 100, stage: "Ready", status: "done" });
      setPromptOrgForId(created.id);
      setActiveMaterialId(created.id);
      showToast({
        title: `Processed "${created.title}"`,
        description: `${localOrg.sections.length} section(s) extracted locally. Choose how to organize it.`,
        type: "success",
      });
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        updateQueue({ status: "cancelled", stage: "Cancelled" });
        return;
      }
      const message =
        err instanceof Error ? err.message : "Could not process document.";
      updateQueue({
        status: "error",
        progress: 100,
        stage: "Processing error",
        error: message,
      });
      showToast({
        title: `Could not process "${file.name}"`,
        description: message,
        type: "error",
      });
    }
  }

  function handleFilesSelected(files: FileList | null) {
    if (!files || files.length === 0) return;
    for (const file of Array.from(files)) {
      void processSingleFile(file);
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  async function handleQuickSubject(e: React.FormEvent) {
    e.preventDefault();
    if (!newSubjName.trim()) return;
    const created = await createSubject({
      name: newSubjName.trim(),
      code: "",
      color: "#6366f1",
    });
    setUploadSubjectId(created.id);
    setNewSubjName("");
    setNewSubjOpen(false);
    showToast({ title: `Subject "${created.name}" created`, type: "success" });
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    await deleteLocalFileBlob(deleteTarget.id);
    if (!isGuest && deleteTarget.storagePath) {
      await deletePrivateMaterialObject(deleteTarget.storagePath);
    }
    await deleteStudyMaterial(deleteTarget.id, {
      deleteDerivedResources: deleteDerived,
    });
    if (activeMaterialId === deleteTarget.id) {
      setActiveMaterialId(null);
    }
    showToast({
      title: `Removed "${deleteTarget.title}"`,
      type: "info",
    });
    setDeleteTarget(null);
    setDeleteDerived(false);
  }

  if (activeMaterial) {
    const matSections = allSections.filter(
      (s) => s.materialId === activeMaterial.id,
    );
    return (
      <MaterialDetailView
        material={activeMaterial}
        sections={matSections}
        geminiStatus={geminiStatus}
        initialOrganizePrompt={promptOrgForId === activeMaterial.id}
        onBack={() => {
          setActiveMaterialId(null);
          setPromptOrgForId(null);
        }}
        onNavigateTab={onNavigateTab}
      />
    );
  }

  const filteredMaterials = [...materials]
    .filter((m) => {
      if (subjectFilter !== "all" && m.subjectId !== subjectFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          m.title.toLowerCase().includes(q) ||
          m.fileName.toLowerCase().includes(q) ||
          m.folder.toLowerCase().includes(q) ||
          m.keyTopics.some((t) => t.toLowerCase().includes(q))
        );
      }
      return true;
    })
    .sort((a, b) => {
      if (sortBy === "title") return a.title.localeCompare(b.title);
      if (sortBy === "oldest") return a.createdAt.localeCompare(b.createdAt);
      return b.createdAt.localeCompare(a.createdAt);
    });

  return (
    <div className="space-y-6">
      {/* AI Mode & Privacy Status Banner */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-muted/30 px-4 py-3 text-xs">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-primary shrink-0" />
          <span>
            {geminiStatus.configured ? (
              <>
                <strong>Gemini AI Ready ({geminiStatus.model})</strong> + Local Structural Organizer active.
              </>
            ) : (
              <>
                <strong>Local Structural Organizer Active</strong> (works with zero API key). Add{" "}
                <code className="rounded bg-muted px-1 py-0.5">GEMINI_API_KEY</code> on the server anytime to unlock Gemini AI enhancement.
              </>
            )}
          </span>
        </div>
        <Badge variant={geminiStatus.configured ? "success" : "secondary"}>
          {geminiStatus.configured ? "Gemini + Local" : "Local Only"}
        </Badge>
      </div>

      {/* Upload Dropzone Card */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Upload className="h-4 w-4 text-primary" />
            Upload Study Materials
          </CardTitle>
          <CardDescription>
            Supported formats: PDF (.pdf), Word (.docx), PowerPoint (.pptx), Text (.txt), and Markdown (.md) up to 25 MB.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1">
              <label className="text-xs font-medium">Associate Subject</label>
              <div className="flex gap-1.5">
                <Select
                  aria-label="Upload target subject"
                  value={uploadSubjectId}
                  onChange={(e) => setUploadSubjectId(e.target.value)}
                >
                  <option value="">General / Unassigned</option>
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </Select>
                <Button
                  type="button"
                  size="icon"
                  variant="outline"
                  title="Create new subject"
                  onClick={() => setNewSubjOpen((v) => !v)}
                >
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium">Folder / Unit</label>
              <Input
                value={uploadFolder}
                onChange={(e) => setUploadFolder(e.target.value)}
                placeholder="e.g., Midterm, Chapter 1"
              />
            </div>
          </div>

          {newSubjOpen && (
            <form onSubmit={handleQuickSubject} className="flex gap-2 max-w-sm">
              <Input
                value={newSubjName}
                onChange={(e) => setNewSubjName(e.target.value)}
                placeholder="New subject name (e.g., Biology)"
                required
              />
              <Button type="submit" size="sm">Create</Button>
            </form>
          )}

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragActive(false);
              handleFilesSelected(e.dataTransfer.files);
            }}
            className={`rounded-2xl border-2 border-dashed p-6 text-center transition-colors ${
              dragActive
                ? "border-primary bg-primary/10"
                : "border-border bg-muted/20 hover:bg-muted/30"
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".pdf,.docx,.pptx,.txt,.md"
              className="hidden"
              onChange={(e) => handleFilesSelected(e.target.files)}
            />
            <Upload className="mx-auto h-7 w-7 text-primary mb-2" />
            <p className="text-sm font-medium">
              Drag and drop study files here, or browse from your computer
            </p>
            <p className="text-xs text-muted-foreground mt-1 mb-3">
              Files are parsed cleanly while preserving page & slide references. Original files stay private.
            </p>
            <Button
              type="button"
              onClick={() => fileInputRef.current?.click()}
            >
              Browse Files
            </Button>
          </div>

          {/* Upload & Processing Queue */}
          {queue.length > 0 && (
            <div className="space-y-2">
              {queue.map((item) => (
                <div
                  key={item.localId}
                  className="rounded-xl border border-border bg-card p-3 text-xs space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium truncate">
                      {item.fileName} ({formatFileSize(item.fileSizeBytes)})
                    </span>
                    <div className="flex items-center gap-2">
                      <Badge
                        variant={
                          item.status === "done"
                            ? "success"
                            : item.status === "error"
                              ? "destructive"
                              : "secondary"
                        }
                      >
                        {item.stage}
                      </Badge>
                      {item.status === "processing" ? (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => item.abortController.abort()}
                        >
                          Cancel
                        </Button>
                      ) : (
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-6 w-6"
                          aria-label="Dismiss upload item"
                          onClick={() =>
                            setQueue((prev) =>
                              prev.filter((q) => q.localId !== item.localId),
                            )
                          }
                        >
                          <X className="h-3 w-3" />
                        </Button>
                      )}
                    </div>
                  </div>
                  {item.status === "processing" && (
                    <Progress value={item.progress} max={100} />
                  )}
                  {item.error && (
                    <p className="flex items-center gap-1.5 text-red-500">
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                      {item.error}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Library Controls */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-wrap gap-2">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              aria-label="Search study materials"
              placeholder="Search uploaded files or topics..."
              className="pl-9"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <Select
            aria-label="Filter materials by subject"
            className="w-40"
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
            aria-label="Sort study materials"
            className="w-36"
            value={sortBy}
            onChange={(e) =>
              setSortBy(e.target.value as "newest" | "oldest" | "title")
            }
          >
            <option value="newest">Newest First</option>
            <option value="oldest">Oldest First</option>
            <option value="title">Title (A–Z)</option>
          </Select>
        </div>
      </div>

      {/* Study Materials Grid */}
      {filteredMaterials.length === 0 ? (
        <EmptyState
          icon={<FolderOpen className="h-6 w-6" />}
          title="No study materials uploaded yet"
          description="Upload a PDF, Word (.docx), PowerPoint (.pptx), TXT, or Markdown file above to extract structure and create notes, flashcards, quizzes, or study plans."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredMaterials.map((mat) => {
            const subj = subjects.find((s) => s.id === mat.subjectId);
            const secCount = allSections.filter(
              (s) => s.materialId === mat.id,
            ).length;
            const studiedCount = allSections.filter(
              (s) => s.materialId === mat.id && s.studied,
            ).length;

            return (
              <Card key={mat.id} className="flex flex-col justify-between">
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <CardTitle className="text-base truncate">
                        {mat.title}
                      </CardTitle>
                      <CardDescription className="truncate">
                        {subj?.name ?? "General"} · {mat.folder} ·{" "}
                        {mat.createdAt.slice(0, 10)}
                      </CardDescription>
                    </div>
                    <Badge variant="outline" className="uppercase shrink-0">
                      {mat.fileExtension}
                    </Badge>
                  </div>
                </CardHeader>

                <CardContent className="space-y-3 text-xs">
                  <div className="flex flex-wrap gap-1.5">
                    <Badge
                      variant={
                        mat.status === "organized"
                          ? "success"
                          : mat.status === "error"
                            ? "destructive"
                            : "secondary"
                      }
                    >
                      {mat.status === "organized" ? "Organized" : "Ready"}
                    </Badge>
                    <Badge variant="outline">
                      {mat.processingOrigin === "gemini" ? "Gemini AI" : "Local"}
                    </Badge>
                    <Badge variant="outline">
                      {formatFileSize(mat.fileSizeBytes)}
                    </Badge>
                    {mat.pageOrSlideCount !== null && (
                      <Badge variant="outline">
                        {mat.pageOrSlideCount}{" "}
                        {mat.fileExtension === "pptx" ? "slides" : "pages"}
                      </Badge>
                    )}
                  </div>

                  {mat.summary && (
                    <p className="line-clamp-2 text-muted-foreground">
                      {mat.summary}
                    </p>
                  )}

                  {secCount > 0 && (
                    <p className="text-[11px] text-muted-foreground">
                      Topics studied: {studiedCount} / {secCount}
                    </p>
                  )}

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-border">
                    <Button
                      size="sm"
                      className="flex-1"
                      onClick={() => setActiveMaterialId(mat.id)}
                    >
                      <BookOpen className="h-3.5 w-3.5" />
                      Open & Generate
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setRenameTarget(mat);
                        setRenameTitle(mat.title);
                      }}
                    >
                      <FileText className="h-3.5 w-3.5" />
                      Rename
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label={`Delete ${mat.title}`}
                      onClick={() => setDeleteTarget(mat)}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-red-500" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Rename Material Dialog */}
      <Dialog
        open={Boolean(renameTarget)}
        onOpenChange={(open) => !open && setRenameTarget(null)}
        title="Rename Study Material"
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!renameTarget || !renameTitle.trim()) return;
            await updateStudyMaterial(renameTarget.id, {
              title: renameTitle.trim(),
            });
            setRenameTarget(null);
            showToast({ title: "Material renamed", type: "success" });
          }}
          className="space-y-3"
        >
          <Input
            value={renameTitle}
            onChange={(e) => setRenameTitle(e.target.value)}
            required
          />
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setRenameTarget(null)}
            >
              Cancel
            </Button>
            <Button type="submit">Save Name</Button>
          </div>
        </form>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) {
            setDeleteTarget(null);
            setDeleteDerived(false);
          }
        }}
        title={`Delete "${deleteTarget?.title}"?`}
        description="This permanently removes the uploaded file and its extracted sections. Choose below whether to keep or remove generated study resources."
        confirmLabel="Delete Material"
        destructive
        onConfirm={handleConfirmDelete}
      >
        <label className="mt-2 flex items-center gap-2 text-xs cursor-pointer">
          <input
            type="checkbox"
            checked={deleteDerived}
            onChange={(e) => setDeleteDerived(e.target.checked)}
          />
          Also permanently delete notes, flashcards, quizzes, and tasks generated from this file
        </label>
      </ConfirmDialog>
    </div>
  );
}
