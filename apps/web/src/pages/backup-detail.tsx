import { useEffect, useState, useCallback } from "react";
import { Link, useParams, useNavigate } from "react-router";
import {
  ArrowLeft,
  Download,
  Trash2,
  Loader2,
  FileJson,
  FileArchive,
  Unplug,
  Clock,
  HardDrive,
  Globe,
  Tag,
  FolderOpen,
  Link2,
  MapPin,
  Wifi,
} from "@nocoo/basalt/icons";
import { toast } from "@nocoo/basalt/components/toast";
import { apiFetch, ApiError } from "@/lib/api";
import { Badge } from "@nocoo/basalt/components/badge";
import { Banner } from "@nocoo/basalt/components/banner";
import { Button } from "@nocoo/basalt/components/button";
import { CodeBlock } from "@nocoo/basalt/components/code";
import { LayerCard } from "@nocoo/basalt/components/layer-card";
import { PageHeader } from "@nocoo/basalt/components/page-header";
import { Skeleton } from "@nocoo/basalt/components/skeleton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@nocoo/basalt/components/dialog";
import { JsonTreeViewer } from "@/components/json-tree-viewer";

interface BackupDetail {
  id: string;
  project_id: string;
  project_name: string;
  environment: string | null;
  sender_ip: string;
  tag: string | null;
  file_key: string;
  json_key: string | null;
  file_size: number;
  is_single_json: number;
  json_extracted: number;
  file_type: string;
  created_at: string;
  updated_at: string;
}

interface IpInfoLocation {
  country: string;
  province: string;
  city: string;
  isp: string;
  iso2: string;
}

interface IpInfo {
  ip: string;
  version: number;
  location: IpInfoLocation;
  latencyMs: number;
  source: string;
  attribution: string;
}

const FILE_TYPE_LABELS: Record<string, string> = {
  json: "JSON",
  zip: "ZIP",
  gz: "GZ",
  tgz: "TGZ",
  unknown: "File",
};

const EXTRACT_LABELS: Record<string, string> = {
  zip: "Extract JSON from ZIP",
  gz: "Extract JSON from GZ",
  tgz: "Extract JSON from TGZ",
};

function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / k ** i).toFixed(1))} ${sizes[i]}`;
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function errorMessage(err: unknown, fallback: string): string {
  if (err instanceof ApiError) {
    const body = err.body as { error?: string } | null;
    return body?.error ?? `${fallback} (HTTP ${err.status})`;
  }
  if (err instanceof Error) return err.message;
  return fallback;
}

export function BackupDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params.id ?? "";
  const navigate = useNavigate();

  const [backup, setBackup] = useState<BackupDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [previewData, setPreviewData] = useState<unknown>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);

  const [extracting, setExtracting] = useState(false);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const [restoreCommand, setRestoreCommand] = useState<string | null>(null);
  const [restoreLoading, setRestoreLoading] = useState(false);

  const [ipInfo, setIpInfo] = useState<IpInfo | null>(null);
  const [ipInfoLoading, setIpInfoLoading] = useState(false);

  const fetchBackup = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await apiFetch(`/api/backups/${id}`);
      const data = (await res.json()) as BackupDetail;
      setBackup(data);
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        setError("Backup not found");
      } else {
        setError(errorMessage(err, "Failed to fetch backup"));
      }
    } finally {
      setLoading(false);
    }
  }, [id]);

  const loadPreview = useCallback(async () => {
    try {
      setPreviewLoading(true);
      setPreviewError(null);
      const res = await apiFetch(`/api/backups/${id}/preview`);
      const data = (await res.json()) as { content: unknown };
      setPreviewData(data.content);
    } catch (err) {
      setPreviewError(errorMessage(err, "Failed to load preview"));
    } finally {
      setPreviewLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void fetchBackup();
  }, [fetchBackup]);

  useEffect(() => {
    if (!backup || previewData || previewLoading) return;
    if (backup.json_key) {
      void loadPreview();
    }
  }, [backup, previewData, previewLoading, loadPreview]);

  useEffect(() => {
    if (!backup || ipInfo || ipInfoLoading) return;
    if (backup.sender_ip === "unknown") return;

    const senderIp = backup.sender_ip;
    async function fetchIpInfo() {
      try {
        setIpInfoLoading(true);
        const res = await apiFetch(`/api/ip-info?ip=${encodeURIComponent(senderIp)}`);
        const data = (await res.json()) as IpInfo;
        setIpInfo(data);
      } catch {
        // Non-critical — IP info is supplementary
      } finally {
        setIpInfoLoading(false);
      }
    }

    void fetchIpInfo();
  }, [backup, ipInfo, ipInfoLoading]);

  async function handleExtract() {
    try {
      setExtracting(true);
      setPreviewError(null);
      await apiFetch(`/api/backups/${id}/extract`, { method: "POST" });
      await fetchBackup();
      await loadPreview();
    } catch (err) {
      setPreviewError(errorMessage(err, "Extraction failed"));
    } finally {
      setExtracting(false);
    }
  }

  async function handleDownload() {
    try {
      const res = await apiFetch(`/api/backups/${id}/download`);
      const data = (await res.json()) as { url: string };
      window.open(data.url, "_blank");
    } catch (err) {
      toast.danger(errorMessage(err, "Download failed"));
    }
  }

  async function handleDelete() {
    try {
      setDeleting(true);
      await apiFetch(`/api/backups/${id}`, { method: "DELETE" });
      navigate("/backups");
    } catch (err) {
      toast.danger(errorMessage(err, "Delete failed"));
      setDeleting(false);
    }
  }

  async function handleGenerateRestoreUrl() {
    if (!backup) return;
    try {
      setRestoreLoading(true);
      const res = await apiFetch(`/api/backups/${backup.id}/restore-command`);
      const data = (await res.json()) as { command: string };
      setRestoreCommand(data.command);
    } catch (err) {
      toast.danger(errorMessage(err, "Failed to generate restore command"));
    } finally {
      setRestoreLoading(false);
    }
  }

  if (loading) {
    return <BackupDetailSkeleton />;
  }

  if (error && !backup) {
    return (
      <Banner
        tone="danger"
        title={error}
        action={<Banner.Action onClick={() => navigate("/backups")}>Back to Backups</Banner.Action>}
      />
    );
  }

  if (!backup) return null;

  const fileType = backup.file_type || "unknown";
  const isJson = fileType === "json";
  const isExtractableType = fileType === "zip" || fileType === "gz" || fileType === "tgz";
  const isUnknown = !isJson && !isExtractableType;
  const hasPreview = !!backup.json_key;
  const canExtract = isExtractableType && !hasPreview;

  return (
    <div className="flex flex-col gap-basalt-layout-lg">
      <PageHeader
        title={backup.tag || "Untitled Backup"}
        description={FILE_TYPE_LABELS[fileType] ?? fileType.toUpperCase()}
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              icon={<ArrowLeft aria-hidden="true" />}
              onClick={() => navigate("/backups")}
            >
              Back
            </Button>
            <Button
              variant="outline"
              size="sm"
              icon={<Download aria-hidden="true" />}
              onClick={() => void handleDownload()}
            >
              Download
            </Button>
            <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
              <DialogTrigger asChild>
                <Button variant="destructive" size="sm" icon={<Trash2 aria-hidden="true" />}>
                  Delete
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Delete this backup?</DialogTitle>
                  <DialogDescription>
                    This action cannot be undone. The backup file will be permanently deleted from
                    storage.
                  </DialogDescription>
                </DialogHeader>
                <DialogFooter>
                  <Button
                    variant="outline"
                    onClick={() => setDeleteOpen(false)}
                    disabled={deleting}
                  >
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
          </>
        }
      />

      <div className="grid grid-cols-1 gap-basalt-layout-lg lg:grid-cols-12">
        <div className="flex min-w-0 flex-col gap-basalt-layout-lg lg:col-span-8">
          <section className="flex flex-col gap-basalt-layout-sm">
            <div className="flex flex-wrap items-center justify-between gap-basalt-layout-sm">
              <h2 className="text-basalt-lg font-semibold text-basalt-foreground">JSON Preview</h2>
              {canExtract && (
                <Button
                  variant="outline"
                  size="sm"
                  icon={<FileJson aria-hidden="true" />}
                  loading={extracting}
                  onClick={() => void handleExtract()}
                >
                  {EXTRACT_LABELS[fileType] ?? "Extract JSON"}
                </Button>
              )}
            </div>

            {previewLoading ? (
              <LayerCard>
                <LayerCard.Loading label="Loading preview..." />
              </LayerCard>
            ) : previewError !== null ? (
              <Banner tone="danger" description={previewError} />
            ) : previewData ? (
              <JsonTreeViewer data={previewData} />
            ) : canExtract && !extracting ? (
              <LayerCard>
                <LayerCard.Empty
                  icon={<FileArchive className="h-8 w-8" />}
                  title={`${FILE_TYPE_LABELS[fileType] ?? "Archive"} file`}
                  description={`Click "${EXTRACT_LABELS[fileType] ?? "Extract JSON"}" to preview the JSON content.`}
                />
              </LayerCard>
            ) : isUnknown && !hasPreview ? (
              <LayerCard>
                <LayerCard.Empty
                  icon={<HardDrive className="h-8 w-8" />}
                  title="Preview unavailable"
                  description="Preview is not available for this file format."
                />
              </LayerCard>
            ) : !hasPreview ? (
              <LayerCard>
                <LayerCard.Empty
                  title="No JSON preview"
                  description="No JSON preview available for this backup."
                />
              </LayerCard>
            ) : null}
          </section>

          <section className="flex flex-col gap-basalt-layout-sm">
            <div className="flex flex-wrap items-center justify-between gap-basalt-layout-sm">
              <h2 className="text-basalt-lg font-semibold text-basalt-foreground">Restore URL</h2>
              <Button
                variant="outline"
                size="sm"
                icon={<Link2 aria-hidden="true" />}
                loading={restoreLoading}
                onClick={() => void handleGenerateRestoreUrl()}
              >
                {restoreCommand ? "Regenerate" : "Generate Command"}
              </Button>
            </div>

            {restoreCommand ? (
              <LayerCard>
                <CodeBlock attached copyable>
                  {restoreCommand}
                </CodeBlock>
                <LayerCard.Body>
                  <p className="text-basalt-sm text-basalt-muted-foreground">
                    This command uses the project&apos;s webhook token via the Authorization header.
                    The presigned download link returned expires after <strong>15 minutes</strong>.
                  </p>
                </LayerCard.Body>
              </LayerCard>
            ) : (
              <LayerCard>
                <LayerCard.Empty
                  icon={<Link2 className="h-8 w-8" />}
                  title="Restore URL"
                  description="Generate a restore URL for your AI agent to download this backup."
                />
              </LayerCard>
            )}
          </section>
        </div>

        <div className="flex min-w-0 flex-col gap-basalt-layout lg:col-span-4">
          <h2 className="text-basalt-lg font-semibold text-basalt-foreground">Details</h2>
          <MetadataItem
            icon={<FolderOpen className="h-4 w-4" aria-hidden="true" />}
            label="Project"
            value={backup.project_name}
            href={`/projects/${backup.project_id}`}
          />
          <MetadataItem
            icon={<HardDrive className="h-4 w-4" aria-hidden="true" />}
            label="Size"
            value={formatBytes(backup.file_size)}
          />
          <MetadataItem
            icon={<Clock className="h-4 w-4" aria-hidden="true" />}
            label="Created"
            value={formatDate(backup.created_at)}
          />

          <LayerCard padding="sm">
            <div className="flex flex-col gap-basalt-space-lg">
              <div className="flex items-center gap-basalt-space-lg text-basalt-muted-foreground">
                <Globe className="h-4 w-4" aria-hidden="true" />
                <span className="text-basalt-sm">Sender</span>
              </div>
              <div className="font-mono text-basalt-base font-medium text-basalt-foreground">
                {backup.sender_ip}
              </div>
              {ipInfoLoading ? (
                <div className="flex items-center gap-basalt-space-lg text-basalt-muted-foreground">
                  <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                  <span className="text-basalt-sm">Loading IP info...</span>
                </div>
              ) : ipInfo?.location ? (
                <div className="flex flex-col gap-basalt-space-sm border-t border-basalt-border pt-basalt-space-lg">
                  {(ipInfo.location.city ||
                    ipInfo.location.province ||
                    ipInfo.location.country) && (
                    <div className="flex items-center gap-basalt-space-lg">
                      <MapPin
                        className="h-3 w-3 shrink-0 text-basalt-muted-foreground"
                        aria-hidden="true"
                      />
                      <span className="text-basalt-sm text-basalt-muted-foreground">
                        {[ipInfo.location.city, ipInfo.location.province, ipInfo.location.country]
                          .filter((s) => s && s !== "0")
                          .join(", ")}
                      </span>
                    </div>
                  )}
                  {ipInfo.location.isp && ipInfo.location.isp !== "0" && (
                    <div className="flex items-center gap-basalt-space-lg">
                      <Wifi
                        className="h-3 w-3 shrink-0 text-basalt-muted-foreground"
                        aria-hidden="true"
                      />
                      <span className="text-basalt-sm text-basalt-muted-foreground">
                        {ipInfo.location.isp}
                      </span>
                    </div>
                  )}
                </div>
              ) : null}
            </div>
          </LayerCard>
          {backup.environment && (
            <MetadataItem
              icon={<Unplug className="h-4 w-4" aria-hidden="true" />}
              label="Environment"
              value={<Badge tone="neutral">{backup.environment}</Badge>}
            />
          )}
          {backup.tag && (
            <MetadataItem
              icon={<Tag className="h-4 w-4" aria-hidden="true" />}
              label="Tag"
              value={backup.tag}
            />
          )}

          <LayerCard padding="sm">
            <div className="flex flex-col gap-basalt-space-lg">
              <div className="flex items-center gap-basalt-space-lg text-basalt-muted-foreground">
                <span className="text-basalt-sm">File Info</span>
              </div>
              <div className="flex items-center gap-basalt-space-lg text-basalt-base">
                <span className="text-basalt-sm text-basalt-muted-foreground">Type:</span>
                <Badge tone={isJson ? "info" : "neutral"}>
                  {FILE_TYPE_LABELS[fileType] ?? fileType.toUpperCase()}
                </Badge>
              </div>
              <div className="text-basalt-sm">
                <span className="text-basalt-muted-foreground">Key:</span>
                <code className="ml-basalt-space-sm break-all font-mono text-basalt-muted-foreground">
                  {backup.file_key}
                </code>
              </div>
              {backup.json_key && (
                <div className="flex flex-wrap items-center gap-basalt-space-sm text-basalt-sm">
                  <span className="text-basalt-muted-foreground">Preview:</span>
                  <code className="break-all font-mono text-basalt-muted-foreground">
                    {backup.json_key}
                  </code>
                  {backup.json_extracted ? <Badge tone="neutral">extracted</Badge> : null}
                </div>
              )}
            </div>
          </LayerCard>
        </div>
      </div>

      <section className="flex flex-wrap items-center gap-x-basalt-layout gap-y-basalt-space-sm text-basalt-sm text-basalt-muted-foreground">
        <span className="break-all font-mono">{backup.id}</span>
        <span>Updated {formatDate(backup.updated_at)}</span>
      </section>
    </div>
  );
}

function MetadataItem({
  icon,
  label,
  value,
  href,
}: {
  icon: React.ReactNode;
  label: string;
  value: React.ReactNode;
  href?: string | undefined;
}) {
  const inner = (
    <div className="flex flex-col gap-basalt-space-sm">
      <div className="flex items-center gap-basalt-space-lg text-basalt-muted-foreground">
        {icon}
        <span className="text-basalt-sm">{label}</span>
      </div>
      <div className="truncate text-basalt-base font-medium text-basalt-foreground">{value}</div>
    </div>
  );

  if (href) {
    return (
      <LayerCard asChild padding="sm">
        <Link to={href} className="block transition-colors hover:bg-basalt-hover">
          {inner}
        </Link>
      </LayerCard>
    );
  }

  return <LayerCard padding="sm">{inner}</LayerCard>;
}

function BackupDetailSkeleton() {
  return (
    <div className="flex flex-col gap-basalt-layout-lg">
      <div className="flex flex-wrap items-start justify-between gap-basalt-layout">
        <div className="flex min-w-0 flex-wrap items-center gap-basalt-layout-sm">
          <Skeleton className="h-8 w-20" />
          <div className="flex items-center gap-basalt-space-lg">
            <Skeleton className="h-5 w-5" />
            <Skeleton className="h-6 w-40" />
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-basalt-space-lg">
          <Skeleton className="h-8 w-28" />
          <Skeleton className="h-8 w-20" />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-basalt-layout-lg lg:grid-cols-12">
        <div className="flex min-w-0 flex-col gap-basalt-layout-lg lg:col-span-8">
          <section className="flex flex-col gap-basalt-layout-sm">
            <div className="flex flex-wrap items-center justify-between gap-basalt-space-lg">
              <Skeleton className="h-5 w-28" />
              <Skeleton className="h-8 w-40" />
            </div>
            <LayerCard>
              <Skeleton className="h-48 w-full" />
            </LayerCard>
          </section>

          <section className="flex flex-col gap-basalt-layout-sm">
            <div className="flex flex-wrap items-center justify-between gap-basalt-space-lg">
              <Skeleton className="h-5 w-24" />
              <Skeleton className="h-8 w-40" />
            </div>
            <LayerCard>
              <div className="flex flex-col items-center gap-basalt-space-lg py-basalt-layout">
                <Skeleton className="h-8 w-8" />
                <Skeleton className="h-4 w-full max-w-56" />
              </div>
            </LayerCard>
          </section>
        </div>

        <div className="flex min-w-0 flex-col gap-basalt-layout lg:col-span-4">
          <Skeleton className="h-5 w-16" />
          {Array.from({ length: 4 }).map((_, i) => (
            <LayerCard key={i} padding="sm">
              <div className="flex flex-col gap-basalt-space-lg">
                <div className="flex items-center gap-basalt-space-lg">
                  <Skeleton className="h-4 w-4" />
                  <Skeleton className="h-3 w-16" />
                </div>
                <Skeleton className="h-4 w-full max-w-32" />
              </div>
            </LayerCard>
          ))}
          <LayerCard padding="sm">
            <div className="flex flex-col gap-basalt-space-lg">
              <Skeleton className="h-3 w-16" />
              <div className="flex items-center gap-basalt-space-lg">
                <Skeleton className="h-3 w-10" />
                <Skeleton className="h-5 w-12 rounded-basalt-full" />
              </div>
              <div className="flex min-w-0 items-center gap-basalt-space-sm">
                <Skeleton className="h-3 w-8 shrink-0" />
                <Skeleton className="h-3 w-full max-w-48" />
              </div>
            </div>
          </LayerCard>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-basalt-layout">
        <Skeleton className="h-3 w-40" />
        <Skeleton className="h-3 w-32" />
      </div>
    </div>
  );
}
