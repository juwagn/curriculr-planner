import { Component, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { downloadText } from '@/lib/download';
import { storage } from '@/lib/storage';
import { flushPendingSave, usePlannerStore } from '@/stores/planner';

interface Props {
  children: ReactNode;
  /** Replaceable for tests. */
  reload?: () => void;
}

interface State {
  failed: boolean;
  /** The open plan has changes that could not be stored; they exist only in memory. */
  unsaved: boolean;
}

/** Replaces the blank page after a rendering error. Nothing here deletes data. */
export class AppErrorBoundary extends Component<Props, State> {
  state: State = { failed: false, unsaved: false };

  static getDerivedStateFromError(): Partial<State> {
    return { failed: true };
  }

  componentDidCatch() {
    this.setState({ unsaved: !flushPendingSave() });
  }

  private reload = () => {
    flushPendingSave();
    (this.props.reload ?? (() => window.location.reload()))();
  };

  private downloadUnsaved = () => {
    downloadText(JSON.stringify(usePlannerStore.getState().doc, null, 2), 'curriculr-ungespeicherter-stand.json');
  };

  private toPlanSelection = async () => {
    await storage.setActiveDoc(null);
    this.reload();
  };

  private downloadRaw = async () => {
    const id = await storage.getActiveDoc();
    const raw = id ? storage.getRawDoc(id) : null;
    if (id && raw) downloadText(raw, `curriculr-rohdaten-${id}.json`);
  };

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="flex min-h-[100dvh] items-center justify-center bg-[var(--cl-bg)] p-6 text-[var(--cl-ink-900)]">
        <div role="alert" className="max-w-xl space-y-4 rounded-[var(--radius-card)] border border-[var(--cl-line)] bg-[var(--cl-surface)] p-6">
          <h1 className="text-[18px] font-semibold leading-[26px]">Der Plan lässt sich nicht anzeigen</h1>
          <p className="text-[15px] leading-6">
            Bei der Darstellung ist ein Fehler aufgetreten. Ihre gespeicherten Pläne sind weiterhin in diesem
            Browser vorhanden. Laden Sie die Seite neu oder öffnen Sie einen anderen Plan.
          </p>
          {this.state.unsaved && (
            <p className="text-[15px] font-semibold leading-6">
              Ihre letzten Änderungen sind nicht gespeichert. Laden Sie sie herunter, bevor Sie die Seite verlassen.
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            {this.state.unsaved && (
              <Button variant="outline" className="min-h-9 pointer-coarse:min-h-11" onClick={this.downloadUnsaved}>
                Ungespeicherten Stand herunterladen
              </Button>
            )}
            <Button className="min-h-9 pointer-coarse:min-h-11" onClick={this.reload}>Neu laden</Button>
            <Button variant="outline" className="min-h-9 pointer-coarse:min-h-11" onClick={() => void this.toPlanSelection()}>
              Zur Planauswahl
            </Button>
            <Button variant="outline" className="min-h-9 pointer-coarse:min-h-11" onClick={() => void this.downloadRaw()}>
              Rohdaten herunterladen
            </Button>
          </div>
        </div>
      </main>
    );
  }
}
