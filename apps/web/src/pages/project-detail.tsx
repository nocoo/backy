import { useEffect, useState, useCallback } from "react";
import { useParams, useNavigate } from "react-router";
import { Trash2, Timer, Play } from "@nocoo/basalt/icons";
import { toast } from "@nocoo/basalt/components/toast";
import { apiFetch, ApiError } from "@/lib/api";
import { formatBytes, formatDate } from "@/lib/format";
import { Banner } from "@nocoo/basalt/components/banner";
import { Button } from "@nocoo/basalt/components/button";
import { Input } from "@nocoo/basalt/components/input";
import { Label } from "@nocoo/basalt/components/label";
import { LayerCard } from "@nocoo/basalt/components/layer-card";
import { PageHeader } from "@nocoo/basalt/components/page-header";
import { SegmentControl } from "@nocoo/basalt/components/segment-control";
import { SensitiveInput } from "@nocoo/basalt/components/sensitive-input";
import { Skeleton } from "@nocoo/basalt/components/skeleton";
import { Switch } from "@nocoo/basalt/components/switch";
import { Textarea } from "@nocoo/basalt/components/textarea";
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
import { ProjectWebhookPanel } from "@/components/project/project-webhook-panel";
import { ProjectRecentBackupsCard } from "@/components/project/project-recent-backups-card";
import { getCategoryIcon } from "@/lib/category-icons";

interface Project {
  id: string;
  name: string;
  description: string | null;
  allowed_ips: string | null;
  category_id: string | null;
  auto_backup_enabled: number;
  auto_backup_interval: number;
  auto_backup_webhook: string | null;
  auto_backup_headers_configured: boolean;
  created_at: string;
  updated_at: string;
}

interface Category {
  id: string;
  name: string;
  color: string;
  icon: string;
}

interface BackupItem {
  id: string;
  project_id: string;
  project_name: string;
  environment: string | null;
  tag: string | null;
  file_size: number;
  is_single_json: number;
  file_type: string;
  created_at: string;
}

interface BackupListResponse {
  items: BackupItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

const AUTO_BACKUP_INTERVAL_OPTIONS = [
  { value: "1", label: "Every hour" },
  { value: "12", label: "Every 12 hours" },
  { value: "24", label: "Every 24 hours" },
] as const;

function errorMessage(err: unknown, fallback: string): string {
  if (err instanceof ApiError) {
    const body = err.body as { error?: string } | null;
    return body?.error ?? `${fallback} (HTTP ${err.status})`;
  }
  if (err instanceof Error) return err.message;
  return fallback;
}

export function ProjectDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params.id ?? "";
  const navigate = useNavigate();

  const [project, setProject] = useState<Project | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [webhookToken, setWebhookToken] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [allowedIps, setAllowedIps] = useState("");
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [ipError, setIpError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);

  const [autoBackupEnabled, setAutoBackupEnabled] = useState(0);
  const [autoBackupInterval, setAutoBackupInterval] = useState(24);
  const [autoBackupWebhook, setAutoBackupWebhook] = useState("");
  const [autoBackupHeaderKey, setAutoBackupHeaderKey] = useState("");
  const [autoBackupHeaderValue, setAutoBackupHeaderValue] = useState("");
  const [userHasModifiedHeaders, setUserHasModifiedHeaders] = useState(false);
  const [testingTrigger, setTestingTrigger] = useState(false);

  const [categories, setCategories] = useState<Category[]>([]);

  const [tokenVisible, setTokenVisible] = useState(false);
  const [copied, setCopied] = useState<"token" | "webhook" | "prompt" | null>(null);
  const [regenerating, setRegenerating] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const [promptText, setPromptText] = useState<string | null>(null);
  const [promptLoading, setPromptLoading] = useState(false);

  const [backups, setBackups] = useState<BackupListResponse | null>(null);
  const [backupsLoading, setBackupsLoading] = useState(true);
  const [downloading, setDownloading] = useState<string | null>(null);
  const [deletingBackup, setDeletingBackup] = useState<string | null>(null);

  const fetchProject = useCallback(async () => {
    if (!id) return;
    try {
      setLoading(true);
      setError(null);
      const res = await apiFetch(`/api/projects/${id}`);
      const data = (await res.json()) as Project;
      setProject(data);
      setName(data.name);
      setDescription(data.description ?? "");
      setAllowedIps(data.allowed_ips ?? "");
      setCategoryId(data.category_id);
      setAutoBackupEnabled(data.auto_backup_enabled);
      setAutoBackupInterval(data.auto_backup_interval);
      setAutoBackupWebhook(data.auto_backup_webhook ?? "");
      setUserHasModifiedHeaders(false);
      const storedToken = sessionStorage.getItem(`project_token_${id}`);
      if (storedToken) {
        setWebhookToken(storedToken);
        sessionStorage.removeItem(`project_token_${id}`);
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        setError("Project not found");
      } else {
        setError(errorMessage(err, "Failed to fetch project"));
      }
    } finally {
      setLoading(false);
    }
  }, [id]);

  const fetchCategories = useCallback(async () => {
    try {
      const res = await apiFetch("/api/categories");
      const data = (await res.json()) as Category[];
      setCategories(data);
    } catch {
      // Non-critical
    }
  }, []);

  const fetchBackups = useCallback(async () => {
    if (!id) return;
    try {
      setBackupsLoading(true);
      const res = await apiFetch(`/api/backups?projectId=${id}&pageSize=10`);
      const data = (await res.json()) as BackupListResponse;
      setBackups(data);
    } catch {
      // Non-critical
    } finally {
      setBackupsLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void fetchProject();
    void fetchCategories();
    void fetchBackups();
  }, [fetchProject, fetchCategories, fetchBackups]);

  useEffect(() => {
    if (!project) return;
    const nameChanged = name.trim() !== project.name;
    const descChanged = (description.trim() || null) !== (project.description ?? null);
    const ipsChanged = (allowedIps.trim() || null) !== (project.allowed_ips ?? null);
    const catChanged = categoryId !== project.category_id;
    const abEnabledChanged = autoBackupEnabled !== project.auto_backup_enabled;
    const abIntervalChanged = autoBackupInterval !== project.auto_backup_interval;
    const abWebhookChanged =
      (autoBackupWebhook.trim() || null) !== (project.auto_backup_webhook ?? null);
    setDirty(
      nameChanged ||
        descChanged ||
        ipsChanged ||
        catChanged ||
        abEnabledChanged ||
        abIntervalChanged ||
        abWebhookChanged ||
        userHasModifiedHeaders,
    );
  }, [
    name,
    description,
    allowedIps,
    categoryId,
    autoBackupEnabled,
    autoBackupInterval,
    autoBackupWebhook,
    userHasModifiedHeaders,
    project,
  ]);

  async function handleSave() {
    if (!project || !dirty) return;
    setIpError(null);
    try {
      setSaving(true);

      const payload: Record<string, unknown> = {};
      const nameChanged = name.trim() !== project.name;
      const descChanged = (description.trim() || null) !== (project.description ?? null);
      const ipsChanged = (allowedIps.trim() || null) !== (project.allowed_ips ?? null);
      const catChanged = categoryId !== project.category_id;
      const abEnabledChanged = autoBackupEnabled !== project.auto_backup_enabled;
      const abIntervalChanged = autoBackupInterval !== project.auto_backup_interval;
      const abWebhookChanged =
        (autoBackupWebhook.trim() || null) !== (project.auto_backup_webhook ?? null);

      if (nameChanged) payload.name = name.trim();
      if (descChanged) payload.description = description.trim() || null;
      if (ipsChanged) payload.allowed_ips = allowedIps.trim() || null;
      if (catChanged) payload.category_id = categoryId;
      if (abEnabledChanged) payload.auto_backup_enabled = autoBackupEnabled;
      if (abIntervalChanged) payload.auto_backup_interval = autoBackupInterval;
      if (abWebhookChanged) payload.auto_backup_webhook = autoBackupWebhook.trim() || null;

      if (userHasModifiedHeaders) {
        payload.auto_backup_header_key = autoBackupHeaderKey.trim() || null;
        payload.auto_backup_header_value = autoBackupHeaderValue.trim() || null;
      }

      const res = await apiFetch(`/api/projects/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const updated = (await res.json()) as Project;
      setProject(updated);
      setName(updated.name);
      setDescription(updated.description ?? "");
      setAllowedIps(updated.allowed_ips ?? "");
      setCategoryId(updated.category_id);
      setAutoBackupEnabled(updated.auto_backup_enabled);
      setAutoBackupInterval(updated.auto_backup_interval);
      setAutoBackupWebhook(updated.auto_backup_webhook ?? "");
      setUserHasModifiedHeaders(false);
      setAutoBackupHeaderKey("");
      setAutoBackupHeaderValue("");
      toast.success("Project settings saved");
    } catch (err) {
      if (err instanceof ApiError) {
        const body = err.body as { error?: string; invalid?: string[] } | null;
        if (body?.invalid) {
          setIpError(`Invalid CIDR: ${body.invalid.join(", ")}`);
          return;
        }
      }
      toast.danger(errorMessage(err, "Failed to save project"));
    } finally {
      setSaving(false);
    }
  }

  async function handleRegenerateToken() {
    if (!project) return;
    try {
      setRegenerating(true);
      const res = await apiFetch(`/api/projects/${id}/token`, {
        method: "POST",
      });
      const data = (await res.json()) as { webhook_token: string };
      setWebhookToken(data.webhook_token);
      setTokenVisible(true);
      toast.success("Token regenerated successfully");
    } catch (err) {
      toast.danger(errorMessage(err, "Failed to regenerate token"));
    } finally {
      setRegenerating(false);
    }
  }

  async function handleDelete() {
    try {
      setDeleting(true);
      await apiFetch(`/api/projects/${id}`, { method: "DELETE" });
      navigate("/projects");
    } catch (err) {
      toast.danger(errorMessage(err, "Failed to delete project"));
      setDeleting(false);
    }
  }

  async function handleCopy(text: string, type: "token" | "webhook" | "prompt") {
    await navigator.clipboard.writeText(text);
    setCopied(type);
    setTimeout(() => setCopied(null), 2000);
  }

  async function handleBackupDownload(backupId: string) {
    try {
      setDownloading(backupId);
      const res = await apiFetch(`/api/backups/${backupId}/download`);
      const data = (await res.json()) as { url: string };
      window.open(data.url, "_blank");
    } catch (err) {
      toast.danger(errorMessage(err, "Download failed"));
    } finally {
      setDownloading(null);
    }
  }

  async function handleBackupDelete(backupId: string) {
    try {
      setDeletingBackup(backupId);
      await apiFetch(`/api/backups/${backupId}`, { method: "DELETE" });
      toast.success("Backup deleted");
      await fetchBackups();
    } catch (err) {
      toast.danger(errorMessage(err, "Delete failed"));
      throw err;
    } finally {
      setDeletingBackup(null);
    }
  }

  async function handleShowPrompt() {
    if (promptText) return;
    try {
      setPromptLoading(true);
      const res = await apiFetch(`/api/projects/${id}/prompt`);
      const data = (await res.json()) as { prompt: string };
      setPromptText(data.prompt);
    } catch (err) {
      toast.danger(errorMessage(err, "Failed to load prompt"));
    } finally {
      setPromptLoading(false);
    }
  }

  async function handleTestTrigger() {
    try {
      setTestingTrigger(true);
      const res = await apiFetch(`/api/cron/trigger/${id}`, {
        method: "POST",
      });
      const data = (await res.json()) as {
        status: string;
        responseCode?: number;
        error?: string;
        durationMs?: number;
      };

      if (data.status === "success") {
        toast.success(`Trigger successful (${data.responseCode}, ${data.durationMs}ms)`);
      } else {
        toast.danger(`Trigger failed: ${data.error ?? `HTTP ${data.responseCode}`}`);
      }
    } catch (err) {
      toast.danger(errorMessage(err, "Failed to trigger backup"));
    } finally {
      setTestingTrigger(false);
    }
  }

  if (loading) {
    return <ProjectDetailSkeleton />;
  }

  if (error && !project) {
    return (
      <Banner
        tone="danger"
        title={error}
        action={
          <Banner.Action onClick={() => navigate("/projects")}>Back to Projects</Banner.Action>
        }
      />
    );
  }

  if (!project) return null;

  const webhookUrl = `${window.location.origin}/api/webhook/${project.id}`;

  return (
    <div className="flex flex-col gap-basalt-layout-lg">
      <PageHeader
        title="Project Settings"
        description="Configure your project and manage its webhook integration."
        actions={
          <div className="flex flex-wrap items-center gap-basalt-layout text-basalt-xs text-basalt-muted-foreground">
            <span>
              Created{" "}
              {new Date(project.created_at).toLocaleDateString("en-US", {
                year: "numeric",
                month: "short",
                day: "numeric",
              })}
            </span>
            <span>
              Updated{" "}
              {new Date(project.updated_at).toLocaleDateString("en-US", {
                year: "numeric",
                month: "short",
                day: "numeric",
              })}
            </span>
            <span className="font-mono">{project.id}</span>
          </div>
        }
      />

      {dirty && (
        <Banner
          tone="info"
          description="You have unsaved changes."
          action={
            <div className="flex flex-wrap items-center gap-basalt-space-lg">
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setName(project.name);
                  setDescription(project.description ?? "");
                  setAllowedIps(project.allowed_ips ?? "");
                  setCategoryId(project.category_id);
                  setAutoBackupEnabled(project.auto_backup_enabled);
                  setAutoBackupInterval(project.auto_backup_interval);
                  setAutoBackupWebhook(project.auto_backup_webhook ?? "");
                  setAutoBackupHeaderKey("");
                  setAutoBackupHeaderValue("");
                  setUserHasModifiedHeaders(false);
                  setIpError(null);
                }}
                disabled={saving}
              >
                Reset
              </Button>
              <Button
                size="sm"
                loading={saving}
                onClick={() => void handleSave()}
                disabled={!name.trim()}
              >
                Save Changes
              </Button>
            </div>
          }
        />
      )}

      <div className="grid grid-cols-1 gap-basalt-layout-lg lg:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-basalt-layout-lg">
          <LayerCard>
            <LayerCard.Header>
              <div>
                <LayerCard.Title asChild>
                  <h2>General</h2>
                </LayerCard.Title>
                <LayerCard.Description>
                  Basic project information and access control.
                </LayerCard.Description>
              </div>
            </LayerCard.Header>
            <LayerCard.Body className="flex flex-col gap-basalt-layout">
              <div className="flex flex-col gap-basalt-space-lg">
                <Label htmlFor="name">Name</Label>
                <Input
                  id="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={100}
                  disabled={saving}
                />
              </div>

              <div className="flex flex-col gap-basalt-space-lg">
                <Label htmlFor="description">
                  Description{" "}
                  <span className="font-normal text-basalt-muted-foreground">(optional)</span>
                </Label>
                <Textarea
                  id="description"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  maxLength={500}
                  rows={3}
                  disabled={saving}
                />
              </div>

              <div className="flex flex-col gap-basalt-space-lg">
                <Label>
                  Category{" "}
                  <span className="font-normal text-basalt-muted-foreground">(optional)</span>
                </Label>
                <Select
                  value={categoryId ?? "__none__"}
                  onValueChange={(v) => setCategoryId(v === "__none__" ? null : v)}
                  disabled={saving}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="No category" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">No category</SelectItem>
                    {categories.map((cat) => {
                      const Icon = getCategoryIcon(cat.icon);
                      return (
                        <SelectItem key={cat.id} value={cat.id}>
                          <span className="flex items-center gap-basalt-space-lg">
                            <Icon
                              className="h-4 w-4"
                              style={{ color: cat.color }}
                              aria-hidden="true"
                            />
                            {cat.name}
                          </span>
                        </SelectItem>
                      );
                    })}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex flex-col gap-basalt-space-lg">
                <Label htmlFor="allowed-ips">
                  Allowed IP Ranges{" "}
                  <span className="font-normal text-basalt-muted-foreground">(optional)</span>
                </Label>
                <Textarea
                  id="allowed-ips"
                  value={allowedIps}
                  onChange={(e) => {
                    setAllowedIps(e.target.value);
                    setIpError(null);
                  }}
                  placeholder="e.g. 1.2.3.4/8, 10.0.0.0/16, 192.168.1.100"
                  rows={2}
                  disabled={saving}
                />
                <p className="text-basalt-sm text-basalt-muted-foreground">
                  Comma-separated list of IP or CIDR ranges allowed to send backups via webhook.
                  Leave empty to allow all.
                </p>
                {ipError && <p className="text-basalt-sm text-basalt-danger">{ipError}</p>}
              </div>
            </LayerCard.Body>
          </LayerCard>

          <LayerCard>
            <LayerCard.Header>
              <div>
                <LayerCard.Title asChild>
                  <h2 className="flex items-center gap-basalt-space-lg">
                    <Timer className="h-4 w-4" aria-hidden="true" />
                    Auto Backup
                  </h2>
                </LayerCard.Title>
                <LayerCard.Description>
                  Automatically trigger backups on a schedule by calling an external webhook.
                </LayerCard.Description>
              </div>
            </LayerCard.Header>
            <LayerCard.Body className="flex flex-col gap-basalt-layout">
              <div className="flex items-center gap-basalt-layout-sm">
                <Label htmlFor="auto-backup-toggle" className="flex-1">
                  Enable Auto Backup
                </Label>
                <Switch
                  id="auto-backup-toggle"
                  checked={autoBackupEnabled === 1}
                  onCheckedChange={(checked) => setAutoBackupEnabled(checked ? 1 : 0)}
                  disabled={saving}
                />
              </div>

              {autoBackupEnabled === 1 && (
                <>
                  <div className="flex flex-col gap-basalt-space-lg">
                    <Label>Interval</Label>
                    <div className="min-[380px]:hidden">
                      <SegmentControl
                        appearance="surface"
                        aria-label="Auto backup interval"
                        value={String(autoBackupInterval)}
                        onValueChange={(v) => setAutoBackupInterval(Number(v))}
                        disabled={saving}
                        options={AUTO_BACKUP_INTERVAL_OPTIONS}
                      />
                    </div>
                    <div className="hidden min-[380px]:block">
                      <SegmentControl
                        appearance="surface"
                        fullWidth
                        aria-label="Auto backup interval"
                        value={String(autoBackupInterval)}
                        onValueChange={(v) => setAutoBackupInterval(Number(v))}
                        disabled={saving}
                        options={AUTO_BACKUP_INTERVAL_OPTIONS}
                      />
                    </div>
                  </div>

                  <div className="flex flex-col gap-basalt-space-lg">
                    <Label htmlFor="ab-webhook">Webhook URL</Label>
                    <Input
                      id="ab-webhook"
                      type="url"
                      value={autoBackupWebhook}
                      onChange={(e) => setAutoBackupWebhook(e.target.value)}
                      placeholder="https://your-saas.com/api/backup/trigger"
                      disabled={saving}
                    />
                    <p className="text-basalt-sm text-basalt-muted-foreground">
                      The external endpoint to call when triggering a backup.
                    </p>
                  </div>

                  <div className="flex flex-col gap-basalt-space-lg">
                    <Label htmlFor="ab-header-key">
                      Auth Header Name{" "}
                      <span className="font-normal text-basalt-muted-foreground">(optional)</span>
                    </Label>
                    <Input
                      id="ab-header-key"
                      value={autoBackupHeaderKey}
                      onChange={(e) => {
                        setAutoBackupHeaderKey(e.target.value);
                        if (!userHasModifiedHeaders) setUserHasModifiedHeaders(true);
                      }}
                      placeholder="e.g. X-Api-Key, Authorization"
                      disabled={saving}
                    />
                  </div>

                  <div className="flex flex-col gap-basalt-space-lg">
                    <Label htmlFor="ab-header-value">
                      Auth Header Value{" "}
                      <span className="font-normal text-basalt-muted-foreground">(optional)</span>
                    </Label>
                    <SensitiveInput
                      id="ab-header-value"
                      revealLabel="Show auth header value"
                      hideLabel="Hide auth header value"
                      value={autoBackupHeaderValue}
                      onChange={(e) => {
                        setAutoBackupHeaderValue(e.target.value);
                        if (!userHasModifiedHeaders) setUserHasModifiedHeaders(true);
                      }}
                      placeholder="Your API key or token"
                      disabled={saving}
                    />
                  </div>
                </>
              )}
            </LayerCard.Body>
            {autoBackupEnabled === 1 &&
              project.auto_backup_enabled === 1 &&
              project.auto_backup_webhook &&
              !dirty && (
                <LayerCard.Well>
                  <div className="flex flex-wrap items-center justify-between gap-basalt-layout-sm">
                    <div className="min-w-0 flex-1">
                      <p className="text-basalt-base font-medium text-basalt-foreground">
                        Test Trigger
                      </p>
                      <p className="text-basalt-sm text-basalt-muted-foreground">
                        Manually fire the webhook once. The result will appear in Cron Logs.
                      </p>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      icon={<Play aria-hidden="true" />}
                      loading={testingTrigger}
                      onClick={() => void handleTestTrigger()}
                    >
                      {testingTrigger ? "Triggering..." : "Test Now"}
                    </Button>
                  </div>
                </LayerCard.Well>
              )}
          </LayerCard>
        </div>

        <ProjectWebhookPanel
          webhookUrl={webhookUrl}
          webhookToken={webhookToken ?? ""}
          tokenVisible={tokenVisible}
          copied={copied}
          regenerating={regenerating}
          promptText={promptText}
          promptLoading={promptLoading}
          onCopy={handleCopy}
          onToggleTokenVisible={() => setTokenVisible(!tokenVisible)}
          onRegenerateToken={handleRegenerateToken}
          onShowPrompt={handleShowPrompt}
        />
      </div>

      <ProjectRecentBackupsCard
        projectId={project.id}
        backups={backups}
        backupsLoading={backupsLoading}
        downloading={downloading}
        deleting={deletingBackup}
        onDownload={handleBackupDownload}
        onDelete={handleBackupDelete}
        onRefresh={fetchBackups}
        formatDate={formatDate}
        formatBytes={formatBytes}
      />

      <LayerCard outlined>
        <LayerCard.Header>
          <div>
            <LayerCard.Title asChild>
              <h2 className="text-basalt-danger">Danger Zone</h2>
            </LayerCard.Title>
            <LayerCard.Description>
              Deleting a project will permanently remove all associated backups.
            </LayerCard.Description>
          </div>
        </LayerCard.Header>
        <LayerCard.Body>
          <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
            <DialogTrigger asChild>
              <Button
                variant="destructive"
                size="sm"
                icon={<Trash2 aria-hidden="true" />}
                className="w-fit"
              >
                Delete Project
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Delete &ldquo;{project.name}&rdquo;?</DialogTitle>
                <DialogDescription>
                  This action cannot be undone. All backups associated with this project will be
                  permanently deleted from storage.
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <Button variant="outline" onClick={() => setDeleteOpen(false)} disabled={deleting}>
                  Cancel
                </Button>
                <Button
                  variant="destructive"
                  loading={deleting}
                  onClick={() => void handleDelete()}
                >
                  Delete
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </LayerCard.Body>
      </LayerCard>
    </div>
  );
}

function ProjectDetailSkeleton() {
  return (
    <div className="flex flex-col gap-basalt-layout-lg">
      <div className="flex flex-wrap items-center justify-between gap-basalt-layout">
        <div className="flex min-w-0 flex-col gap-basalt-space-lg">
          <Skeleton className="h-6 w-40" />
          <Skeleton className="h-4 w-full max-w-72" />
        </div>
        <div className="flex flex-wrap items-center gap-basalt-layout">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-3 w-32" />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-basalt-layout-lg lg:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-basalt-layout-lg">
          <LayerCard>
            <LayerCard.Body className="flex flex-col gap-basalt-layout">
              <div className="flex flex-col gap-basalt-space-sm">
                <Skeleton className="h-5 w-24" />
                <Skeleton className="h-3 w-full max-w-64" />
              </div>
              <div className="flex flex-col gap-basalt-space-lg">
                <Skeleton className="h-3 w-12" />
                <Skeleton className="h-9 w-full" />
              </div>
              <div className="flex flex-col gap-basalt-space-lg">
                <Skeleton className="h-3 w-32" />
                <Skeleton className="h-20 w-full" />
              </div>
              <div className="flex flex-col gap-basalt-space-lg">
                <Skeleton className="h-3 w-28" />
                <Skeleton className="h-9 w-full" />
              </div>
              <div className="flex flex-col gap-basalt-space-lg">
                <Skeleton className="h-3 w-36" />
                <Skeleton className="h-14 w-full" />
                <Skeleton className="h-3 w-full max-w-80" />
              </div>
            </LayerCard.Body>
          </LayerCard>

          <LayerCard>
            <LayerCard.Body className="flex flex-col gap-basalt-layout">
              <div className="flex flex-col gap-basalt-space-sm">
                <div className="flex items-center gap-basalt-space-lg">
                  <Skeleton className="h-4 w-4" />
                  <Skeleton className="h-5 w-24" />
                </div>
                <Skeleton className="h-3 w-full max-w-72" />
              </div>
              <div className="flex items-center justify-between">
                <Skeleton className="h-4 w-36" />
                <Skeleton className="h-5 w-9 rounded-basalt-full" />
              </div>
            </LayerCard.Body>
          </LayerCard>
        </div>

        <LayerCard className="min-w-0">
          <LayerCard.Body className="flex flex-col gap-basalt-layout">
            <div className="flex flex-col gap-basalt-space-sm">
              <Skeleton className="h-5 w-32" />
              <Skeleton className="h-3 w-full max-w-64" />
            </div>
            <div className="flex flex-col gap-basalt-space-lg">
              <Skeleton className="h-3 w-20" />
              <Skeleton className="h-9 w-full" />
            </div>
            <div className="flex flex-col gap-basalt-space-lg">
              <Skeleton className="h-3 w-28" />
              <Skeleton className="h-9 w-full" />
              <Skeleton className="h-3 w-full max-w-56" />
            </div>
            <div className="flex flex-wrap gap-basalt-space-lg">
              <Skeleton className="h-8 w-32" />
              <Skeleton className="h-8 w-32" />
            </div>
          </LayerCard.Body>
        </LayerCard>
      </div>

      <LayerCard>
        <LayerCard.Header>
          <div className="flex flex-col gap-basalt-space-sm">
            <Skeleton className="h-5 w-32" />
            <Skeleton className="h-3 w-full max-w-48" />
          </div>
        </LayerCard.Header>
        <LayerCard.Body className="flex flex-col gap-basalt-space-lg">
          {Array.from({ length: 3 }).map((_, i) => (
            <div
              key={i}
              className="flex items-center justify-between gap-basalt-space-lg rounded-basalt-md border border-basalt-border bg-basalt-card px-basalt-card py-basalt-card-sm"
            >
              <div className="flex min-w-0 flex-1 items-center gap-basalt-layout-sm">
                <Skeleton className="h-8 w-8 shrink-0" />
                <div className="flex min-w-0 flex-1 flex-col gap-basalt-space-sm">
                  <div className="flex flex-wrap items-center gap-basalt-space-lg">
                    <Skeleton className="h-4 w-24" />
                    <Skeleton className="h-5 w-12 rounded-basalt-full" />
                  </div>
                  <Skeleton className="h-3 w-full max-w-32" />
                </div>
              </div>
              <Skeleton className="h-3 w-16 shrink-0" />
            </div>
          ))}
        </LayerCard.Body>
      </LayerCard>

      <LayerCard outlined>
        <LayerCard.Body className="flex flex-col gap-basalt-layout">
          <div className="flex flex-col gap-basalt-space-sm">
            <Skeleton className="h-5 w-28" />
            <Skeleton className="h-3 w-full max-w-80" />
          </div>
          <Skeleton className="h-8 w-32" />
        </LayerCard.Body>
      </LayerCard>
    </div>
  );
}
