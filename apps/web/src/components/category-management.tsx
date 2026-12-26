import { useState, useEffect, useCallback } from "react";
import { Plus, Pencil, Trash2, Loader2, Settings2 } from "@nocoo/basalt/icons";
import { toast } from "@nocoo/basalt/components/toast";
import { apiFetch } from "@/lib/api";
import { Button } from "@nocoo/basalt/components/button";
import { Empty } from "@nocoo/basalt/components/empty";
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
import { CATEGORY_ICONS, CATEGORY_COLORS, getCategoryIcon } from "@/lib/category-icons";

interface Category {
  id: string;
  name: string;
  color: string;
  icon: string;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

interface CategoryManagementProps {
  onCategoriesChanged?: () => void;
}

export function CategoryManagement({ onCategoriesChanged }: CategoryManagementProps) {
  const [open, setOpen] = useState(false);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [formName, setFormName] = useState("");
  const [formColor, setFormColor] = useState<string>(CATEGORY_COLORS[0] ?? "");
  const [formIcon, setFormIcon] = useState("folder");
  const [saving, setSaving] = useState(false);
  const [showForm, setShowForm] = useState(false);

  const [deletingId, setDeletingId] = useState<string | null>(null);

  const fetchCategories = useCallback(async () => {
    try {
      setLoading(true);
      const res = await apiFetch("/api/categories");
      const data = (await res.json()) as Category[];
      setCategories(data);
    } catch {
      toast.danger("Failed to load categories");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open) {
      void fetchCategories();
    }
  }, [open, fetchCategories]);

  function resetForm() {
    setEditingId(null);
    setFormName("");
    setFormColor(CATEGORY_COLORS[0] ?? "");
    setFormIcon("folder");
    setShowForm(false);
  }

  function startCreate() {
    resetForm();
    setShowForm(true);
  }

  function startEdit(cat: Category) {
    setEditingId(cat.id);
    setFormName(cat.name);
    setFormColor(cat.color);
    setFormIcon(cat.icon);
    setShowForm(true);
  }

  async function handleSave() {
    if (!formName.trim()) {
      toast.danger("Name is required");
      return;
    }

    try {
      setSaving(true);

      if (editingId) {
        await apiFetch(`/api/categories/${editingId}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: formName.trim(),
            color: formColor,
            icon: formIcon,
          }),
        });
        toast.success("Category updated");
      } else {
        await apiFetch("/api/categories", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: formName.trim(),
            color: formColor,
            icon: formIcon,
          }),
        });
        toast.success("Category created");
      }

      resetForm();
      await fetchCategories();
      onCategoriesChanged?.();
    } catch (err) {
      toast.danger(err instanceof Error ? err.message : "Failed to save category");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    try {
      setDeletingId(id);
      await apiFetch(`/api/categories/${id}`, { method: "DELETE" });
      toast.success("Category deleted");
      await fetchCategories();
      onCategoriesChanged?.();
    } catch (err) {
      toast.danger(err instanceof Error ? err.message : "Failed to delete category");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" icon={<Settings2 aria-hidden="true" />}>
          Categories
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Manage Categories</DialogTitle>
          <DialogDescription>
            Create categories to organize your projects. Each category has a name, color, and icon.
          </DialogDescription>
        </DialogHeader>

        <div className="-mx-basalt-space-sm flex max-h-96 flex-col gap-basalt-layout overflow-y-auto px-basalt-space-sm py-basalt-space-sm">
          {loading ? (
            <div className="flex items-center justify-center py-basalt-layout-lg">
              <Loader2 className="h-4 w-4 animate-spin text-basalt-muted-foreground" />
            </div>
          ) : categories.length === 0 && !showForm ? (
            <Empty
              size="sm"
              title="No categories yet"
              description="Create one to start organizing your projects."
            />
          ) : (
            <div className="flex flex-col gap-basalt-space-lg">
              {categories.map((cat) => {
                const IconComponent = getCategoryIcon(cat.icon);
                const isDeleting = deletingId === cat.id;
                return (
                  <div
                    key={cat.id}
                    className="flex items-center justify-between gap-basalt-layout-sm rounded-basalt-md border border-basalt-border bg-basalt-card px-basalt-card-sm py-basalt-space-lg"
                  >
                    <div className="flex min-w-0 items-center gap-basalt-layout-sm">
                      <div
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-basalt-sm"
                        style={{
                          backgroundColor: `${cat.color}20`,
                          color: cat.color,
                        }}
                      >
                        <IconComponent className="h-4 w-4" aria-hidden="true" />
                      </div>
                      <span className="truncate text-basalt-base font-medium text-basalt-foreground">
                        {cat.name}
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-basalt-space-sm">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Edit category ${cat.name}`}
                        onClick={() => startEdit(cat)}
                        disabled={isDeleting}
                      >
                        <Pencil aria-hidden="true" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Delete category ${cat.name}`}
                        onClick={() => void handleDelete(cat.id)}
                        loading={isDeleting}
                      >
                        {!isDeleting ? (
                          <Trash2 className="text-basalt-danger" aria-hidden="true" />
                        ) : null}
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {showForm && (
            <div className="flex flex-col gap-basalt-layout-sm rounded-basalt-md border border-basalt-border bg-basalt-card p-basalt-card">
              <p className="text-basalt-base font-medium text-basalt-foreground">
                {editingId ? "Edit Category" : "New Category"}
              </p>

              <div className="flex flex-col gap-basalt-space-lg">
                <Label htmlFor="cat-name">Name</Label>
                <Input
                  id="cat-name"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="e.g. Production, Internal Tools"
                  maxLength={50}
                  disabled={saving}
                  autoFocus
                />
              </div>

              <div className="flex flex-col gap-basalt-space-lg">
                <Label>Color</Label>
                <div className="flex flex-wrap gap-basalt-space-sm">
                  {CATEGORY_COLORS.map((color) => {
                    const active = formColor === color;
                    return (
                      <Button
                        key={color}
                        type="button"
                        variant={active ? "secondary" : "ghost"}
                        size="icon-sm"
                        aria-pressed={active}
                        aria-label={`Select color ${color}`}
                        onClick={() => setFormColor(color)}
                        disabled={saving}
                        title={color}
                      >
                        <span
                          className="h-4 w-4 rounded-basalt-xs"
                          style={{ backgroundColor: color }}
                          aria-hidden="true"
                        />
                      </Button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-col gap-basalt-space-lg">
                <Label>Icon</Label>
                <div className="flex flex-wrap gap-basalt-space-sm">
                  {CATEGORY_ICONS.map((entry) => {
                    const Icon = entry.icon;
                    const active = formIcon === entry.name;
                    return (
                      <Button
                        key={entry.name}
                        type="button"
                        variant={active ? "secondary" : "ghost"}
                        size="icon-sm"
                        aria-pressed={active}
                        aria-label={entry.label}
                        onClick={() => setFormIcon(entry.name)}
                        disabled={saving}
                        title={entry.label}
                      >
                        <Icon style={{ color: formColor }} aria-hidden="true" />
                      </Button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center gap-basalt-space-lg pt-basalt-space-sm">
                <Button
                  size="sm"
                  onClick={() => void handleSave()}
                  loading={saving}
                  disabled={!formName.trim()}
                >
                  {editingId ? "Update" : "Create"}
                </Button>
                <Button size="sm" variant="outline" onClick={resetForm} disabled={saving}>
                  Cancel
                </Button>
              </div>
            </div>
          )}
        </div>

        <DialogFooter className="flex-row justify-between sm:justify-between">
          {!showForm && (
            <Button
              size="sm"
              variant="outline"
              icon={<Plus aria-hidden="true" />}
              onClick={startCreate}
            >
              Add Category
            </Button>
          )}
          <Button size="sm" variant="outline" onClick={() => setOpen(false)}>
            Done
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
