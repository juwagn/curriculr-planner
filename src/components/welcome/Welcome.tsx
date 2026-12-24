import { type ReactNode, useMemo, useRef, useState } from 'react';
import { Play, HardDrive, Globe, Plus, Trash2, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { useLocalPlans } from '@/hooks/useLocalPlans';
import { parseIcsWithReport, type IcsReport } from '@/lib/ics-import';
import { buildDocFromIcs } from '@/lib/ics-new-plan';
import { createEmptyDoc } from '@/stores/planner';
import { IcsImportDialog } from '@/components/import/IcsImportDialog';
import { BrandPanel } from './BrandPanel';
import { ClearLocalData } from './ClearLocalData';
import { DeletePlanConfirm } from './DeletePlanConfirm';
import { UnreadablePlans } from './UnreadablePlans';
import { useJsonImport } from './useJsonImport';
import { WpPlanList } from './WpPlanList';
import { useAuthStore } from '@/stores/auth';
import { useWpSyncStore } from '@/stores/wpSync';
import { startIservLogin, iservLogout } from '@/lib/wp-auth-actions';
import { toast } from 'sonner';
import type { PlannerDocument } from '@/types';

type Source = 'local' | 'wordpress' | 'new';

interface TabProps { id: Source; label: string; icon: ReactNode; source: Source; onSelect: (id: Source) => void; }

function WelcomeTab({ id, label, icon, source, onSelect }: TabProps) {
  return (
    <button
      onClick={() => onSelect(id)}
      aria-pressed={source === id}
      className={`min-h-11 flex-1 rounded-[var(--radius-default)] border px-2 py-2 text-[13px] font-semibold transition lg:min-h-9 ${
        source === id
          ? 'border-[var(--cl-marine-500)] bg-[var(--cl-surface)] text-[var(--cl-marine-800)]'
          : 'border-transparent text-[var(--cl-ink-500)] hover:text-[var(--cl-ink-900)]'
      }`}
    >
      <span className="flex items-center justify-center gap-1.5">
        {icon}
        {label}
      </span>
    </button>
  );
}

interface Props {
  onCreateNew(): void;
  onOpenDoc(id: string): void;
  /** Stores and opens a plan; false if that failed (the user has been told). */
  onImportJson(doc: PlannerDocument): Promise<boolean>;
  onStartDemo(): void;
  onStartTour(): void;
  onEnterEditor(): void;
}

export function Welcome({ onCreateNew, onOpenDoc, onImportJson, onStartDemo, onStartTour, onEnterEditor }: Props) {
  const [source, setSource] = useState<Source>('local');
  const { docs, unreadable, refresh } = useLocalPlans();
  const [confirmDeleteLocalId, setConfirmDeleteLocalId] = useState<string | null>(null);
  const icsInputRef = useRef<HTMLInputElement>(null);
  const [icsReport, setIcsReport] = useState<IcsReport | null>(null);
  const { pickFile: pickJson, importUi } = useJsonImport((doc) => void onImportJson(doc));

  const authed = useAuthStore((s) => s.status === 'authenticated');
  const claims = useAuthStore((s) => s.claims);
  const token = useAuthStore((s) => s.token);
  const logout = useAuthStore((s) => s.logout);
  const config = useWpSyncStore((s) => s.config);
  const setConfig = useWpSyncStore((s) => s.setConfig);

  const defaultCategories = useMemo(
    () => createEmptyDoc('_', '_', '2000-01-01', '2000-01-01', '2000-01-02').categories,
    [],
  );

  const handleLogin = () => {
    // Fresh: the address may have been committed by leaving the field for this very click.
    const now = useWpSyncStore.getState().config;
    if (!now.enabled) setConfig({ ...now, enabled: true });
    if (now.baseUrl) void startIservLogin(now.baseUrl);
  };
  const handleLogout = () => {
    const t = token;
    logout();
    if (config.baseUrl && t) void iservLogout(config.baseUrl, t);
  };

  const importIcs = async ({ events }: IcsReport) => {
    const doc = buildDocFromIcs(events);
    if (!(await onImportJson(doc))) return;
    const count = doc.events.length;
    const skipped = events.length - count;
    toast.success(
      `Neuer Plan mit ${count} ${count === 1 ? 'Termin' : 'Terminen'} angelegt.${skipped > 0 ? ` ${skipped} ungültige übersprungen.` : ''}`,
    );
  };

  const handleIcs = async (file: File) => {
    try {
      const report = parseIcsWithReport(await file.text());
      if (report.events.length === 0 && report.notices.length === 0) toast.error('Keine Termine in der ICS gefunden');
      else setIcsReport(report);
    } catch (e) {
      toast.error('ICS ungültig: ' + (e as Error).message);
    }
  };

  return (
    <div className="min-h-[100dvh] flex items-center justify-center p-6">
      <Card
        className="max-w-4xl w-full overflow-hidden border border-[var(--color-ink-200)] p-0 ring-0"
      >
        <div className="grid grid-cols-1 md:grid-cols-[300px_1fr]">
          <BrandPanel
            authed={authed}
            userName={claims?.name ?? null}
            groups={claims?.groups ?? []}
            baseUrl={config.baseUrl}
            onBaseUrlChange={(url) => setConfig({ ...useWpSyncStore.getState().config, baseUrl: url })}
            onLogin={handleLogin}
            onLogout={handleLogout}
          />

          <div className="p-7">
            <h1 className="text-[20px] font-bold leading-[1.3] text-[var(--color-ink-900)]">
              Jahresplan auswählen
            </h1>
            <p className="text-[13px] text-[var(--color-ink-500)] mt-1 mb-4">
              Lokal auf diesem Gerät, auf Ihrem WordPress oder neu beginnen.
            </p>

            <div
              className="flex gap-1.5 p-1.5 rounded-[var(--radius-default)] mb-4"
              style={{ background: 'var(--color-paper-bg)' }}
            >
              <WelcomeTab id="local" label="Dieses Gerät" icon={<HardDrive className="w-3.5 h-3.5" />} source={source} onSelect={setSource} />
              <WelcomeTab id="wordpress" label="WordPress" icon={<Globe className="w-3.5 h-3.5" />} source={source} onSelect={setSource} />
              <WelcomeTab id="new" label="Neu" icon={<Plus className="w-3.5 h-3.5" />} source={source} onSelect={setSource} />
            </div>

            {source === 'local' && (
              <div className="space-y-2">
                <p className="text-[12px] text-[var(--color-ink-500)] mb-3">
                  Pläne werden in diesem Browser gespeichert — nur auf diesem Gerät verfügbar.
                </p>
                {docs.length === 0 && unreadable.length === 0 && (
                  <p className="text-[13px] text-[var(--color-ink-500)]">Noch keine Pläne auf diesem Gerät.</p>
                )}
                {docs.map((d) => {
                  if (confirmDeleteLocalId === d.id) {
                    return (
                      <DeletePlanConfirm
                        key={d.id}
                        id={d.id}
                        name={d.name}
                        onCancel={() => setConfirmDeleteLocalId(null)}
                        onDeleted={refresh}
                      />
                    );
                  }
                  return (
                    <div
                      key={d.id}
                      className="flex items-center justify-between gap-3 border border-[var(--color-ink-200)] rounded-[var(--radius-default)] p-3.5"
                    >
                      <div className="min-w-0">
                        <div className="text-[14px] font-bold text-[var(--color-ink-900)] truncate">{d.name}</div>
                        <div className="text-[12px] text-[var(--color-ink-500)] tabular-nums">
                          {d.eventCount} Termine · {new Date(d.lastSaved).toLocaleDateString('de-DE')}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <Button onClick={() => onOpenDoc(d.id)}>Öffnen</Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="text-[var(--color-ink-500)] hover:text-[var(--color-marine-800)]"
                          onClick={pickJson}
                          aria-label={`${d.name} mit JSON-Backup ersetzen`}
                          title="Mit JSON-Backup ersetzen"
                        >
                          <Upload />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="text-[var(--color-ink-500)] hover:text-[var(--color-status-red)] hover:bg-[var(--color-danger-bg)]"
                          onClick={() => setConfirmDeleteLocalId(d.id)}
                          aria-label={`${d.name} löschen`}
                        >
                          <Trash2 />
                        </Button>
                      </div>
                    </div>
                  );
                })}
                <UnreadablePlans plans={unreadable} onDeleted={refresh} />
                <div className="pt-1">
                  <ClearLocalData onCleared={refresh} />
                </div>
              </div>
            )}

            {source === 'wordpress' && (
              <div className="space-y-2">
                <p className="text-[12px] text-[var(--color-ink-500)] mb-3">
                  Pläne von der Schul-Website laden — gemeinsamer Stand für alle Berechtigten.
                </p>
                {!authed && (
                  <p className="text-[13px] text-[var(--color-ink-500)]">
                    Für WordPress-Pläne bitte links mit IServ einloggen.
                  </p>
                )}
                {authed && <WpPlanList onLoaded={onEnterEditor} />}
                <p className="text-[12px] text-[var(--color-ink-500)] pt-1">Geladene Pläne werden lokal gespeichert.</p>
              </div>
            )}

            {source === 'new' && (
              <div className="flex flex-col gap-3">
                <div className="space-y-1">
                  <Button size="lg" className="w-full" onClick={onCreateNew}>+ Neuen Jahresplan erstellen</Button>
                  <p className="text-[12px] text-[var(--color-ink-500)] px-0.5">
                    Startet den Einrichtungsassistenten — Schuljahr, Ferien und Kategorien festlegen.
                  </p>
                </div>
                <div className="space-y-1">
                  <Button variant="outline" className="w-full" onClick={() => icsInputRef.current?.click()}>Aus ICS-Datei importieren</Button>
                  <p className="text-[12px] text-[var(--color-ink-500)] px-0.5">
                    Termine aus einer bestehenden Kalenderdatei (.ics) übernehmen.
                  </p>
                </div>
                <div className="space-y-1">
                  <Button variant="outline" className="w-full" onClick={pickJson}>JSON-Backup laden</Button>
                  <p className="text-[12px] text-[var(--color-ink-500)] px-0.5">
                    Vorhandenen Plan aus einer Backup-Datei (.json) einspielen.
                  </p>
                </div>
                <div className="flex flex-col gap-1 pt-1 border-t border-[var(--color-ink-200)]">
                  <div className="flex gap-2">
                    <div className="flex-1 space-y-1">
                      <Button variant="ghost" className="w-full" onClick={onStartDemo}>
                        Demo ausprobieren
                      </Button>
                      <p className="text-[12px] text-[var(--color-ink-500)] text-center">
                        Beispieldaten laden
                      </p>
                    </div>
                    <div className="flex-1 space-y-1">
                      <Button
                        variant="ghost"
                        className="w-full flex items-center gap-1.5"
                        onClick={onStartTour}
                      >
                        <Play className="w-3 h-3" /> Geführte Tour
                      </Button>
                      <p className="text-[12px] text-[var(--color-ink-500)] text-center">
                        Interaktive Einführung
                      </p>
                    </div>
                  </div>
                </div>
                <input
                  ref={icsInputRef}
                  type="file"
                  accept=".ics"
                  className="hidden"
                  onChange={(e) => { const f = e.target.files?.[0]; if (f) handleIcs(f); e.target.value = ''; }}
                />
              </div>
            )}
          </div>
        </div>
      </Card>

      {importUi}

      <IcsImportDialog
        open={icsReport !== null}
        parsed={icsReport?.events ?? []}
        notices={icsReport?.notices}
        categories={defaultCategories}
        targetSchoolyear={null}
        onCancel={() => setIcsReport(null)}
        onConfirm={() => { if (icsReport) void importIcs(icsReport); setIcsReport(null); }}
      />
    </div>
  );
}
