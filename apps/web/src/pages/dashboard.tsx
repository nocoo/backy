import { Link } from "react-router";
import useSWR from "swr";
import { Archive } from "@nocoo/basalt/icons";
import { swrFetcher } from "@/lib/api";
import { formatBytes, formatDate } from "@/lib/format";
import { Badge } from "@nocoo/basalt/components/badge";
import { LayerCard } from "@nocoo/basalt/components/layer-card";
import { PageHeader } from "@nocoo/basalt/components/page-header";
import { Skeleton } from "@nocoo/basalt/components/skeleton";
import { StatCard, StatGrid } from "@nocoo/basalt/components/stat-card";
import { BackupsByProjectChart, StorageByProjectChart } from "@/components/charts/project-charts";
import { DailyBackupsChart } from "@/components/charts/activity-chart";
import { CronActivityChart, type DailyCronStat } from "@/components/charts/cron-chart";

interface Stats {
  totalProjects: number;
  totalBackups: number;
  totalStorageBytes: number;
}

interface RecentBackup {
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

interface ProjectStat {
  project_id: string;
  project_name: string;
  backup_count: number;
  total_size: number;
  latest_backup: string | null;
}

interface DailyBackup {
  date: string;
  count: number;
}

interface ChartData {
  projectStats: ProjectStat[];
  dailyBackups: DailyBackup[];
  cronStats: DailyCronStat[];
}

interface BackupsListResponse {
  items: RecentBackup[];
}

export function DashboardPage() {
  const stats = useSWR<Stats>("/api/stats/totals", swrFetcher);
  const backups = useSWR<BackupsListResponse>("/api/backups?pageSize=5", swrFetcher);
  const charts = useSWR<ChartData>("/api/stats/charts", swrFetcher);

  const loading = stats.isLoading || backups.isLoading || charts.isLoading;
  const recentBackups = backups.data?.items ?? [];

  return (
    <div className="flex flex-col gap-basalt-layout-lg">
      <PageHeader title="Dashboard" description="Overview of your backup activity" />

      {loading ? (
        <DashboardSkeleton />
      ) : (
        <>
          <StatGrid columns={3}>
            <StatCard title="Total Projects" value={stats.data?.totalProjects ?? 0} />
            <StatCard title="Total Backups" value={stats.data?.totalBackups ?? 0} />
            <StatCard
              title="Storage Used"
              value={formatBytes(stats.data?.totalStorageBytes ?? 0)}
            />
          </StatGrid>

          <div className="grid grid-cols-1 gap-basalt-layout lg:grid-cols-2">
            <BackupsByProjectChart data={charts.data?.projectStats ?? []} />
            <StorageByProjectChart data={charts.data?.projectStats ?? []} />
          </div>

          <div className="grid grid-cols-1 gap-basalt-layout lg:grid-cols-2">
            <DailyBackupsChart data={charts.data?.dailyBackups ?? []} />
            <CronActivityChart data={charts.data?.cronStats ?? []} />
          </div>

          <LayerCard>
            <LayerCard.Header>
              <LayerCard.Title asChild>
                <h2>Recent Backups</h2>
              </LayerCard.Title>
            </LayerCard.Header>
            {recentBackups.length === 0 ? (
              <LayerCard.Empty
                icon={<Archive className="h-8 w-8" />}
                title="No backups yet"
                description="Create a project and configure your AI agent to start sending backups."
              />
            ) : (
              <LayerCard.Body className="flex flex-col gap-basalt-space-lg">
                {recentBackups.map((backup) => (
                  <Link
                    key={backup.id}
                    to={`/projects/${backup.project_id}`}
                    className="flex items-center justify-between gap-basalt-layout-sm rounded-basalt-md border border-basalt-border bg-basalt-card px-basalt-card py-basalt-card-sm transition-colors hover:bg-basalt-hover"
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-basalt-layout-sm">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-basalt-md bg-basalt-primary/10 text-basalt-primary">
                        <Archive className="h-4 w-4" aria-hidden="true" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-basalt-space-lg">
                          <span className="truncate text-basalt-base font-medium text-basalt-foreground">
                            {backup.project_name}
                          </span>
                          {backup.environment && <Badge tone="neutral">{backup.environment}</Badge>}
                          {backup.tag && <Badge variant="outline">{backup.tag}</Badge>}
                        </div>
                        <span className="text-basalt-sm text-basalt-muted-foreground">
                          {formatDate(backup.created_at)}
                        </span>
                      </div>
                    </div>
                    <span className="shrink-0 text-basalt-sm text-basalt-muted-foreground">
                      {formatBytes(backup.file_size)}
                    </span>
                  </Link>
                ))}
              </LayerCard.Body>
            )}
          </LayerCard>
        </>
      )}
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <>
      <StatGrid columns={3}>
        <StatCard title="Total Projects" loading />
        <StatCard title="Total Backups" loading />
        <StatCard title="Storage Used" loading />
      </StatGrid>
      <div className="grid grid-cols-1 gap-basalt-layout lg:grid-cols-2">
        {Array.from({ length: 2 }).map((_, i) => (
          <LayerCard key={i} className="min-w-0">
            <LayerCard.Body className="flex flex-col gap-basalt-space-lg">
              <Skeleton className="h-4 w-full max-w-32" />
              <Skeleton className="h-3 w-full max-w-48" />
              <Skeleton className="h-basalt-56 w-full" />
            </LayerCard.Body>
          </LayerCard>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-basalt-layout lg:grid-cols-2">
        {Array.from({ length: 2 }).map((_, i) => (
          <LayerCard key={i} className="min-w-0">
            <LayerCard.Body className="flex flex-col gap-basalt-space-lg">
              <Skeleton className="h-4 w-full max-w-32" />
              <Skeleton className="h-3 w-full max-w-48" />
              <Skeleton className="h-basalt-56 w-full" />
            </LayerCard.Body>
          </LayerCard>
        ))}
      </div>
      <LayerCard>
        <LayerCard.Header>
          <Skeleton className="h-4 w-32" />
        </LayerCard.Header>
        <LayerCard.Body className="flex flex-col gap-basalt-space-lg">
          {Array.from({ length: 3 }).map((_, i) => (
            <div
              key={i}
              className="flex items-center gap-basalt-layout-sm rounded-basalt-md border border-basalt-border bg-basalt-card px-basalt-card py-basalt-card-sm"
            >
              <Skeleton className="h-8 w-8 shrink-0" />
              <div className="flex min-w-0 flex-1 flex-col gap-basalt-space-sm">
                <Skeleton className="h-4 w-full max-w-32" />
                <Skeleton className="h-3 w-full max-w-24" />
              </div>
              <Skeleton className="h-3 w-12 shrink-0" />
            </div>
          ))}
        </LayerCard.Body>
      </LayerCard>
    </>
  );
}
