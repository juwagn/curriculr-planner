import { useState } from 'react';
import { usePlannerStore } from '@/stores/planner';
import { useWpSyncStore } from '@/stores/wpSync';
import { useAuthStore } from '@/stores/auth';
import { endSessionIfExpired, wpAccess } from '@/stores/wp-session';
import { useUiStore } from '@/stores/ui';
import { startIservLogin } from '@/lib/wp-auth-actions';
import { STAGE_DESCRIPTION, STAGE_LABELS, type WpStage } from '@/lib/wp-stage';
import { fetchLatestRevision, type LatestRevision } from '@/lib/wp-sync';
import { relativeTime } from '@/hooks/usePresence';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { ExternalLink } from 'lucide-react';
import { toast } from 'sonner';
import { FORBIDDEN, SESSION_EXPIRED } from '@/lib/wp-messages';
import { PublishDialog } from './PublishDialog';
import { PublishNotice } from '@/components/sync/PublishNotice';

const STAGE_COLOR: Record<WpStage, string> = {
  entwurf:     'var(--color-warning)',
  genehmigt:   'var(--color-marine-500)',
  oeffentlich: 'var(--color-status-green)',
};

function formatPushedAt(iso: string): string {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  const today = new Date();
  const isToday = d.toDateString() === today.toDateString();
  const time = d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
  return isToday
    ? `heute, ${time} Uhr`
    : `${d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' })}, ${time} Uhr`;
}

export function StatusBar() {
  const doc          = usePlannerStore((s) => s.doc);
  const openSettings = useUiStore((s) => s.openSettings);

  const config       = useWpSyncStore((s) => s.config);

  const authStatus = useAuthStore((s) => s.status);
  const authClaims = useAuthStore((s) => s.claims);
  const token      = useAuthStore((s) => s.token);

  const [publishOpen, setPublishOpen] = useState(false);
  const [pillOpen, setPillOpen]       = useState(false);
  const [latest, setLatest]           = useState<LatestRevision | null>(null);
  const [latestLoading, setLatestLoading] = useState(false);

  if (!doc) return null;

  const link           = config.links[doc.schoolyear.id];
  const stage          = (link?.stage ?? 'entwurf') as WpStage;
  const isEnabled      = config.enabled && !!link;
  const isAuthenticated = authStatus === 'authenticated';

  async function handlePillOpenChange(open: boolean) {
    setPillOpen(open);
    if (!open || !link || !token) return;
    setLatest(null);
    const access = wpAccess(config);
    if (!access.ok) {
      toast.warning(access.message, { id: 'wp-session' });
      return;
    }
    setLatestLoading(true);
    const rev = await fetchLatestRevision(access.config, link.schoolyearKey, access.token);
    setLatestLoading(false);
    if (rev === 'unauthorized') {
      endSessionIfExpired('expired', token);
      toast.warning(SESSION_EXPIRED, { id: 'wp-session' });
    } else if (rev === 'forbidden') {
      toast.warning(FORBIDDEN, { id: 'wp-forbidden' });
    } else {
      setLatest(rev);
    }
  }

  const latestRel = latest ? relativeTime(latest.savedAt) : '';
  const latestWhen = latest
    ? (latestRel || new Date(latest.savedAt.replace(' ', 'T')).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }))
    : '';
  const showOwnPush = !!link?.lastPushedAt && (!latest || latest.authorSub !== authClaims?.sub);

  return (
    <>
      <div className="flex flex-wrap items-center gap-3 text-xs">
        {isEnabled ? (
          <>
            <Popover open={pillOpen} onOpenChange={(o) => void handlePillOpenChange(o)}>
              <PopoverTrigger asChild>
                <button className="flex min-h-11 items-center gap-1.5 rounded-[var(--radius-pill)] border border-[var(--cl-line)] px-3 py-1 transition-colors hover:bg-[var(--cl-bg)] lg:min-h-9" style={{ transitionDuration: 'var(--dur-state)' }}>
                  <span
                    aria-hidden
                    className="inline-block size-2 rounded-full"
                    style={{ background: STAGE_COLOR[stage] }}
                  />
                  <span className="font-medium">{STAGE_LABELS[stage]}</span>
                  {link.knownVersion > 0 && (
                    <span className="text-[12px] text-[var(--cl-ink-500)] tabular-nums">· v{link.knownVersion}</span>
                  )}
                  <span className="text-[12px] text-[var(--cl-ink-500)] hidden lg:inline">
                    — {STAGE_DESCRIPTION[stage]}
                  </span>
                </button>
              </PopoverTrigger>
              <PopoverContent align="start" className="text-[var(--color-ink-900)]">
                <div className="flex items-center gap-1.5">
                  <span aria-hidden className="inline-block size-2 rounded-full" style={{ background: STAGE_COLOR[stage] }} />
                  <span className="font-semibold text-[13px]">{STAGE_LABELS[stage]}</span>
                </div>
                <p className="text-[12px] text-[var(--color-ink-500)] -mt-1">{STAGE_DESCRIPTION[stage]}</p>
                <PublishNotice />
                <div className="border-t border-[var(--color-ink-200)] pt-2 space-y-1">
                  {latestLoading && <p className="text-[12px] text-[var(--color-ink-500)]">Lädt…</p>}
                  {!latestLoading && latest && (
                    <p className="text-[12px]">
                      Zuletzt gespeichert von{' '}
                      <strong className="font-semibold">{latest.authorName || 'Unbekannt'}</strong>
                      {latestWhen && <>, {latestWhen}</>} · Version {latest.version}
                    </p>
                  )}
                  {!latestLoading && !latest && (
                    <p className="text-[12px] text-[var(--color-ink-500)]">Keine Speicherhistorie verfügbar.</p>
                  )}
                  {showOwnPush && (
                    <p className="text-[12px] text-[var(--color-ink-500)]">
                      Sie haben zuletzt gesendet: {formatPushedAt(link!.lastPushedAt!)}
                    </p>
                  )}
                </div>
                {stage === 'oeffentlich' && link?.feedUrl && (
                  <a
                    href={link.feedUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1 text-[12px] font-medium underline pt-1"
                    style={{ color: 'var(--color-marine-500)' }}
                  >
                    <ExternalLink className="size-3" aria-hidden /> Live-Kalender öffnen
                  </a>
                )}
              </PopoverContent>
            </Popover>
            {isAuthenticated ? (
              <Button
                size="sm"
                variant="outline"
                onClick={() => setPublishOpen(true)}
                className="h-11 px-3 text-[13px] lg:h-9"
              >
                Veröffentlichen
              </Button>
            ) : (
              <Button
                size="sm"
                variant="outline"
                onClick={() => void startIservLogin(config.baseUrl)}
                className="h-11 px-3 text-[13px] lg:h-9"
              >
                Mit IServ anmelden
              </Button>
            )}
          </>
        ) : (
          <button
            onClick={() => openSettings('publish')}
            className="min-h-11 px-1 text-[12px] text-[var(--cl-ink-500)] underline hover:text-[var(--cl-ink-900)] lg:min-h-9"
            style={{ transitionDuration: 'var(--dur-state)' }}
          >
            Nicht verbunden
          </button>
        )}
      </div>

      <PublishDialog open={publishOpen} onClose={() => setPublishOpen(false)} />

    </>
  );
}
