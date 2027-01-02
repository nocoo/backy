import { useEffect, useState, useCallback, useRef } from "react";
import { Link, useSearchParams } from "react-router";
import { Archive, Download, Trash2, Loader2, Eye, Search, X } from "@nocoo/basalt/icons";
import { toast } from "@nocoo/basalt/components/toast";
import { apiFetch, ApiError } from "@/lib/api";
import { Badge } from "@nocoo/basalt/components/badge";
import { Banner } from "@nocoo/basalt/components/banner";
import { Button, LinkButton } from "@nocoo/basalt/components/button";
import { Checkbox } from "@nocoo/basalt/components/checkbox";
import { InputGroup } from "@nocoo/basalt/components/input-group";
import { LayerCard } from "@nocoo/basalt/components/layer-card";
import { PageHeader } from "@nocoo/basalt/components/page-header";
import { Pagination } from "@nocoo/basalt/components/pagination";
import { Skeleton } from "@nocoo/basalt/components/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableSortableHeader,
} from "@nocoo/basalt/components/table";
import { ManualUploadDialog } from "@/components/manual-upload-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@nocoo/basalt/components/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@nocoo/basalt/components/dialog";

interface BackupWithProject {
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

interface PaginatedResponse {
  items: BackupWithProject[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  environments: string[];
  projects: Array<{ id: string; name: string }>;
}

type SortBy = "created_at" | "file_size" | "project_name";
type SortOrder = "asc" | "desc";

const FILE_TYPE_LABELS: Record<string, string> = {
  json: "JSON",
  zip: "ZIP",
  gz: "GZ",
  tgz: "TGZ",
};

function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / k ** i).toFixed(1))} ${sizes[i]}`;
}

function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString("en-US", {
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

const PAGE_SIZE = 20;

export function BackupsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [data, setData] = useState<PaginatedResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const projectFilter = searchParams.get("projectId")?.trim() || "all";
  const [envFilter, setEnvFilter] = useState<string>("all");

  const [sortBy, setSortBy] = useState<SortBy>("created_at");
  const [sortOrder, setSortOrder] = useState<SortOrder>("desc");

  const [page, setPage] = useState(1);

  const [selected, setSelected] = useState<Set<string>>(new Set());

  const [deleteTarget, setDeleteTarget] = useState<BackupWithProject | null>(null);
  const [batchDeleteOpen, setBatchDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [downloading, setDownloading] = useState<string | null>(null);

  const searchTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => {
    searchTimerRef.current = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);
    return () => clearTimeout(searchTimerRef.current);
  }, [search]);

  const fetchBackups = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const params = new URLSearchParams();
      params.set("page", String(page));
      params.set("pageSize", String(PAGE_SIZE));
      params.set("sortBy", sortBy);
      params.set("sortOrder", sortOrder);
      if (debouncedSearch) params.set("search", debouncedSearch);
      if (projectFilter !== "all") params.set("projectId", projectFilter);
      if (envFilter !== "all") params.set("environment", envFilter);

      const res = await apiFetch(`/api/backups?${params.toString()}`);
      const result = (await res.json()) as PaginatedResponse;
      setData(result);
    } catch (err) {
      setError(errorMessage(err, "Failed to fetch backups"));
    } finally {
      setLoading(false);
    }
  }, [page, sortBy, sortOrder, debouncedSearch, projectFilter, envFilter]);

  useEffect(() => {
    void fetchBackups();
  }, [fetchBackups]);

  // Clear multi-select when list data changes (page/filter/sort/refresh).
  useEffect(() => {
    setSelected(new Set());
  }, [data]);

  function handleSort(column: SortBy) {
    if (sortBy === column) {
      setSortOrder((prev) => (prev === "desc" ? "asc" : "desc"));
    } else {
      setSortBy(column);
      setSortOrder("desc");
    }
    setPage(1);
  }

  function handleSelectAll(checked: boolean) {
    if (checked && data) {
      setSelected(new Set(data.items.map((b) => b.id)));
    } else {
      setSelected(new Set());
    }
  }

  function handleSelectOne(id: string, checked: boolean) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  async function handleDownload(backup: BackupWithProject) {
    try {
      setDownloading(backup.id);
      const res = await apiFetch(`/api/backups/${backup.id}/download`);
      const result = (await res.json()) as { url: string };
      window.open(result.url, "_blank");
    } catch (err) {
      toast.danger(errorMessage(err, "Download failed"));
    } finally {
      setDownloading(null);
    }
  }

  async function handleDeleteSingle() {
    if (!deleteTarget) return;
    try {
      setDeleting(true);
      await apiFetch(`/api/backups/${deleteTarget.id}`, { method: "DELETE" });
      setDeleteTarget(null);
      toast.success("Backup deleted");
      await fetchBackups();
    } catch (err) {
      toast.danger(errorMessage(err, "Delete failed"));
    } finally {
      setDeleting(false);
    }
  }

  async function handleBatchDelete() {
    if (selected.size === 0) return;
    try {
      setDeleting(true);
      await apiFetch("/api/backups", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: Array.from(selected) }),
      });
      setBatchDeleteOpen(false);
      const count = selected.size;
      setSelected(new Set());
      toast.success(`${count} backup${count !== 1 ? "s" : ""} deleted`);
      await fetchBackups();
    } catch (err) {
      toast.danger(errorMessage(err, "Batch delete failed"));
    } finally {
      setDeleting(false);
    }
  }

  function setProjectFilter(value: string) {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (!value || value === "all") next.delete("projectId");
        else next.set("projectId", value);
        return next;
      },
      { replace: true },
    );
  }

  function handleFilterChange(type: "project" | "env", value: string) {
    if (type === "project") setProjectFilter(value);
    else setEnvFilter(value);
    setPage(1);
  }

  function clearFilters() {
    setSearch("");
    setDebouncedSearch("");
    setProjectFilter("all");
    setEnvFilter("all");
    setSortBy("created_at");
    setSortOrder("desc");
    setPage(1);
  }

  const hasFilters = debouncedSearch !== "" || projectFilter !== "all" || envFilter !== "all";
  const allSelected = data !== null && data.items.length > 0 && selected.size === data.items.length;
  const someSelected = selected.size > 0 && !allSelected;

  function getSortAriaLabel(column: SortBy, label: string): string {
    if (sortBy !== column) return `${label}, not sorted`;
    return sortOrder === "desc" ? `${label}, sorted descending` : `${label}, sorted ascending`;
  }

  return (
    <div className="relative flex flex-col gap-basalt-layout md:gap-basalt-layout-lg">
      <PageHeader
        title="Backups"
        description={
          data ? `${data.total} backup${data.total !== 1 ? "s" : ""} total` : "Loading..."
        }
        actions={
          selected.size > 0 ? (
            <>
              <span className="text-basalt-sm text-basalt-muted-foreground">
                {selected.size} selected
              </span>
              <Button
                variant="destructive"
                size="sm"
                icon={<Trash2 aria-hidden="true" />}
                onClick={() => setBatchDeleteOpen(true)}
              >
                Delete Selected
              </Button>
              <Button variant="outline" size="sm" onClick={() => setSelected(new Set())}>
                Clear
              </Button>
            </>
          ) : (
            <ManualUploadDialog onSuccess={() => void fetchBackups()} />
          )
        }
      />

      <div className="flex flex-wrap items-center gap-basalt-space-lg">
        <InputGroup className="min-w-48 max-w-sm flex-1">
          <InputGroup.Addon>
            <Search className="h-4 w-4" aria-hidden="true" />
          </InputGroup.Addon>
          <InputGroup.Input
            placeholder="Search by project, tag, or ID..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {search ? (
            <InputGroup.Button aria-label="Clear search" onClick={() => setSearch("")}>
              <X aria-hidden="true" />
            </InputGroup.Button>
          ) : null}
        </InputGroup>

        {data && data.projects.length > 0 && (
          <Select value={projectFilter} onValueChange={(v) => handleFilterChange("project", v)}>
            <SelectTrigger className="w-40">
              <SelectValue placeholder="All Projects" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Projects</SelectItem>
              {data.projects.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}

        {data && data.environments.length > 0 && (
          <Select value={envFilter} onValueChange={(v) => handleFilterChange("env", v)}>
            <SelectTrigger className="w-36">
              <SelectValue placeholder="All Environments" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Environments</SelectItem>
              {data.environments.map((env) => (
                <SelectItem key={env} value={env}>
                  {env}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}

        {hasFilters && (
          <Button variant="ghost" size="sm" icon={<X aria-hidden="true" />} onClick={clearFilters}>
            Clear filters
          </Button>
        )}
      </div>

      {loading && !data ? (
        <BackupsListSkeleton />
      ) : error && !data ? (
        <Banner
          tone="danger"
          title="Failed to load backups"
          description={error}
          action={<Banner.Action onClick={() => void fetchBackups()}>Retry</Banner.Action>}
        />
      ) : data && data.items.length === 0 ? (
        <LayerCard>
          <LayerCard.Empty
            icon={<Archive className="h-8 w-8" />}
            title={hasFilters ? "No backups match your filters" : "No backups yet"}
            description={
              hasFilters
                ? "Try adjusting your search or filters."
                : "Configure your AI agent to send backups via webhook."
            }
            {...(hasFilters
              ? {
                  action: (
                    <Button variant="outline" size="sm" onClick={clearFilters}>
                      Clear filters
                    </Button>
                  ),
                }
              : {})}
          />
        </LayerCard>
      ) : data ? (
        <>
          <LayerCard padding="none">
            <div
              data-basalt-table-container
              data-edge="attached"
              className="min-w-0 overflow-x-auto overscroll-x-contain"
            >
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-10">
                      <Checkbox
                        checked={allSelected ? true : someSelected ? "indeterminate" : false}
                        onCheckedChange={(checked) => handleSelectAll(checked === true)}
                        aria-label="Select all backups on this page"
                      />
                    </TableHead>
                    <TableHead>
                      <TableSortableHeader
                        {...(sortBy === "project_name" ? { sorted: sortOrder } : {})}
                        onClick={() => handleSort("project_name")}
                        aria-label={getSortAriaLabel("project_name", "Project")}
                      >
                        Project
                      </TableSortableHeader>
                    </TableHead>
                    <TableHead className="hidden md:table-cell">
                      <TableSortableHeader
                        {...(sortBy === "created_at" ? { sorted: sortOrder } : {})}
                        onClick={() => handleSort("created_at")}
                        aria-label={getSortAriaLabel("created_at", "Date")}
                      >
                        Date
                      </TableSortableHeader>
                    </TableHead>
                    <TableHead className="hidden md:table-cell" textAlign="end">
                      <TableSortableHeader
                        textAlign="end"
                        {...(sortBy === "file_size" ? { sorted: sortOrder } : {})}
                        onClick={() => handleSort("file_size")}
                        aria-label={getSortAriaLabel("file_size", "Size")}
                      >
                        Size
                      </TableSortableHeader>
                    </TableHead>
                    <TableHead textAlign="end">
                      <span className="sr-only">Actions</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.items.map((backup) => (
                    <TableRow
                      key={backup.id}
                      variant={selected.has(backup.id) ? "selected" : "default"}
                    >
                      <TableCell className="w-10">
                        <Checkbox
                          checked={selected.has(backup.id)}
                          onCheckedChange={(checked) =>
                            handleSelectOne(backup.id, checked === true)
                          }
                          aria-label={`Select backup ${backup.id.slice(0, 8)}`}
                        />
                      </TableCell>
                      <TableCell>
                        <div className="flex min-w-0 items-center gap-basalt-layout-sm">
                          <div className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-basalt-md bg-basalt-primary/10 text-basalt-primary sm:flex">
                            <Archive className="h-4 w-4" aria-hidden="true" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-basalt-space-lg">
                              <Link
                                to={`/projects/${backup.project_id}`}
                                className="text-basalt-base font-medium text-basalt-foreground hover:underline"
                              >
                                {backup.project_name}
                              </Link>
                              {backup.environment && (
                                <Badge tone="neutral">{backup.environment}</Badge>
                              )}
                              {backup.tag && <Badge variant="outline">{backup.tag}</Badge>}
                              {backup.file_type && (
                                <Badge tone={backup.file_type === "json" ? "info" : "neutral"}>
                                  {FILE_TYPE_LABELS[backup.file_type] ??
                                    backup.file_type.toUpperCase()}
                                </Badge>
                              )}
                            </div>
                            <div className="mt-basalt-space-sm flex flex-wrap items-center gap-x-basalt-layout-sm gap-y-basalt-space-sm text-basalt-sm text-basalt-muted-foreground md:hidden">
                              <span>{formatDate(backup.created_at)}</span>
                              <span>{formatBytes(backup.file_size)}</span>
                            </div>
                            <span className="font-mono text-basalt-xs text-basalt-muted-foreground">
                              {backup.id.slice(0, 8)}
                            </span>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="hidden whitespace-nowrap text-basalt-muted-foreground md:table-cell">
                        {formatDate(backup.created_at)}
                      </TableCell>
                      <TableCell
                        className="hidden whitespace-nowrap tabular-nums text-basalt-muted-foreground md:table-cell"
                        textAlign="end"
                      >
                        {formatBytes(backup.file_size)}
                      </TableCell>
                      <TableCell textAlign="end">
                        <div className="flex items-center justify-end gap-basalt-space-sm">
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
                            onClick={() => void handleDownload(backup)}
                            loading={downloading === backup.id}
                          >
                            {downloading !== backup.id ? <Download aria-hidden="true" /> : null}
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`Delete backup ${backup.id.slice(0, 8)}`}
                            onClick={() => setDeleteTarget(backup)}
                          >
                            <Trash2 className="text-basalt-danger" aria-hidden="true" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </LayerCard>

          {data.totalPages > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-basalt-layout pt-basalt-space-lg">
              <span className="text-basalt-sm text-basalt-muted-foreground">
                Page {data.page} of {data.totalPages}
                {" · "}
                {data.total} backup{data.total !== 1 ? "s" : ""}
              </span>
              <Pagination
                page={data.page}
                pageCount={data.totalPages}
                onPageChange={setPage}
                showPageNumbers
                disabled={loading}
              />
            </div>
          )}
        </>
      ) : null}

      {loading && data && (
        <div className="absolute inset-0 flex items-center justify-center rounded-basalt-card bg-basalt-background/50">
          <Loader2 className="h-5 w-5 animate-spin text-basalt-muted-foreground" />
        </div>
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
            <Button variant="outline" onClick={() => setDeleteTarget(null)} disabled={deleting}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              loading={deleting}
              onClick={() => void handleDeleteSingle()}
            >
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={batchDeleteOpen} onOpenChange={(open) => !open && setBatchDeleteOpen(false)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete {selected.size} Backups?</DialogTitle>
            <DialogDescription>
              This will permanently delete {selected.size} backup
              {selected.size !== 1 ? "s" : ""} and their files from storage. This action cannot be
              undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setBatchDeleteOpen(false)} disabled={deleting}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              loading={deleting}
              onClick={() => void handleBatchDelete()}
            >
              Delete {selected.size} Backup{selected.size !== 1 ? "s" : ""}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function BackupsListSkeleton() {
  return (
    <LayerCard>
      <LayerCard.Body className="flex flex-col gap-basalt-layout-sm">
        {Array.from({ length: 8 }).map((_, i) => (
          <div
            key={i}
            className="flex items-center justify-between gap-basalt-layout border-b border-basalt-border pb-basalt-layout-sm last:border-b-0 last:pb-0"
          >
            <div className="flex min-w-0 flex-1 items-center gap-basalt-layout-sm">
              <Skeleton className="h-4 w-4 shrink-0" />
              <Skeleton className="hidden h-9 w-9 shrink-0 sm:block" />
              <div className="flex min-w-0 flex-1 flex-col gap-basalt-space-sm">
                <div className="flex flex-wrap items-center gap-basalt-space-lg">
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="h-5 w-14 rounded-basalt-full" />
                  <Skeleton className="h-5 w-10 rounded-basalt-full" />
                </div>
                <Skeleton className="h-3 w-16" />
              </div>
            </div>
            <Skeleton className="hidden h-3 w-32 md:block" />
            <Skeleton className="hidden h-3 w-16 md:block" />
            <div className="flex items-center gap-basalt-space-sm">
              <Skeleton className="h-7 w-7" />
              <Skeleton className="h-7 w-7" />
              <Skeleton className="h-7 w-7" />
            </div>
          </div>
        ))}
      </LayerCard.Body>
    </LayerCard>
  );
}
