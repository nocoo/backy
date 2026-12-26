import * as React from "react";
import { ChevronDown, ChevronRight } from "@nocoo/basalt/icons";
import { Button } from "@nocoo/basalt/components/button";
import { LayerCard } from "@nocoo/basalt/components/layer-card";
import { cn } from "@/lib/utils";

function getTypeLabel(value: unknown): string {
  if (value === null) return "null";
  if (Array.isArray(value)) return `Array(${value.length})`;
  if (typeof value === "object") {
    return `Object(${Object.keys(value as Record<string, unknown>).length})`;
  }
  return typeof value;
}

function getValueColorClass(value: unknown): string {
  if (value === null) return "text-basalt-muted-foreground italic";
  if (typeof value === "string") return "text-basalt-success";
  if (typeof value === "number") return "text-basalt-info";
  if (typeof value === "boolean") return "text-basalt-warning";
  return "text-basalt-foreground";
}

function formatValue(value: unknown): string {
  if (value === null) return "null";
  if (typeof value === "string") {
    if (value.length > 200) return `"${value.slice(0, 200)}…"`;
    return `"${value}"`;
  }
  return String(value);
}

function isExpandable(value: unknown): value is Record<string, unknown> | unknown[] {
  return value !== null && typeof value === "object";
}

interface TreeNodeProps {
  label: string;
  value: unknown;
  depth: number;
  defaultExpanded?: boolean | undefined;
}

function TreeNode({ label, value, depth, defaultExpanded }: TreeNodeProps) {
  const [expanded, setExpanded] = React.useState(defaultExpanded ?? depth < 1);
  const expandable = isExpandable(value);

  const entries: [string, unknown][] = expandable
    ? Array.isArray(value)
      ? value.map((v, i) => [String(i), v])
      : Object.entries(value as Record<string, unknown>)
    : [];

  return (
    <div className="select-text">
      {expandable ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}
          className="w-full justify-start font-mono font-normal"
        >
          {expanded ? (
            <ChevronDown className="text-basalt-muted-foreground" aria-hidden="true" />
          ) : (
            <ChevronRight className="text-basalt-muted-foreground" aria-hidden="true" />
          )}
          <span className="shrink-0 font-medium text-basalt-foreground">{label}</span>
          <span className="shrink-0 text-basalt-muted-foreground">:</span>
          <span className="text-basalt-sm text-basalt-muted-foreground">{getTypeLabel(value)}</span>
        </Button>
      ) : (
        <div className="flex w-full items-center gap-basalt-space-sm px-basalt-control-x-sm py-basalt-space-sm text-left font-mono text-basalt-md">
          <span className="flex h-4 w-4 shrink-0 items-center justify-center" aria-hidden="true">
            <span className="h-1.5 w-1.5 rounded-basalt-full bg-basalt-muted-foreground/30" />
          </span>
          <span className="shrink-0 font-medium text-basalt-foreground">{label}</span>
          <span className="shrink-0 text-basalt-muted-foreground">:</span>
          <span className={cn("min-w-0 truncate", getValueColorClass(value))}>
            {formatValue(value)}
          </span>
        </div>
      )}

      {expandable && expanded && (
        <div className="ps-basalt-layout">
          {entries.map(([key, val]) => (
            <TreeNode key={key} label={key} value={val} depth={depth + 1} />
          ))}
          {entries.length === 0 && (
            <div className="px-basalt-control-x-sm py-basalt-space-sm font-mono text-basalt-sm italic text-basalt-muted-foreground">
              {Array.isArray(value) ? "empty array" : "empty object"}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

interface JsonTreeViewerProps {
  data: unknown;
  className?: string | undefined;
}

export function JsonTreeViewer({ data, className }: JsonTreeViewerProps) {
  const cardProps = className ? { className } : {};

  if (!isExpandable(data)) {
    return (
      <LayerCard {...cardProps}>
        <div className="font-mono text-basalt-md">
          <span className={getValueColorClass(data)}>{formatValue(data)}</span>
        </div>
      </LayerCard>
    );
  }

  const entries: [string, unknown][] = Array.isArray(data)
    ? data.map((v, i) => [String(i), v])
    : Object.entries(data as Record<string, unknown>);

  return (
    <LayerCard {...cardProps}>
      <LayerCard.Body>
        <div className="-m-basalt-space-sm max-h-128 overflow-auto p-basalt-space-sm">
          <div className="mb-basalt-space-sm px-basalt-space-sm font-mono text-basalt-sm text-basalt-muted-foreground">
            {getTypeLabel(data)}
          </div>

          {entries.map(([key, val]) => (
            <TreeNode key={key} label={key} value={val} depth={0} defaultExpanded />
          ))}

          {entries.length === 0 && (
            <div className="p-basalt-space-lg font-mono text-basalt-md italic text-basalt-muted-foreground">
              {Array.isArray(data) ? "Empty array" : "Empty object"}
            </div>
          )}
        </div>
      </LayerCard.Body>
    </LayerCard>
  );
}
