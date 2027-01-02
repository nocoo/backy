import { Fragment, useEffect, useState, useCallback } from "react";
import {
  Timer,
  Loader2,
  ChevronDown,
  ChevronRight,
  X,
  CheckCircle2,
  XCircle,
  Clock,
  SkipForward,
  Trash2,
} from "@nocoo/basalt/icons";
import { toast } from "@nocoo/basalt/components/toast";
import { apiFetch, ApiError } from "@/lib/api";
import { formatLogDate } from "@/lib/pagination";
import { Badge } from "@nocoo/basalt/components/badge";
import { Banner } from "@nocoo/basalt/components/banner";
import { Button } from "@nocoo/basalt/components/button";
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
} from "@nocoo/basalt/components/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@nocoo/basalt/components/select";

interface CronLogEntry {
  id: string;
  project_id: string;
  project_name: string | null;
  status: "triggered" | "skipped" | "success" | "failed";
  response_code: number | null;
  error: string | null;
  duration_ms: number | null;
  triggered_at: string;
}

interface PaginatedCronLogs {
  items: CronLogEntry[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

interface ProjectInfo {
  id: string;
  name: string;
}

const PAGE_SIZE = 50;

function errorMessage(err: unknown, fallback: string): string {
  if (err instanceof ApiError) {
    const body = err.body as { error?: string } | null;
    return body?.error ?? `${fallback} (HTTP ${err.status})`;
  }
  if (err instanceof Error) return err.message;
  return fallback;
}

function StatusIcon({ status }: { status: CronLogEntry["status"] }) {
  switch (status) {
    case "success":
      return <CheckCircle2 className="h-4 w-4 text-basalt-success" aria-hidden="true" />;
    case "triggered":
      return <Clock className="h-4 w-4 text-basalt-info" aria-hidden="true" />;
    case "skipped":
      return <SkipForward className="h-4 w-4 text-basalt-warning" aria-hidden="true" />;
    case "failed":
      return <XCircle className="h-4 w-4 text-basalt-danger" aria-hidden="true" />;
  }
}

function StatusBadge({ status }: { status: CronLogEntry["status"] }) {
  switch (status) {
    case "success":
      return (
        <Badge tone="success" dot>
          Success
        </Badge>
      );
    case "triggered":
      return (
        <Badge tone="info" dot>
          Triggered
        </Badge>
      );
    case "skipped":
      return (
        <Badge tone="warning" dot>
          Skipped
        </Badge>
      );
    case "failed":
      return (
        <Badge tone="danger" dot>
          Failed
        </Badge>
      );
  }
}

function CronLogDetail({ log }: { log: CronLogEntry }) {
  return (
    <div className="w-0 min-w-full bg-basalt-card p-basalt-card text-basalt-base">
      <div className="grid grid-cols-1 gap-basalt-layout-sm md:grid-cols-2">
        {log.response_code !== null && (
          <div className="min-w-0">
            <span className="mb-basalt-space-sm block text-basalt-sm text-basalt-muted-foreground">
              Response Code
            </span>
            <span className="font-mono text-basalt-sm text-basalt-foreground">
              {log.response_code}
            </span>
          </div>
        )}

        {log.duration_ms !== null && (
          <div className="min-w-0">
            <span className="mb-basalt-space-sm block text-basalt-sm text-basalt-muted-foreground">
              Duration
            </span>
            <span className="font-mono text-basalt-sm text-basalt-foreground">
              {log.duration_ms}ms
            </span>
          </div>
        )}

        {log.error && (
          <div className="min-w-0 md:col-span-2">
            <span className="mb-basalt-space-sm block text-basalt-sm text-basalt-muted-foreground">
              Error
            </span>
            <span className="break-all text-basalt-sm text-basalt-danger">{log.error}</span>
          </div>
        )}

        <div className="min-w-0">
          <span className="mb-basalt-space-sm block text-basalt-sm text-basalt-muted-foreground">
            Log ID
          </span>
          <span className="break-all font-mono text-basalt-sm text-basalt-muted-foreground">
            {log.id}
          </span>
        </div>

        <div className="min-w-0">
          <span className="mb-basalt-space-sm block text-basalt-sm text-basalt-muted-foreground">
            Project ID
          </span>
          <span className="break-all font-mono text-basalt-sm text-basalt-muted-foreground">
            {log.project_id}
          </span>
        </div>
      </div>
    </div>
  );
}

export function CronLogsPage() {
  const [data, setData] = useState<PaginatedCronLogs | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [projects, setProjects] = useState<ProjectInfo[]>([]);

  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [projectFilter, setProjectFilter] = useState<string>("all");

  const [page, setPage] = useState(1);

  const [expandedId, setExpandedId] = useState<string | null>(null);

  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    async function loadProjects() {
      try {
        const res = await apiFetch("/api/projects");
        const list = (await res.json()) as ProjectInfo[];
        setProjects(list);
      } catch {
        // Non-critical
      }
    }
    void loadProjects();
  }, []);

  const fetchLogs = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const params = new URLSearchParams();
      params.set("page", String(page));
      params.set("pageSize", String(PAGE_SIZE));
      if (statusFilter !== "all") params.set("status", statusFilter);
      if (projectFilter !== "all") params.set("projectId", projectFilter);

      const res = await apiFetch(`/api/logs/cron?${params.toString()}`);
      const result = (await res.json()) as PaginatedCronLogs;
      setData(result);
    } catch (err) {
      const msg = errorMessage(err, "Failed to fetch cron logs");
      setError(msg);
      toast.danger(msg);
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, projectFilter]);

  useEffect(() => {
    void fetchLogs();
  }, [fetchLogs]);

  function handleFilterChange(type: "status" | "project", value: string) {
    if (type === "status") setStatusFilter(value);
    else setProjectFilter(value);
    setPage(1);
  }

  function clearFilters() {
    setStatusFilter("all");
    setProjectFilter("all");
    setPage(1);
  }

  const hasFilters = statusFilter !== "all" || projectFilter !== "all";

  async function handleClearLogs() {
    const filterDesc: string[] = [];
    if (projectFilter !== "all") {
      const proj = projects.find((p) => p.id === projectFilter);
      filterDesc.push(proj?.name ?? projectFilter);
    }
    if (statusFilter !== "all") filterDesc.push(statusFilter);

    const desc = filterDesc.length > 0 ? `${filterDesc.join(", ")} cron logs` : "all cron logs";

    if (!confirm(`Delete ${desc}? This action cannot be undone.`)) return;

    try {
      setDeleting(true);
      const params = new URLSearchParams();
      if (projectFilter !== "all") params.set("projectId", projectFilter);
      if (statusFilter !== "all") params.set("status", statusFilter);

      await apiFetch(`/api/logs/cron?${params.toString()}`, {
        method: "DELETE",
      });
      toast.success("Cron logs cleared");
      setPage(1);
      await fetchLogs();
    } catch (err) {
      toast.danger(errorMessage(err, "Failed to delete cron logs"));
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="relative flex flex-col gap-basalt-layout md:gap-basalt-layout-lg">
      <PageHeader
        title="Cron Logs"
        description={data ? `${data.total} log${data.total !== 1 ? "s" : ""} total` : "Loading..."}
        actions={
          data && data.total > 0 ? (
            <Button
              variant="destructive"
              size="sm"
              icon={<Trash2 aria-hidden="true" />}
              loading={deleting}
              disabled={loading}
              onClick={() => void handleClearLogs()}
            >
              Clear
            </Button>
          ) : null
        }
      />

      <div className="flex flex-wrap items-center gap-basalt-space-lg">
        <Select value={projectFilter} onValueChange={(v) => handleFilterChange("project", v)}>
          <SelectTrigger className="w-44">
            <SelectValue placeholder="All Projects" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Projects</SelectItem>
            {projects.map((p) => (
              <SelectItem key={p.id} value={p.id}>
                {p.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={statusFilter} onValueChange={(v) => handleFilterChange("status", v)}>
          <SelectTrigger className="w-36">
            <SelectValue placeholder="All Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="triggered">Triggered</SelectItem>
            <SelectItem value="success">Success</SelectItem>
            <SelectItem value="skipped">Skipped</SelectItem>
            <SelectItem value="failed">Failed</SelectItem>
          </SelectContent>
        </Select>

        {hasFilters && (
          <Button variant="ghost" size="sm" icon={<X aria-hidden="true" />} onClick={clearFilters}>
            Clear filters
          </Button>
        )}
      </div>

      {loading && !data ? (
        <CronLogsListSkeleton />
      ) : error && !data ? (
        <Banner
          tone="danger"
          title="Failed to load cron logs"
          description={error}
          action={<Banner.Action onClick={() => void fetchLogs()}>Retry</Banner.Action>}
        />
      ) : data && data.items.length === 0 ? (
        <LayerCard>
          <LayerCard.Empty
            icon={<Timer className="h-8 w-8" />}
            title={hasFilters ? "No cron logs match your filters" : "No cron logs yet"}
            description={
              hasFilters
                ? "Try adjusting your filters."
                : "Cron logs will appear when auto-backup triggers run."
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
                      <span className="sr-only">Expand</span>
                    </TableHead>
                    <TableHead className="hidden md:table-cell">Status</TableHead>
                    <TableHead>Project</TableHead>
                    <TableHead className="hidden md:table-cell" textAlign="end">
                      Response
                    </TableHead>
                    <TableHead className="hidden md:table-cell" textAlign="end">
                      Duration
                    </TableHead>
                    <TableHead className="hidden md:table-cell">Date</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.items.map((log) => {
                    const isExpanded = expandedId === log.id;
                    const toggle = () => setExpandedId(isExpanded ? null : log.id);
                    return (
                      <Fragment key={log.id}>
                        <TableRow
                          variant={isExpanded ? "selected" : "default"}
                          className={
                            !isExpanded && log.status === "failed"
                              ? "cursor-pointer bg-basalt-danger-tint/40"
                              : "cursor-pointer"
                          }
                          onClick={toggle}
                        >
                          <TableCell className="w-10">
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              aria-expanded={isExpanded}
                              aria-label={
                                isExpanded ? "Collapse log details" : "Expand log details"
                              }
                              onClick={(e) => {
                                e.stopPropagation();
                                toggle();
                              }}
                            >
                              {isExpanded ? (
                                <ChevronDown aria-hidden="true" />
                              ) : (
                                <ChevronRight aria-hidden="true" />
                              )}
                            </Button>
                          </TableCell>
                          <TableCell className="hidden md:table-cell">
                            <div className="flex items-center gap-basalt-space-lg">
                              <StatusIcon status={log.status} />
                              <StatusBadge status={log.status} />
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-basalt-space-lg">
                                <span className="md:hidden">
                                  <StatusIcon status={log.status} />
                                </span>
                                <span className="truncate font-medium text-basalt-foreground">
                                  {log.project_name ?? "Unknown"}
                                </span>
                                <span className="md:hidden">
                                  <StatusBadge status={log.status} />
                                </span>
                              </div>
                              <div className="mt-basalt-space-sm flex flex-wrap items-center gap-x-basalt-layout-sm gap-y-basalt-space-sm text-basalt-sm text-basalt-muted-foreground md:hidden">
                                <span className="font-mono">{log.response_code ?? "—"}</span>
                                <span>
                                  {log.duration_ms !== null ? `${log.duration_ms}ms` : "—"}
                                </span>
                                <span>{formatLogDate(log.triggered_at)}</span>
                              </div>
                              {log.error && (
                                <span className="mt-basalt-space-sm block truncate text-basalt-sm text-basalt-danger">
                                  {log.error.length > 60
                                    ? `${log.error.slice(0, 60)}...`
                                    : log.error}
                                </span>
                              )}
                            </div>
                          </TableCell>
                          <TableCell
                            className="hidden font-mono text-basalt-muted-foreground md:table-cell"
                            textAlign="end"
                          >
                            {log.response_code ?? "—"}
                          </TableCell>
                          <TableCell
                            className="hidden tabular-nums text-basalt-muted-foreground md:table-cell"
                            textAlign="end"
                          >
                            {log.duration_ms !== null ? `${log.duration_ms}ms` : "—"}
                          </TableCell>
                          <TableCell className="hidden whitespace-nowrap text-basalt-muted-foreground md:table-cell">
                            {formatLogDate(log.triggered_at)}
                          </TableCell>
                        </TableRow>
                        {isExpanded && (
                          <TableRow>
                            <TableCell colSpan={6} className="p-0">
                              <CronLogDetail log={log} />
                            </TableCell>
                          </TableRow>
                        )}
                      </Fragment>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          </LayerCard>

          {data.totalPages > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-basalt-layout pt-basalt-space-lg">
              <span className="text-basalt-sm text-basalt-muted-foreground">
                Page {data.page} of {data.totalPages}
                {" · "}
                {data.total} log{data.total !== 1 ? "s" : ""}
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
    </div>
  );
}

function CronLogsListSkeleton() {
  return (
    <LayerCard>
      <LayerCard.Body className="flex flex-col gap-basalt-layout-sm">
        {Array.from({ length: 10 }).map((_, i) => (
          <div
            key={i}
            className="flex items-center justify-between gap-basalt-layout border-b border-basalt-border pb-basalt-layout-sm last:border-b-0 last:pb-0"
          >
            <div className="flex min-w-0 flex-1 items-center gap-basalt-layout-sm">
              <Skeleton className="h-7 w-7 shrink-0" />
              <Skeleton className="hidden h-5 w-20 shrink-0 rounded-basalt-full md:block" />
              <div className="flex min-w-0 flex-1 flex-col gap-basalt-space-sm">
                <div className="flex flex-wrap items-center gap-basalt-space-lg">
                  <Skeleton className="h-4 w-28" />
                  <Skeleton className="h-5 w-16 rounded-basalt-full md:hidden" />
                </div>
                <div className="flex flex-wrap items-center gap-basalt-layout-sm md:hidden">
                  <Skeleton className="h-3 w-12" />
                  <Skeleton className="h-3 w-14" />
                  <Skeleton className="h-3 w-24" />
                </div>
              </div>
            </div>
            <div className="hidden items-center gap-basalt-layout-sm md:flex">
              <Skeleton className="h-3 w-16" />
              <Skeleton className="h-3 w-16" />
              <Skeleton className="h-3 w-32" />
            </div>
          </div>
        ))}
      </LayerCard.Body>
    </LayerCard>
  );
}
