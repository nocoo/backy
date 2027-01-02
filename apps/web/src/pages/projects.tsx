import { useMemo, createElement } from "react";
import useSWR from "swr";
import { Link, useNavigate } from "react-router";
import { Plus, FolderKanban, Folder } from "@nocoo/basalt/icons";
import { swrFetcher } from "@/lib/api";
import { Banner } from "@nocoo/basalt/components/banner";
import { Button } from "@nocoo/basalt/components/button";
import { LayerCard } from "@nocoo/basalt/components/layer-card";
import { PageHeader } from "@nocoo/basalt/components/page-header";
import { Skeleton } from "@nocoo/basalt/components/skeleton";
import { CategoryManagement } from "@/components/category-management";
import { getCategoryIcon } from "@/lib/category-icons";

interface Project {
  id: string;
  name: string;
  description: string | null;
  category_id: string | null;
  created_at: string;
  updated_at: string;
}

interface Category {
  id: string;
  name: string;
  color: string;
  icon: string;
  sort_order: number;
}

interface CategoryGroup {
  category: Category | null;
  projects: Project[];
}

export function ProjectsPage() {
  const navigate = useNavigate();
  const projectsSwr = useSWR<Project[]>("/api/projects", swrFetcher);
  const categoriesSwr = useSWR<Category[]>("/api/categories", swrFetcher);

  const loading = projectsSwr.isLoading || categoriesSwr.isLoading;
  const error = projectsSwr.error
    ? projectsSwr.error instanceof Error
      ? projectsSwr.error.message
      : "Failed to load projects"
    : null;

  const projects = useMemo(() => projectsSwr.data ?? [], [projectsSwr.data]);
  const categories = useMemo(() => categoriesSwr.data ?? [], [categoriesSwr.data]);

  const refresh = () => {
    void projectsSwr.mutate();
    void categoriesSwr.mutate();
  };

  const groups = useMemo((): CategoryGroup[] => {
    if (categories.length === 0) {
      return projects.length > 0 ? [{ category: null, projects }] : [];
    }

    const categoryMap = new Map<string, Category>();
    for (const cat of categories) {
      categoryMap.set(cat.id, cat);
    }

    const grouped = new Map<string | null, Project[]>();

    for (const project of projects) {
      const key =
        project.category_id && categoryMap.has(project.category_id) ? project.category_id : null;
      const list = grouped.get(key);
      if (list) {
        list.push(project);
      } else {
        grouped.set(key, [project]);
      }
    }

    const result: CategoryGroup[] = [];

    for (const cat of categories) {
      const catProjects = grouped.get(cat.id);
      if (catProjects && catProjects.length > 0) {
        result.push({ category: cat, projects: catProjects });
      }
    }

    const uncategorized = grouped.get(null);
    if (uncategorized && uncategorized.length > 0) {
      result.push({ category: null, projects: uncategorized });
    }

    return result;
  }, [projects, categories]);

  return (
    <div className="flex flex-col gap-basalt-layout-lg">
      <PageHeader
        title="Projects"
        description="Manage your backup projects and webhook tokens"
        actions={
          <>
            <CategoryManagement onCategoriesChanged={refresh} />
            <Button
              onClick={() => navigate("/projects/new")}
              size="sm"
              icon={<Plus aria-hidden="true" />}
            >
              New Project
            </Button>
          </>
        }
      />

      {loading ? (
        <ProjectsListSkeleton />
      ) : error ? (
        <Banner
          tone="danger"
          title="Failed to load projects"
          description={error}
          action={<Banner.Action onClick={() => void projectsSwr.mutate()}>Retry</Banner.Action>}
        />
      ) : projects.length === 0 ? (
        <LayerCard>
          <LayerCard.Empty
            icon={<FolderKanban className="h-8 w-8" />}
            title="No projects yet"
            description="Create your first project to start receiving backups from AI agents."
            action={
              <Button
                size="sm"
                icon={<Plus aria-hidden="true" />}
                onClick={() => navigate("/projects/new")}
              >
                Create Project
              </Button>
            }
          />
        </LayerCard>
      ) : (
        <div className="flex flex-col gap-basalt-layout-lg">
          {groups.map((group) => {
            const key = group.category?.id ?? "__uncategorized__";
            return (
              <div key={key}>
                <CategorySection group={group} showHeader={categories.length > 0} />
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function CategorySection({ group, showHeader }: { group: CategoryGroup; showHeader: boolean }) {
  const { category, projects } = group;

  return (
    <div className="flex flex-col gap-basalt-space-lg">
      {showHeader && (
        <div className="flex items-center gap-basalt-space-lg px-basalt-space-sm">
          {category ? (
            <>
              {createElement(getCategoryIcon(category.icon), {
                className: "h-4 w-4",
                style: { color: category.color },
                "aria-hidden": true,
              })}
              <span className="text-basalt-base font-medium" style={{ color: category.color }}>
                {category.name}
              </span>
              <span className="text-basalt-sm text-basalt-muted-foreground">
                ({projects.length})
              </span>
            </>
          ) : (
            <>
              <Folder className="h-4 w-4 text-basalt-muted-foreground" aria-hidden="true" />
              <span className="text-basalt-base font-medium text-basalt-muted-foreground">
                Uncategorized
              </span>
              <span className="text-basalt-sm text-basalt-muted-foreground">
                ({projects.length})
              </span>
            </>
          )}
        </div>
      )}
      <div className="grid grid-cols-1 gap-basalt-space-lg">
        {projects.map((project) => (
          <ProjectCard key={project.id} project={project} categoryColor={category?.color} />
        ))}
      </div>
    </div>
  );
}

function ProjectCard({
  project,
  categoryColor,
}: {
  project: Project;
  categoryColor?: string | undefined;
}) {
  const createdAt = new Date(project.created_at).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });

  return (
    <LayerCard asChild>
      <Link
        to={`/projects/${project.id}`}
        className="group flex min-w-0 items-center justify-between gap-basalt-layout transition-colors hover:bg-basalt-hover"
      >
        <div className="flex min-w-0 flex-1 items-center gap-basalt-layout-sm">
          {categoryColor ? (
            <div
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-basalt-md"
              style={{
                backgroundColor: `${categoryColor}15`,
                color: categoryColor,
              }}
            >
              <FolderKanban className="h-4 w-4" aria-hidden="true" />
            </div>
          ) : (
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-basalt-md bg-basalt-primary/10 text-basalt-primary">
              <FolderKanban className="h-4 w-4" aria-hidden="true" />
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-basalt-base font-medium text-basalt-foreground">
              {project.name}
            </p>
            {project.description && (
              <p className="mt-basalt-space-sm truncate text-basalt-sm text-basalt-muted-foreground">
                {project.description}
              </p>
            )}
          </div>
        </div>
        <div className="shrink-0">
          <p className="text-basalt-sm text-basalt-muted-foreground">{createdAt}</p>
        </div>
      </Link>
    </LayerCard>
  );
}

function ProjectsListSkeleton() {
  return (
    <div className="flex flex-col gap-basalt-layout-lg">
      {Array.from({ length: 2 }).map((_, groupIdx) => (
        <div key={groupIdx} className="flex flex-col gap-basalt-space-lg">
          <div className="flex items-center gap-basalt-space-lg px-basalt-space-sm">
            <Skeleton className="h-4 w-4" />
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-3 w-8" />
          </div>
          <div className="grid grid-cols-1 gap-basalt-space-lg">
            {Array.from({ length: groupIdx === 0 ? 3 : 2 }).map((_, cardIdx) => (
              <LayerCard key={cardIdx} className="min-w-0">
                <div className="flex items-center justify-between gap-basalt-layout">
                  <div className="flex min-w-0 flex-1 items-center gap-basalt-layout-sm">
                    <Skeleton className="h-9 w-9 shrink-0" />
                    <div className="flex min-w-0 flex-1 flex-col gap-basalt-space-sm">
                      <Skeleton className="h-4 w-full max-w-32" />
                      <Skeleton className="h-3 w-full max-w-48" />
                    </div>
                  </div>
                  <Skeleton className="h-3 w-20 shrink-0" />
                </div>
              </LayerCard>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
