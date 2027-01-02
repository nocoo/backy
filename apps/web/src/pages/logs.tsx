import { Fragment, useEffect, useState, useCallback } from "react";
import {
  ScrollText,
  Loader2,
  ChevronDown,
  ChevronRight,
  X,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Trash2,
  MapPin,
  Wifi,
} from "@nocoo/basalt/icons";
import { toast } from "@nocoo/basalt/components/toast";
import { apiFetch, ApiError } from "@/lib/api";
import { formatLogDate } from "@/lib/pagination";
import { Badge } from "@nocoo/basalt/components/badge";
import { Banner } from "@nocoo/basalt/components/banner";
import { Button } from "@nocoo/basalt/components/button";
import { CodeBlock } from "@nocoo/basalt/components/code";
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
import { TagBadge, type TagColor } from "@nocoo/basalt/components/tag-badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@nocoo/basalt/components/select";

interface WebhookLogEntry {
  id: string;
  project_id: string | null;
  project_name: string | null;
  method: string;
  path: string;
  status_code: number;
  client_ip: string | null;
  user_agent: string | null;
  error_code: string | null;
  error_message: string | null;
  duration_ms: number | null;
  metadata: string | null;
  created_at: string;
}

interface PaginatedLogs {
  items: WebhookLogEntry[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

interface ProjectInfo {
  id: string;
  name: string;
}

interface IpInfoLocation {
  country: string;
  province: string;
  city: string;
  isp: string;
}

interface IpInfo {
  ip: string;
  location: IpInfoLocation;
}

const PAGE_SIZE = 50;

const EXCLUDED_PROJECT_NAMES = ["backy-test"];
const EXCLUDED_CLIENT_IPS = ["::1"];

const METHOD_TAG_COLORS: Record<string, TagColor> = {
  GET: "blue",
  POST: "success",
  HEAD: "violet",
};

const errorCodeLabels: Record<string, string> = {
  auth_missing: "Auth Missing",
  auth_invalid: "Auth Invalid",
  ip_blocked: "IP Blocked",
  file_missing: "File Missing",
  file_empty: "File Empty",
  file_too_large: "File Too Large",
  file_type_invalid: "Invalid Type",
  env_invalid: "Invalid Env",
  upload_failed: "Upload Failed",
  db_failed: "DB Failed",
  internal_error: "Internal Error",
};

function errorMessage(err: unknown, fallback: string): string {
  if (err instanceof ApiError) {
    const body = err.body as { error?: string } | null;
    return body?.error ?? `${fallback} (HTTP ${err.status})`;
  }
  if (err instanceof Error) return err.message;
  return fallback;
}

function StatusIcon({ code }: { code: number }) {
  if (code < 300)
    return <CheckCircle2 className="h-4 w-4 text-basalt-success" aria-hidden="true" />;
  if (code < 400)
    return <AlertTriangle className="h-4 w-4 text-basalt-warning" aria-hidden="true" />;
  return <XCircle className="h-4 w-4 text-basalt-danger" aria-hidden="true" />;
}

function StatusBadge({ code }: { code: number }) {
  if (code < 300) return <Badge tone="success">{code}</Badge>;
  if (code < 400) return <Badge tone="warning">{code}</Badge>;
  return <Badge tone="danger">{code}</Badge>;
}

function MethodBadge({ method }: { method: string }) {
  return <TagBadge name={method} color={METHOD_TAG_COLORS[method] ?? "slate"} size="sm" />;
}

function LogDetail({ log }: { log: WebhookLogEntry }) {
  const [ipInfo, setIpInfo] = useState<IpInfo | null>(null);
  const [ipLoading, setIpLoading] = useState(false);

  useEffect(() => {
    if (!log.client_ip || ipInfo || ipLoading) return;

    const clientIp = log.client_ip;
    async function fetchIpInfo() {
      try {
        setIpLoading(true);
        const res = await apiFetch(`/api/ip-info?ip=${encodeURIComponent(clientIp)}`);
        const data = (await res.json()) as IpInfo;
        setIpInfo(data);
      } catch {
        // Non-critical
      } finally {
        setIpLoading(false);
      }
    }

    void fetchIpInfo();
  }, [log.client_ip, ipInfo, ipLoading]);

  const locationParts = ipInfo?.location
    ? [ipInfo.location.city, ipInfo.location.province, ipInfo.location.country].filter(
        (s) => s && s !== "0",
      )
    : [];

  const isp = ipInfo?.location?.isp && ipInfo.location.isp !== "0" ? ipInfo.location.isp : null;

  return (
    <div className="w-0 min-w-full bg-basalt-card p-basalt-card text-basalt-base">
      <div className="grid grid-cols-1 gap-basalt-layout-sm md:grid-cols-2">
        <div className="min-w-0">
          <span className="mb-basalt-space-sm block text-basalt-sm text-basalt-muted-foreground">
            Client IP
          </span>
          <span className="font-mono text-basalt-sm text-basalt-foreground">
            {log.client_ip ?? "—"}
          </span>
          {ipLoading && (
            <div className="mt-basalt-space-sm flex items-center gap-basalt-space-lg text-basalt-muted-foreground">
              <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
              <span className="text-basalt-sm">Loading IP info...</span>
            </div>
          )}
          {!ipLoading && (locationParts.length > 0 || isp) && (
            <div className="mt-basalt-space-lg flex flex-col gap-basalt-space-sm border-t border-basalt-border pt-basalt-space-lg">
              {locationParts.length > 0 && (
                <div className="flex items-center gap-basalt-space-lg">
                  <MapPin
                    className="h-3 w-3 shrink-0 text-basalt-muted-foreground"
                    aria-hidden="true"
                  />
                  <span className="text-basalt-sm text-basalt-muted-foreground">
                    {locationParts.join(", ")}
                  </span>
                </div>
              )}
              {isp && (
                <div className="flex items-center gap-basalt-space-lg">
                  <Wifi
                    className="h-3 w-3 shrink-0 text-basalt-muted-foreground"
                    aria-hidden="true"
                  />
                  <span className="text-basalt-sm text-basalt-muted-foreground">{isp}</span>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="min-w-0">
          <span className="mb-basalt-space-sm block text-basalt-sm text-basalt-muted-foreground">
            User Agent
          </span>
          <span className="break-all font-mono text-basalt-sm text-basalt-foreground">
            {log.user_agent ?? "—"}
          </span>
        </div>

        <div className="min-w-0">
          <span className="mb-basalt-space-sm block text-basalt-sm text-basalt-muted-foreground">
            Path
          </span>
          <span className="break-all font-mono text-basalt-sm text-basalt-foreground">
            {log.path}
          </span>
        </div>

        {log.error_message && (
          <div className="min-w-0">
            <span className="mb-basalt-space-sm block text-basalt-sm text-basalt-muted-foreground">
              Error
            </span>
            <span className="break-words text-basalt-sm text-basalt-danger">
              {log.error_message}
            </span>
          </div>
        )}

        {log.metadata && (
          <div className="min-w-0 md:col-span-2">
            <span className="mb-basalt-space-sm block text-basalt-sm text-basalt-muted-foreground">
              Metadata
            </span>
            <CodeBlock copyable>{JSON.stringify(JSON.parse(log.metadata), null, 2)}</CodeBlock>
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

        {log.project_id && (
          <div className="min-w-0">
            <span className="mb-basalt-space-sm block text-basalt-sm text-basalt-muted-foreground">
              Project ID
            </span>
            <span className="break-all font-mono text-basalt-sm text-basalt-muted-foreground">
              {log.project_id}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

export function LogsPage() {
  const [data, setData] = useState<PaginatedLogs | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [projects, setProjects] = useState<ProjectInfo[]>([]);

  const [methodFilter, setMethodFilter] = useState<string>("all");
  const [successFilter, setSuccessFilter] = useState<string>("all");
  const [projectFilter, setProjectFilter] = useState<string>("all");

  const [excludedProjectIds, setExcludedProjectIds] = useState<string[]>([]);

  const [page, setPage] = useState(1);

  const [expandedId, setExpandedId] = useState<string | null>(null);

  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    async function loadProjects() {
      try {
        const res = await apiFetch("/api/projects");
        const list = (await res.json()) as ProjectInfo[];
        setProjects(list);
        const ids = list.filter((p) => EXCLUDED_PROJECT_NAMES.includes(p.name)).map((p) => p.id);
        setExcludedProjectIds(ids);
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
      if (methodFilter !== "all") params.set("method", methodFilter);
      if (successFilter === "success") params.set("success", "true");
      else if (successFilter === "failure") params.set("success", "false");

      if (projectFilter === "exclude-test" && excludedProjectIds.length > 0) {
        params.set("excludeProjectIds", excludedProjectIds.join(","));
      } else if (projectFilter !== "all" && projectFilter !== "exclude-test") {
        params.set("projectId", projectFilter);
      }

      if (projectFilter === "exclude-test") {
        params.set("excludeClientIps", EXCLUDED_CLIENT_IPS.join(","));
      }

      const res = await apiFetch(`/api/logs/webhook?${params.toString()}`);
      const result = (await res.json()) as PaginatedLogs;
      setData(result);
    } catch (err) {
      const msg = errorMessage(err, "Failed to fetch logs");
      setError(msg);
      toast.danger(msg);
    } finally {
      setLoading(false);
    }
  }, [page, methodFilter, successFilter, projectFilter, excludedProjectIds]);

  useEffect(() => {
    void fetchLogs();
  }, [fetchLogs]);

  function handleFilterChange(type: "method" | "success" | "project", value: string) {
    if (type === "method") setMethodFilter(value);
    else if (type === "success") setSuccessFilter(value);
    else setProjectFilter(value);
    setPage(1);
  }

  function clearFilters() {
    setMethodFilter("all");
    setSuccessFilter("all");
    setProjectFilter("all");
    setPage(1);
  }

  const hasFilters = methodFilter !== "all" || successFilter !== "all" || projectFilter !== "all";

  async function handleClearLogs() {
    const filterDesc: string[] = [];
    if (projectFilter !== "all" && projectFilter !== "exclude-test") {
      const proj = projects.find((p) => p.id === projectFilter);
      filterDesc.push(proj?.name ?? projectFilter);
    }
    if (methodFilter !== "all") filterDesc.push(methodFilter);
    if (successFilter === "success") filterDesc.push("successful");
    else if (successFilter === "failure") filterDesc.push("failed");

    const desc = filterDesc.length > 0 ? `${filterDesc.join(", ")} logs` : "all visible logs";

    if (!confirm(`Delete ${desc}? This action cannot be undone.`)) return;

    try {
      setDeleting(true);
      const body: Record<string, unknown> = {};
      if (projectFilter !== "all" && projectFilter !== "exclude-test") {
        body.projectId = projectFilter;
      }
      if (methodFilter !== "all") body.method = methodFilter;
      if (successFilter === "success") body.success = true;
      else if (successFilter === "failure") body.success = false;

      await apiFetch("/api/logs/webhook", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      toast.success("Logs cleared");
      setPage(1);
      await fetchLogs();
    } catch (err) {
      toast.danger(errorMessage(err, "Failed to delete logs"));
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="relative flex flex-col gap-basalt-layout md:gap-basalt-layout-lg">
      <PageHeader
        title="Webhook Logs"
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
            <SelectItem value="exclude-test">Exclude Test Traffic</SelectItem>
            {projects.map((p) => (
              <SelectItem key={p.id} value={p.id}>
                {p.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={methodFilter} onValueChange={(v) => handleFilterChange("method", v)}>
          <SelectTrigger className="w-36">
            <SelectValue placeholder="All Methods" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Methods</SelectItem>
            <SelectItem value="HEAD">HEAD</SelectItem>
            <SelectItem value="GET">GET</SelectItem>
            <SelectItem value="POST">POST</SelectItem>
          </SelectContent>
        </Select>

        <Select value={successFilter} onValueChange={(v) => handleFilterChange("success", v)}>
          <SelectTrigger className="w-36">
            <SelectValue placeholder="All Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="success">Success</SelectItem>
            <SelectItem value="failure">Failure</SelectItem>
          </SelectContent>
        </Select>

        {hasFilters && (
          <Button variant="ghost" size="sm" icon={<X aria-hidden="true" />} onClick={clearFilters}>
            Clear filters
          </Button>
        )}
      </div>

      {loading && !data ? (
        <LogsListSkeleton />
      ) : error && !data ? (
        <Banner
          tone="danger"
          title="Failed to load webhook logs"
          description={error}
          action={<Banner.Action onClick={() => void fetchLogs()}>Retry</Banner.Action>}
        />
      ) : data && data.items.length === 0 ? (
        <LayerCard>
          <LayerCard.Empty
            icon={<ScrollText className="h-8 w-8" />}
            title={hasFilters ? "No logs match your filters" : "No webhook logs yet"}
            description={
              hasFilters
                ? "Try adjusting your filters."
                : "Logs will appear when webhook requests are received."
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
                    <TableHead>Status</TableHead>
                    <TableHead>Method</TableHead>
                    <TableHead>Project / Path</TableHead>
                    <TableHead className="hidden md:table-cell">IP</TableHead>
                    <TableHead className="hidden md:table-cell" textAlign="end">
                      Duration
                    </TableHead>
                    <TableHead className="hidden sm:table-cell">Date</TableHead>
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
                            !isExpanded && log.status_code >= 400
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
                          <TableCell>
                            <div className="flex items-center gap-basalt-space-lg">
                              <StatusIcon code={log.status_code} />
                              <StatusBadge code={log.status_code} />
                            </div>
                          </TableCell>
                          <TableCell>
                            <MethodBadge method={log.method} />
                          </TableCell>
                          <TableCell>
                            <div className="min-w-0">
                              <div className="max-w-36 truncate font-medium text-basalt-foreground sm:max-w-none">
                                {log.project_name ?? "Unknown"}
                              </div>
                              {log.error_code && (
                                <span className="text-basalt-sm text-basalt-danger">
                                  {errorCodeLabels[log.error_code] ?? log.error_code}
                                </span>
                              )}
                            </div>
                          </TableCell>
                          <TableCell className="hidden font-mono text-basalt-muted-foreground md:table-cell">
                            {log.client_ip ?? "—"}
                          </TableCell>
                          <TableCell
                            className="hidden tabular-nums text-basalt-muted-foreground md:table-cell"
                            textAlign="end"
                          >
                            {log.duration_ms !== null ? `${log.duration_ms}ms` : "—"}
                          </TableCell>
                          <TableCell className="hidden whitespace-nowrap text-basalt-muted-foreground sm:table-cell">
                            {formatLogDate(log.created_at)}
                          </TableCell>
                        </TableRow>
                        {isExpanded && (
                          <TableRow>
                            <TableCell colSpan={7} className="p-0">
                              <LogDetail log={log} />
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

function LogsListSkeleton() {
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
              <div className="flex min-w-0 flex-1 flex-col gap-basalt-space-sm">
                <div className="flex flex-wrap items-center gap-basalt-space-lg">
                  <Skeleton className="h-4 w-20" />
                  <Skeleton className="h-5 w-12 rounded-basalt-full" />
                  <Skeleton className="h-5 w-16 rounded-basalt-full" />
                </div>
                <div className="flex flex-wrap items-center gap-basalt-layout-sm">
                  <Skeleton className="h-3 w-24" />
                  <Skeleton className="h-3 w-32" />
                </div>
              </div>
            </div>
            <div className="hidden items-center gap-basalt-layout md:flex">
              <Skeleton className="h-3 w-28" />
              <Skeleton className="h-3 w-16" />
            </div>
          </div>
        ))}
      </LayerCard.Body>
    </LayerCard>
  );
}
