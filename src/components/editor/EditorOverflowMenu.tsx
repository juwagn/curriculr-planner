import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import { Button } from '@/components/ui/button';
import { MoreVertical } from 'lucide-react';
import { usePlannerStore } from '@/stores/planner';
import { useUiStore } from '@/stores/ui';
import { useWpSyncStore } from '@/stores/wpSync';
import { exportExcel, exportIcs, exportJson } from '@/lib/export-plan';
import { pullFromWp } from '@/components/sync/pull-from-wp';

export function EditorOverflowMenu() {
  const doc = usePlannerStore((s) => s.doc);
  const openHelp = useUiStore((s) => s.openHelp);
  const openSettings = useUiStore((s) => s.openSettings);
  const openPrintDialog = useUiStore((s) => s.openPrintDialog);
  const wpEnabled = useWpSyncStore((s) => s.config.enabled);
  const wpLink = useWpSyncStore((s) => (doc ? s.config.links[doc.schoolyear.id] : undefined));
  if (!doc) return null;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          data-tour="overflow-menu"
          variant="ghost"
          size="icon"
          aria-label="Weitere Optionen"
          title="Weitere Optionen"
          className="size-11 lg:size-9"
        >
          <MoreVertical className="w-4 h-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={() => exportIcs(doc)}>ICS-Datei (.ics)</DropdownMenuItem>
        <DropdownMenuItem onClick={() => exportJson(doc)}>JSON-Backup (.json)</DropdownMenuItem>
        <DropdownMenuItem onClick={() => exportExcel(doc)}>Excel-Konverter-Format (.xlsx)</DropdownMenuItem>
        <DropdownMenuItem onClick={openPrintDialog}>PDF / Druck</DropdownMenuItem>
        {wpEnabled && wpLink && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => void pullFromWp(doc.schoolyear.id)}>Von WordPress laden</DropdownMenuItem>
          </>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={openHelp}>Hilfe</DropdownMenuItem>
        <DropdownMenuItem onClick={() => openSettings()}>Einstellungen</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
