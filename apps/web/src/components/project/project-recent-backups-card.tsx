import { useState } from "react";
import { Archive, Download, Eye, Trash2 } from "@nocoo/basalt/icons";
import { ManualUploadDialog } from "@/components/manual-upload-dialog";
import { Badge } from "@nocoo/basalt/components/badge";
import { Button, LinkButton } from "@nocoo/basalt/components/button";
import { LayerCard } from "@nocoo/basalt/components/layer-card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@nocoo/basalt/components/dialog";

interface ProjectRecentBackupItem {
  id: string;
  environment: string | null;
  tag: string | null;
  file_size: number;
  file_type: string;
  created_at: string;
}

interface ProjectRecentBackupsCardProps {
  projectId: string;
  backups: { items: ProjectRecentBackupItem[]; total: number } | null;
  backupsLoading: boolean;
  downloading: string | null;
  deleting: string | null;
  onDownload: (backupId: string) => void | Promise<void>;
  onDelete: (backupId: string) => void | Promise<void>;
  onRefresh: () => void | Promise<void>;
  formatDate: (date: string) => string;
  formatBytes: (bytes: number) => string;
}

const FILE_TYPE_LABELS: Record<string, string> = {
  json: "JSON",
  zip: "ZIP",
  gz: "GZ",
  tgz: "TGZ",
};

export function ProjectRecentBackupsCard({
  projectId,
  backups,
  backupsLoading,
  downloading,
  deleting,
  onDownload,
  onDelete,
  onRefresh,
  formatDate,
  formatBytes,
}: ProjectRecentBackupsCardProps) {
  const [deleteTarget, setDeleteTarget] = useState<ProjectRecentBackupItem | null>(null);

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    try {
      await onDelete(deleteTarget.id);
      setDeleteTarget(null);
    } catch {
      // Parent surfaces the error toast.
    }
  }

  return (
    <LayerCard>
      <LayerCard.Header>
        <div className="min-w-0">
          <LayerCard.Title asChild>
            <h2>Recent Backups</h2>
          </LayerCard.Title>
          <LayerCard.Description>
            {backups
              ? `${backups.total} backup${backups.total !== 1 ? "s" : ""} in this project`
              : "Loading..."}
          </LayerCard.Description>
        </div>
        {backups && backups.total > 0 ? (
          <div className="flex flex-wrap items-center gap-basalt-space-lg">
            <ManualUploadDialog projectId={projectId} onSuccess={() => void onRefresh()} />
            <LinkButton
              variant="outline"
              size="sm"
              href={`/backups?projectId=${encodeURIComponent(projectId)}`}
            >
              View All
            </LinkButton>
          </div>
        ) : null}
      </LayerCard.Header>
      {backupsLoading ? (
        <LayerCard.Loading label="Loading backups" />
      ) : backups && backups.items.length > 0 ? (
        <LayerCard.Body>
          <div className="flex flex-col gap-basalt-space-sm">
            {backups.items.map((backup) => (
              <div
                key={backup.id}
                className="flex flex-wrap items-center justify-between gap-basalt-layout-sm rounded-basalt-md bg-basalt-control px-basalt-card py-basalt-card-sm sm:flex-nowrap sm:gap-basalt-layout"
              >
                <div className="flex min-w-0 flex-1 items-center gap-basalt-layout-sm sm:gap-basalt-layout">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-basalt-md text-basalt-primary">
                    <Archive className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-basalt-space-lg">
                      {backup.tag ? (
                        <span className="break-words text-basalt-base font-medium">
                          {backup.tag}
                        </span>
                      ) : null}
                      {backup.environment ? (
                        <Badge tone="neutral">{backup.environment}</Badge>
                      ) : null}
                      {backup.file_type ? (
                        <Badge tone={backup.file_type === "json" ? "info" : "neutral"}>
                          {FILE_TYPE_LABELS[backup.file_type] ?? backup.file_type.toUpperCase()}
                        </Badge>
                      ) : null}
                    </div>
                    <div className="mt-basalt-space-sm flex flex-wrap items-center gap-x-basalt-layout gap-y-basalt-space-sm text-basalt-xs text-basalt-muted-foreground">
                      <span>{formatDate(backup.created_at)}</span>
                      <span>{formatBytes(backup.file_size)}</span>
                      <span className="font-mono">{backup.id.slice(0, 8)}</span>
                    </div>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-basalt-space-sm">
                  <LinkButton
                    variant="ghost"
                    size="icon-sm"
                    href={`/backups/${backup.id}`}
                    aria-label={`View backup ${backup.id.slice(0, 8)}`}
                  >
                    <Eye aria-hidden="true" />
                  </LinkButton>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Download backup ${backup.id.slice(0, 8)}`}
                    onClick={() => void onDownload(backup.id)}
                    loading={downloading === backup.id}
                  >
                    {downloading !== backup.id ? <Download aria-hidden="true" /> : null}
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Delete backup ${backup.id.slice(0, 8)}`}
                    onClick={() => setDeleteTarget(backup)}
                    loading={deleting === backup.id}
                  >
                    {deleting !== backup.id ? (
                      <Trash2 className="text-basalt-danger" aria-hidden="true" />
                    ) : null}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </LayerCard.Body>
      ) : (
        <LayerCard.Empty
          icon={<Archive className="h-8 w-8" />}
          title="No backups yet"
          description="Configure your AI agent using the webhook above."
        />
      )}

      <Dialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Backup?</DialogTitle>
            <DialogDescription>
              This will permanently delete this backup file from storage. This action cannot be
              undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)} disabled={!!deleting}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => void handleConfirmDelete()}
              loading={!!deleting}
            >
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </LayerCard>
  );
}
