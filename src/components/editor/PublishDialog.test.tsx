import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PublishDialog } from './PublishDialog';
import { createEmptyDoc, usePlannerStore } from '@/stores/planner';
import { useWpSyncStore } from '@/stores/wpSync';

const link = (stage: 'entwurf' | 'genehmigt' | 'oeffentlich') => ({ schoolyearKey: 'sj', schoolyearLabel: 'x', stage, knownVersion: 1 });
const doc = createEmptyDoc('Muster', '2026/27', '2026-08-24', '2026-08-31', '2027-07-16');
const radio = (name: RegExp) => screen.getByRole('radio', { name });

beforeEach(() => {
  usePlannerStore.setState({ doc });
  useWpSyncStore.setState({ syncState: 'idle', config: { enabled: true, baseUrl: 'https://wp.test', links: { [doc.schoolyear.id]: link('entwurf') } } });
});

describe('PublishDialog', () => {
  it('forgets the choice when closed', async () => {
    const { rerender } = render(<PublishDialog open onClose={() => {}} />);
    await userEvent.click(radio(/^Intern/));
    expect(radio(/^Intern/)).toBeChecked();
    rerender(<PublishDialog open={false} onClose={() => {}} />);
    rerender(<PublishDialog open onClose={() => {}} />);
    expect(radio(/unverändert/)).toBeChecked();
  });

  it('after a stage change the new stage is preselected and no stale action is sent', async () => {
    const send = vi.fn().mockResolvedValue('synced');
    useWpSyncStore.setState({ send });
    render(<PublishDialog open onClose={() => {}} />);
    await userEvent.click(radio(/^Intern/));
    useWpSyncStore.setState((s) => ({ config: { ...s.config, links: { [doc.schoolyear.id]: link('genehmigt') } } }));
    expect(await screen.findByRole('radio', { name: /^Intern.*unverändert/ })).toBeChecked();
    await userEvent.click(screen.getByRole('button', { name: /Jetzt veröffentlichen/ }));
    expect(send).toHaveBeenCalledWith(doc, undefined);
  });

  it('says who receives the plan at every stage', () => {
    for (const stage of ['entwurf', 'genehmigt', 'oeffentlich'] as const) {
      useWpSyncStore.setState((s) => ({ config: { ...s.config, links: { [doc.schoolyear.id]: link(stage) } } }));
      const { unmount } = render(<PublishDialog open onClose={() => {}} />);
      expect(screen.getByText(/Alle Berechtigten sehen im Planer jeden gesendeten Stand/)).toBeInTheDocument();
      expect(screen.getByText(/Kalender-Link/)).toBeInTheDocument();
      expect(screen.getByText(/Schulwebsite/)).toBeInTheDocument();
      expect(screen.getByText(/Notizen und Orte/)).toBeInTheDocument();
      expect(screen.queryByText(/Nur für Sie/)).toBeNull();
      unmount();
    }
  });

  it('can go back to a lower stage', async () => {
    const send = vi.fn().mockResolvedValue('synced');
    useWpSyncStore.setState((s) => ({ send, config: { ...s.config, links: { [doc.schoolyear.id]: link('oeffentlich') } } }));
    render(<PublishDialog open onClose={() => {}} />);
    await userEvent.click(radio(/^Entwurf/));
    await userEvent.click(screen.getByRole('button', { name: /Jetzt veröffentlichen/ }));
    expect(send).toHaveBeenCalledWith(doc, 'zurueck-zu-entwurf');
  });
});
