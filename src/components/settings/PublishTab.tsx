import { useState, useRef, useEffect } from 'react';
import { useWpSyncStore } from '@/stores/wpSync';
import { usePlannerStore } from '@/stores/planner';
import { useAuthStore } from '@/stores/auth';
import { testConnection, postProfileMap } from '@/lib/wp-sync';
import { startIservLogin } from '@/lib/wp-auth-actions';
import { STAGE_LABELS, type WpStage } from '@/lib/wp-stage';
import { isSameServer, normalizeBaseUrl, normalizeSjKey, sjKeyFromLabel, type WpPlanLink, type WpCalendarGroup } from '@/lib/wp-sync-config';
import { countEvents, countOutsideSchoolyear, missingGroupCalendars } from '@/lib/publish-helpers';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { parseIcsWithReport, splitValidEvents, type IcsReport } from '@/lib/ics-import';
import { IcsImportDialog } from '@/components/import/IcsImportDialog';
import { useCommittedInput } from '@/hooks/useCommittedInput';
import { toast } from 'sonner';
import { exportExcel, exportIcs } from '@/lib/export-plan';
import { endSessionIfExpired, logoutFromWp, wpAccess } from '@/stores/wp-session';
import type { PlanEvent } from '@/types';
import { TriangleAlert } from 'lucide-react';

export function PublishTab() {
  const config     = useWpSyncStore((s) => s.config);
  const setConfig  = useWpSyncStore((s) => s.setConfig);
  const patchStoredLink = useWpSyncStore((s) => s.patchLink);
  const doc        = usePlannerStore((s) => s.doc);
  const addEvents  = usePlannerStore((s) => s.addEvents);
  const authStatus = useAuthStore((s) => s.status);
  const claims     = useAuthStore((s) => s.claims);

  const [testState, setTestState] = useState({ msg: '', busy: false });
  const [pmStatus, setPmStatus]   = useState<'idle' | 'sending' | 'ok' | 'error'>('idle');
  const [pmMessage, setPmMessage] = useState('');
  const [icsReport, setIcsReport] = useState<IcsReport | null>(null);
  const fileRef                   = useRef<HTMLInputElement>(null);

  const docId = doc?.schoolyear.id;
  const link  = docId ? config.links[docId] : undefined;

  // Key derives from the schoolyear LABEL (stable across browsers/devices),
  // not the doc UUID — otherwise every colleague pushes to a private WP row.
  const suggestedSjKey = doc?.schoolyear.label ? sjKeyFromLabel(doc.schoolyear.label) : '';
  const suggestedLabel = doc?.meta?.name ?? '';

  function handleLogin() {
    address.commit();
    const now = useWpSyncStore.getState().config;
    if (now.enabled && now.baseUrl) void startIservLogin(now.baseUrl);
  }

  function accessOrToast() {
    const access = wpAccess(config);
    if (access.ok) return access;
    toast.warning(access.message, { id: 'wp-session' });
    return null;
  }

  async function onTest() {
    const access = accessOrToast();
    if (!access) return;
    const { token } = access;
    setTestState({ msg: 'Teste…', busy: true });
    const r = await testConnection(access.config, token);
    setTestState({ msg: r.message, busy: false });
    endSessionIfExpired(r.reason, token);
    if (r.reason === 'expired') toast.warning(r.message, { id: 'wp-session' });
  }

  function patchLink(patch: Partial<WpPlanLink>) {
    if (!docId) return;
    if (link) {
      patchStoredLink(docId, patch);
      return;
    }
    const base: WpPlanLink = {
      schoolyearKey:   suggestedSjKey,
      schoolyearLabel: suggestedLabel,
      stage:           'entwurf',
      knownVersion:    0,
    };
    setConfig({ ...config, links: { ...config.links, [docId]: { ...base, ...patch } } });
  }

  const address = useCommittedInput(config.baseUrl, normalizeBaseUrl, (baseUrl) =>
    setConfig({ ...useWpSyncStore.getState().config, baseUrl }));
  const currentKey = link?.schoolyearKey ?? suggestedSjKey;
  // An empty key names no place on WordPress: keep the current one.
  const sjKey = useCommittedInput(currentKey, (text) => normalizeSjKey(text) || currentKey, (schoolyearKey) => patchLink({ schoolyearKey }));

  // Ohne diesen Effekt bleibt `link` undefined, bis die Nutzerin zufällig ein
  // Gruppen-Checkbox oder "Erweitert"-Feld anfasst — bis dahin ist der
  // "Kalender einrichten"-Button disabled und StatusBar zeigt dauerhaft
  // "Nicht verbunden", obwohl Login + Verbindungstest bereits erfolgreich sind.
  useEffect(() => {
    if (docId && config.enabled && authStatus === 'authenticated' && !link) {
      patchLink({});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [docId, config.enabled, authStatus, link]);

  const calendarGroups: string[]              = link?.calendarGroups        ?? [];
  const provisionedCalendars: WpCalendarGroup[] = link?.provisionedCalendars ?? [];

  function toggleGroup(group: string) {
    const next = calendarGroups.includes(group)
      ? calendarGroups.filter((g) => g !== group)
      : [...calendarGroups, group];
    patchLink({ calendarGroups: next });
  }

  async function onSendProfileMap() {
    if (!docId || !link) return;
    const access = accessOrToast();
    if (!access) return;
    const { config, token } = access;
    const sj    = link.schoolyearKey;
    const label = link.schoolyearLabel || link.schoolyearKey;
    setPmStatus('sending');
    const result = await postProfileMap(config, token, sj, label, calendarGroups);
    if (result.status === 'ok') {
      // The link may have changed during the request; the calendars belong to this key only.
      const now = useWpSyncStore.getState().config;
      if (useAuthStore.getState().token === token && isSameServer(now.baseUrl, config.baseUrl) && now.links[docId]?.schoolyearKey === sj) {
        patchStoredLink(docId, { provisionedCalendars: result.calendars ?? [] });
      }
      setPmStatus('ok');
    } else {
      endSessionIfExpired(result.reason, token);
      if (result.reason === 'expired') toast.warning(result.message, { id: 'wp-session' });
      setPmMessage(result.message ?? '');
      setPmStatus('error');
    }
  }

  async function onFile(file: File) {
    try {
      const report = parseIcsWithReport(await file.text());
      if (report.events.length === 0 && report.notices.length === 0) toast.error('Keine Termine in der ICS gefunden');
      else setIcsReport(report);
    } catch (e) {
      toast.error('ICS ungültig: ' + (e as Error).message);
    }
  }

  const availableGroups = doc?.availableGroups ?? [];

  function onImportEvents(events: PlanEvent[]) {
    const { valid, invalid } = splitValidEvents(events);
    setIcsReport(null);
    const skipped = invalid.length === 0
      ? ''
      : ` ${invalid.length} ungültige übersprungen: ${invalid.map((e) => e.title || '(ohne Titel)').join(', ')}.`;
    if (valid.length === 0) {
      toast.error(`Keine Termine importiert.${skipped}`);
      return;
    }
    // Refused: the store has told the user why.
    if (!doc || !addEvents(valid)) return;
    const outside = countOutsideSchoolyear(valid, doc.schoolyear);
    const subject = valid.length === 1 ? 'Er liegt' : `${outside} davon ${outside === 1 ? 'liegt' : 'liegen'}`;
    const outsideText = outside === 0 ? '' : ` ${subject} außerhalb des Schuljahres.`;
    const text = `${countEvents(valid.length)} importiert.${outsideText}${skipped}`;
    if (outsideText || skipped) toast.warning(text);
    else toast.success(text);
  }

  return (
    <div className="space-y-6 max-w-xl">

      {/* WordPress-Verbindung */}
      <section className="space-y-4">
        <h3 className="text-[12px] font-semibold text-[var(--color-ink-500)]">
          WordPress-Verbindung
        </h3>
        <p className="text-[13px] text-[var(--color-ink-500)]">
          Optional. Ohne Verbindung bleiben Ihre Pläne auf diesem Gerät. Exportieren können Sie sie trotzdem.
        </p>
        <label className="flex items-center gap-2 text-[14px]">
          <Checkbox
            checked={config.enabled}
            onCheckedChange={(v) => setConfig({ ...config, enabled: !!v })}
          />
          WordPress-Synchronisation aktivieren
        </label>
        <div>
          <Label>WordPress-Adresse</Label>
          <Input
            placeholder="https://schule.example"
            aria-label="WordPress-Adresse"
            {...address.inputProps}
          />
        </div>
        <div className="space-y-3 border-t pt-4">
          <p className="text-[13px] font-semibold">Anmeldung mit IServ</p>
          {authStatus === 'authenticated' && claims ? (
            <div className="space-y-2">
              <p className="text-[13px]">
                Angemeldet als <strong>{claims.name}</strong>
                <span className="ml-2 text-[12px] text-[var(--color-ink-500)]">({claims.groups.join(', ')})</span>
              </p>
              <div className="flex gap-2 flex-wrap">
                <Button variant="outline" onClick={onTest} disabled={testState.busy}>Verbindung testen</Button>
                <Button variant="outline" onClick={logoutFromWp}>Abmelden</Button>
              </div>
              {testState.msg && <p className="text-[13px]">{testState.msg}</p>}
            </div>
          ) : (
            <div className="space-y-2">
              <p className="text-[12px] text-[var(--color-ink-500)]">Anmeldung über IServ erforderlich.</p>
              <Button onClick={handleLogin} disabled={!address.draft.trim() || !config.enabled}>
                Mit IServ anmelden
              </Button>
              {!address.draft.trim() && (
                <p className="text-[12px] text-[var(--color-warning)]">Zuerst WordPress-Adresse eintragen.</p>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Kalender einrichten */}
      {doc && config.enabled && authStatus === 'authenticated' && (
        <section className="space-y-4 border-t pt-4">
          <h3 className="text-[12px] font-semibold text-[var(--color-ink-500)]">
            Kalender einrichten
          </h3>
          <p className="text-[13px] font-medium text-[var(--color-ink-900)]">
            Plan: „{doc.meta.name}"
          </p>
          <div className="rounded-md bg-[var(--color-marine-100)] border border-[var(--color-marine-500)] p-3 space-y-1">
            <p className="text-[12px] text-[var(--color-ink-500)]">
              WordPress legt automatisch einen <strong>Haupt-Kalender mit allen Terminen</strong> an.
              Zusätzlich können separate Kalender je Gruppe eingerichtet werden.
            </p>
          </div>
          <div className="flex items-center gap-2 opacity-60">
            <Checkbox checked disabled />
            <span className="text-[13px]">Alle Termine (immer aktiv, für Kollegium)</span>
          </div>
          {availableGroups.length > 0 ? (
            availableGroups.map((g) => (
              <label key={g} className="flex items-center gap-2 text-[13px] cursor-pointer">
                <Checkbox checked={calendarGroups.includes(g)} onCheckedChange={() => toggleGroup(g)} />
                {g}
              </label>
            ))
          ) : (
            <p className="text-[12px] text-[var(--color-ink-500)]">
              Noch keine Gruppen vorhanden. Gruppen legen Sie unter Einstellungen → Gruppen an.
            </p>
          )}
          {(() => {
            const missing = missingGroupCalendars(availableGroups, provisionedCalendars);
            if (provisionedCalendars.length === 0 || missing.length === 0) return null;
            return (
              <div className="rounded-md border border-[var(--color-warning)] bg-[var(--color-gelb-100)] p-3 text-[12px]">
                <TriangleAlert className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />Ohne eigenen Kalender: <strong>{missing.join(', ')}</strong> — Häkchen oben setzen
                und „Kalender einrichten" erneut ausführen.
              </div>
            );
          })()}
          <div className="flex items-center gap-3">
            <Button
              onClick={onSendProfileMap}
              disabled={pmStatus === 'sending' || !link?.schoolyearKey}
            >
              {pmStatus === 'sending' ? 'Einrichten…' : 'Kalender einrichten →'}
            </Button>
            {pmStatus === 'ok'    && <p className="text-[12px] text-[var(--color-status-green)]">Eingerichtet</p>}
            {pmStatus === 'error' && <p className="text-[12px] text-[var(--color-danger)]">{pmMessage || 'Fehler beim Einrichten'}</p>}
          </div>
          {provisionedCalendars.length > 0 && (
            <div className="rounded-md border border-[var(--color-marine-200)] p-3 space-y-2">
              <p className="text-[12px] font-semibold text-[var(--color-ink-700)]">
                Kalender-Links (für IServ-Abo):
              </p>
              <p className="rounded-md border border-[var(--cl-gold-500)] bg-[var(--cl-gold-100)] p-2 text-[12px] text-[var(--cl-on-gold)]">
                Wer einen Kalender-Link kennt, kann ihn ohne Anmeldung nutzen. Geben Sie den Link
                „Alle Termine“ nur an Personen weiter, die alle Termine sehen dürfen. Gruppen erhalten nur den Link
                ihrer Gruppe. Nutzen Sie Links für Gruppen erst ab Version 5.0.0 des WordPress-Plugins.
              </p>
              {provisionedCalendars.map((cal) => {
                const feedUrl = cal.feedUrl;
                return (
                <div key={cal.group ?? '__main'} className="text-[12px] flex items-start gap-2 flex-wrap">
                  <span className="font-medium shrink-0">{cal.group ?? 'Alle Termine'}:</span>
                  {feedUrl ? (
                    <>
                      <a href={feedUrl} target="_blank" rel="noopener noreferrer"
                         className="underline break-all" style={{ color: 'var(--color-marine-500)' }}>
                        {feedUrl}
                      </a>
                      <button
                        onClick={() => {
                          void navigator.clipboard.writeText(feedUrl);
                          toast.success('Link kopiert');
                        }}
                        className="shrink-0 text-[12px] px-1.5 py-0.5 rounded border border-[var(--color-ink-300)] hover:bg-[var(--color-paper-bg)]"
                      >
                        Kopieren
                      </button>
                    </>
                  ) : (
                    <em className="text-[var(--color-ink-500)]">
                      Noch kein Link. Er erscheint, sobald der Plan veröffentlicht und „Kalender einrichten“ erneut ausgeführt ist.
                      Links zu anderen Servern werden nicht angezeigt.
                    </em>
                  )}
                </div>
              );
              })}
              <ol className="mt-2 space-y-1 text-[12px] text-[var(--color-ink-500)] list-decimal list-inside border-t border-[var(--color-marine-200)] pt-2">
                <li>Feed-Link oben mit „Kopieren" in die Zwischenablage holen.</li>
                <li>In IServ: Kalender → Zahnrad → „Kalender abonnieren" → Link einfügen.</li>
                <li>Fertig — der Plan erscheint bei allen, die den Kalender abonniert haben.</li>
              </ol>
              <p className="text-[12px] text-[var(--color-ink-500)]">
                Anleitung für Handy &amp; IServ zum Weitergeben:{' '}
                <a
                  href="https://github.com/juwagn/curriculr-planner/blob/main/docs/kalender-abo-anleitung.md"
                  target="_blank" rel="noopener noreferrer" className="underline"
                >
                  kalender-abo-anleitung.md
                </a>
              </p>
            </div>
          )}
          <details className="text-[12px]">
            <summary className="cursor-pointer text-[var(--color-ink-400)] hover:text-[var(--color-ink-700)] select-none">
              Erweitert (Schuljahr-Schlüssel)
            </summary>
            <div className="mt-2 grid grid-cols-2 gap-3">
              <div>
                <Label>Schuljahr-Schlüssel (WP)</Label>
                <Input
                  placeholder="sj_2026_27"
                  aria-label="Schuljahr-Schlüssel (WP)"
                  {...sjKey.inputProps}
                />
                <p className="text-[12px] text-[var(--color-ink-500)] mt-1">
                  Identifiziert das Schuljahr in WordPress eindeutig. Wird automatisch vorgeschlagen.
                </p>
              </div>
              <div>
                <Label>Schuljahr-Label (WP)</Label>
                <Input
                  value={link?.schoolyearLabel ?? suggestedLabel}
                  placeholder="2026/27"
                  onChange={(e) => patchLink({ schoolyearLabel: e.target.value })}
                />
              </div>
            </div>
            {link && (
              <p className="text-[12px] mt-2">
                Aktuelle Stufe: <strong>{STAGE_LABELS[link.stage as WpStage]}</strong>
              </p>
            )}
          </details>
        </section>
      )}

      {/* Export */}
      <section className="space-y-3 border-t pt-4">
        <h3 className="text-[12px] font-semibold text-[var(--color-ink-500)]">
          Export
        </h3>
        <p className="text-[13px] text-[var(--color-ink-500)]">
          Plan als Datei exportieren. Das Menü „Weitere Optionen“ oben rechts bietet dieselben Formate.
        </p>
        <div className="flex gap-2 flex-wrap">
          <Button variant="outline" onClick={() => { if (doc) exportIcs(doc); }} disabled={!doc}>
            ICS-Datei (.ics)
          </Button>
          <Button variant="outline" onClick={() => { if (doc) exportExcel(doc); }} disabled={!doc}>
            Excel-Konverter-Format (.xlsx)
          </Button>
        </div>
        <p className="text-[12px] text-[var(--color-ink-500)]">
          Keine Anmeldung mit IServ? Unter „Weitere Optionen“ oben rechts „JSON-Backup (.json)“ herunterladen und
          im WordPress-Backend unter Einstellungen → Schul-Terminplan → Schuljahre in der
          Karte des jeweiligen Schuljahres hochladen.
        </p>
      </section>

      {/* Import */}
      <section className="space-y-3 border-t pt-4">
        <h3 className="text-[12px] font-semibold text-[var(--color-ink-500)]">
          Import
        </h3>
        <p className="text-[13px] text-[var(--color-ink-500)]">
          ICS-Datei (z.B. Vorjahresplan) in den aktuellen Plan einfügen.
        </p>
        {doc && (
          <>
            <Button variant="outline" onClick={() => fileRef.current?.click()}>
              ICS-Datei wählen
            </Button>
            <input
              ref={fileRef}
              type="file"
              accept=".ics"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void onFile(f);
                e.target.value = '';
              }}
            />
            <IcsImportDialog
              open={icsReport !== null}
              parsed={icsReport?.events ?? []}
              notices={icsReport?.notices}
              categories={doc.categories}
              targetSchoolyear={doc.schoolyear}
              onCancel={() => setIcsReport(null)}
              onConfirm={onImportEvents}
            />
          </>
        )}
      </section>
    </div>
  );
}
