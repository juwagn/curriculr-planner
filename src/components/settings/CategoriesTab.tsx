import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogFooter,
  DialogDescription
} from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { usePlannerStore } from '@/stores/planner';
import { newCategoryDraft, toCategories, toDraft, type CategoryDraft } from '@/lib/category-draft';
import type { Category } from '@/types';
import { toast } from 'sonner';
import { CategoryFields } from './CategoryFields';
import { focusCategoryName } from './focus-category';
import { useReportUnsaved } from './unsaved';
import { sameValue } from '@/lib/same-value';

export function CategoriesTab() {
  const doc = usePlannerStore((s) => s.doc);
  const updateCategories = usePlannerStore((s) => s.updateCategories);
  const reassignCategory = usePlannerStore((s) => s.reassignCategory);
  const [cats, setCats] = useState<CategoryDraft[]>(() => (doc?.categories ?? []).map(toDraft));
  const [saved, setSaved] = useState(cats);
  useReportUnsaved(!sameValue(cats, saved));
  const [pendingDelete, setPendingDelete] = useState<Category | null>(null);
  const [reassignTo, setReassignTo] = useState<string>('');
  const [showMissing, setShowMissing] = useState(false);

  const update = (id: string, patch: Partial<CategoryDraft>) => {
    setCats(cats.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  };

  const usageCount = (categoryId: string) => {
    const events = doc?.events.filter((e) => e.categoryId === categoryId).length ?? 0;
    const templates = doc?.templates.filter((t) => t.categoryId === categoryId).length ?? 0;
    return { events, templates, total: events + templates };
  };

  const addCategory = () => {
    setCats([...cats, newCategoryDraft(cats)]);
  };

  const requestDelete = (cat: Category) => {
    if (cats.length <= 1) {
      toast.error('Mindestens eine Kategorie muss bestehen bleiben');
      return;
    }
    if (usageCount(cat.id).total === 0) {
      setCats(cats.filter((c) => c.id !== cat.id));
      return;
    }
    const fallback = cats.find((c) => c.id !== cat.id);
    setReassignTo(fallback?.id ?? '');
    setPendingDelete(cat);
  };

  const confirmReassignDelete = () => {
    if (!pendingDelete || !reassignTo) return;
    const next = cats.filter((c) => c.id !== pendingDelete.id);
    setPendingDelete(null);
    // Refuse before events are moved; this also stores the other rows.
    if (!allNamed(next)) return;
    reassignCategory(pendingDelete.id, reassignTo);
    const stored = toCategories(next);
    if (!updateCategories(stored)) return;
    showStored(stored);
    toast.success('Kategorie gelöscht, Termine umgehängt');
  };

  /** Continue with what the plan holds now, e.g. the slugs given to new categories. */
  const showStored = (stored: Category[]) => {
    const drafts = stored.map(toDraft);
    setCats(drafts);
    setSaved(drafts);
  };

  const allNamed = (list: CategoryDraft[]) => {
    const ok = list.every((c) => c.label.trim());
    setShowMissing(!ok);
    if (!ok) {
      toast.error('Jede Kategorie braucht einen Namen');
      focusCategoryName(list.findIndex((c) => !c.label.trim()));
    }
    return ok;
  };

  const save = () => {
    if (!allNamed(cats)) return;
    const next = toCategories(cats);
    if (!updateCategories(next)) return;
    showStored(next);
    toast.success('Kategorien gespeichert');
  };

  return (
    <div className="space-y-3">
      <CategoryFields categories={cats} onChange={update} onDelete={requestDelete} showMissing={showMissing} />

      <div className="flex items-center justify-between">
        <Button variant="ghost" onClick={addCategory}>+ Neue Kategorie</Button>
        <Button onClick={save}>Speichern</Button>
      </div>

      <Dialog open={!!pendingDelete} onOpenChange={(o) => !o && setPendingDelete(null)}>
        <DialogContent className="max-w-md">
          <DialogTitle>Kategorie löschen</DialogTitle>
          {pendingDelete && (
            <>
              <DialogDescription>
                „{pendingDelete.label || 'Unbenannt'}" wird in{' '}
                {usageCount(pendingDelete.id).events} Termin(en) und{' '}
                {usageCount(pendingDelete.id).templates} Vorlage(n) verwendet. Diese auf eine andere
                Kategorie umhängen:
              </DialogDescription>
              <Select value={reassignTo} onValueChange={setReassignTo}>
                <SelectTrigger className="mt-2" aria-label="Neue Kategorie für diese Einträge">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {cats
                    .filter((c) => c.id !== pendingDelete.id)
                    .map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        <span className="inline-block w-3 h-3 rounded-[var(--radius-block)] mr-2" style={{ background: c.color }} />
                        {c.label || 'Unbenannt'}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
              <DialogFooter className="mt-4 gap-2">
                <Button variant="ghost" onClick={() => setPendingDelete(null)}>Abbrechen</Button>
                <Button variant="destructive" onClick={confirmReassignDelete} disabled={!reassignTo}>
                  Umhängen & löschen
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
