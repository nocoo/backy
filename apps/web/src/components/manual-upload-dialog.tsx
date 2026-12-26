import { useState, useCallback, type ReactNode } from "react";
import { Upload, FileJson, FileArchive, Loader2, X } from "@nocoo/basalt/icons";
import { toast } from "@nocoo/basalt/components/toast";
import { apiFetch, apiJson, ApiError } from "@/lib/api";
import { Button } from "@nocoo/basalt/components/button";
import { FileDropzone } from "@nocoo/basalt/components/file-dropzone";
import { Input } from "@nocoo/basalt/components/input";
import { Label } from "@nocoo/basalt/components/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@nocoo/basalt/components/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@nocoo/basalt/components/select";

interface Project {
  id: string;
  name: string;
}

interface ManualUploadDialogProps {
  projectId?: string | undefined;
  trigger?: ReactNode;
  onSuccess?: () => void;
}

const MAX_UPLOAD_BYTES = 50 * 1024 * 1024;

function generateDefaultTag(): string {
  const now = new Date();
  const ts = now
    .toISOString()
    .replace("T", " ")
    .replace(/\.\d+Z$/, "");
  return `Manual ${ts}`;
}

function formatFileSize(bytes: number): string {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / k ** i).toFixed(1))} ${sizes[i]}`;
}

export function ManualUploadDialog({
  projectId: fixedProjectId,
  trigger,
  onSuccess,
}: ManualUploadDialogProps) {
  const [open, setOpen] = useState(false);
  const [projects, setProjects] = useState<Project[]>([]);
  const [projectsLoading, setProjectsLoading] = useState(false);

  const [selectedProjectId, setSelectedProjectId] = useState(fixedProjectId ?? "");
  const [tag, setTag] = useState(generateDefaultTag);
  const [environment, setEnvironment] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  const fetchProjects = useCallback(async () => {
    if (fixedProjectId) return;
    try {
      setProjectsLoading(true);
      const data = await apiJson<Project[]>("/api/projects");
      setProjects(data);
    } catch {
      toast.danger("Failed to load projects");
    } finally {
      setProjectsLoading(false);
    }
  }, [fixedProjectId]);

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);
    if (nextOpen) {
      setSelectedProjectId(fixedProjectId ?? "");
      setTag(generateDefaultTag());
      setEnvironment("");
      setFile(null);
      void fetchProjects();
    }
  }

  function getFileIcon() {
    if (!file) return null;
    const name = file.name.toLowerCase();
    if (name.endsWith(".json")) return <FileJson className="h-5 w-5 text-basalt-warning" />;
    if (
      name.endsWith(".zip") ||
      name.endsWith(".gz") ||
      name.endsWith(".tgz") ||
      name.endsWith(".tar.gz")
    ) {
      return <FileArchive className="h-5 w-5 text-basalt-info" />;
    }
    return <Upload className="h-5 w-5 text-basalt-muted-foreground" />;
  }

  async function handleUpload() {
    const targetProjectId = fixedProjectId ?? selectedProjectId;
    if (!targetProjectId) {
      toast.danger("Please select a project");
      return;
    }
    if (!file) {
      toast.danger("Please select a file");
      return;
    }

    try {
      setUploading(true);
      const formData = new FormData();
      formData.append("file", file);
      formData.append("projectId", targetProjectId);
      if (tag.trim()) formData.append("tag", tag.trim());
      if (environment) formData.append("environment", environment);

      await apiFetch("/api/backups/upload", {
        method: "POST",
        body: formData,
      });

      toast.success("Backup uploaded successfully");
      setOpen(false);
      onSuccess?.();
    } catch (err) {
      let message = "Upload failed";
      if (err instanceof ApiError) {
        const body = err.body as { error?: string } | null;
        message = body?.error ?? `Upload failed (HTTP ${err.status})`;
      } else if (err instanceof Error) {
        message = err.message;
      }
      toast.danger(message);
    } finally {
      setUploading(false);
    }
  }

  const isJsonFile =
    file?.name.toLowerCase().endsWith(".json") || file?.type === "application/json";

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        {trigger ?? (
          <Button size="sm" variant="outline" icon={<Upload aria-hidden="true" />}>
            Upload Backup
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Upload Backup</DialogTitle>
          <DialogDescription>
            Upload a backup file to a project. JSON, ZIP, GZ, and TGZ files support preview; other
            formats are stored as-is.
            {isJsonFile && " JSON files will be automatically compressed into ZIP."}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-basalt-layout">
          {!fixedProjectId && (
            <div className="flex flex-col gap-basalt-space-lg">
              <Label>Project</Label>
              {projectsLoading ? (
                <div className="flex items-center gap-basalt-space-lg text-basalt-base text-basalt-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Loading projects...
                </div>
              ) : (
                <Select value={selectedProjectId} onValueChange={setSelectedProjectId}>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select a project" />
                  </SelectTrigger>
                  <SelectContent>
                    {projects.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>
          )}

          <div className="flex flex-col gap-basalt-space-lg">
            <Label htmlFor="upload-tag">Tag</Label>
            <Input
              id="upload-tag"
              value={tag}
              onChange={(e) => setTag(e.target.value)}
              placeholder="e.g. Manual 2026-02-24"
              maxLength={200}
              disabled={uploading}
            />
          </div>

          <div className="flex flex-col gap-basalt-space-lg">
            <Label>
              Environment{" "}
              <span className="font-normal text-basalt-muted-foreground">(optional)</span>
            </Label>
            <Select value={environment} onValueChange={setEnvironment}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="None" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">None</SelectItem>
                <SelectItem value="dev">dev</SelectItem>
                <SelectItem value="staging">staging</SelectItem>
                <SelectItem value="prod">prod</SelectItem>
                <SelectItem value="test">test</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col gap-basalt-space-lg">
            <Label>File</Label>
            {file ? (
              <div className="flex w-full items-center gap-basalt-layout-sm rounded-basalt-md border border-basalt-border bg-basalt-card p-basalt-card-sm">
                {getFileIcon()}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-basalt-base font-medium text-basalt-foreground">
                    {file.name}
                  </p>
                  <p className="text-basalt-sm text-basalt-muted-foreground">
                    {formatFileSize(file.size)}
                    {isJsonFile && " — will be compressed to ZIP"}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Remove selected file"
                  onClick={() => setFile(null)}
                  disabled={uploading}
                >
                  <X aria-hidden="true" />
                </Button>
              </div>
            ) : (
              <FileDropzone
                label="Drop a file here or click to browse"
                description="Any file format, up to 50MB"
                multiple={false}
                maxFiles={1}
                maxSize={MAX_UPLOAD_BYTES}
                disabled={uploading}
                onFilesAccepted={(files) => {
                  const first = files[0];
                  if (first) setFile(first);
                }}
                onFilesRejected={(rejections) => {
                  if (rejections.some((r) => r.code === "file-too-large")) {
                    toast.danger("File is too large (max 50MB)");
                  }
                }}
              />
            )}
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)} disabled={uploading}>
            Cancel
          </Button>
          <Button
            onClick={() => void handleUpload()}
            loading={uploading}
            disabled={!file || (!fixedProjectId && !selectedProjectId)}
          >
            Upload
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
