import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from 'sonner';
import { PublishTab } from './PublishTab';
import { createEmptyDoc, usePlannerStore } from '@/stores/planner';
import { useAuthStore } from '@/stores/auth';
import { useWpSyncStore } from '@/stores/wpSync';

vi.mock('sonner', () => ({ toast: { success: vi.fn(), warning: vi.fn(), error: vi.fn(), info: vi.fn() } }));
vi.mock('@/lib/wp-sync', () => ({ postProfileMap: vi.fn(), testConnection: vi.fn(), pushDoc: vi.fn(), fetchDoc: vi.fn() }));
import { postProfileMap, testConnection } from '@/lib/wp-sync';

const doc = createEmptyDoc('Muster', '2026/27', '2026-08-24', '2026-08-31', '2027-07-16');
const id = doc.schoolyear.id;
const link = { schoolyearKey: 'sj', schoolyearLabel: 'x', stage: 'entwurf' as const, knownVersion: 1 };
const store = () => useWpSyncStore.getState();

async function uploadIcs(container: HTMLElement, text: string) {
  const file = new File([text], 'a.ics', { type: 'text/calendar' });
  file.text = async () => text;
  await userEvent.upload(container.querySelector<HTMLInputElement>('input[accept=".ics"]')!, file);
}
const event = (day: string, title: string) => `BEGIN:VEVENT\r\nUID:${title}\r\nSUMMARY:${title}\r\nDTSTART;VALUE=DATE:${day}\r\nEND:VEVENT\r\n`;
const ics = (...events: string[]) => `BEGIN:VCALENDAR\r\nVERSION:2.0\r\n${events.join('')}END:VCALENDAR\r\n`;

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  usePlannerStore.setState({ doc: structuredClone(doc) });
  useAuthStore.setState({ status: 'authenticated', token: 'tok', claims: { sub: 'u', name: 'N', groups: [], exp: 9999999999 }, expiresAt: 9999999999, baseUrl: 'https://wp.test' });
  store().setConfig({ enabled: true, baseUrl: 'https://wp.test', links: { [id]: link } });
});

describe('PublishTab: ICS import', () => {
  it('says how many events lie outside the school year', async () => {
    const { container } = render(<PublishTab />);
    await uploadIcs(container, ics(event('20260907', 'Drin'), event('20250106', 'Alt')));
    await userEvent.click(await screen.findByRole('button', { name: '2 Termine übernehmen' }));
    expect(usePlannerStore.getState().doc?.events).toHaveLength(2);
    expect(toast.warning).toHaveBeenCalledWith('2 Termine importiert. 1 davon liegt außerhalb des Schuljahres.');
  });

  it('a single event outside the school year', async () => {
    const { container } = render(<PublishTab />);
    await uploadIcs(container, ics(event('20250106', 'Alt')));
    await userEvent.click(await screen.findByRole('button', { name: '1 Termin übernehmen' }));
    expect(toast.warning).toHaveBeenCalledWith('1 Termin importiert. Er liegt außerhalb des Schuljahres.');
  });

  it('does not claim success if the plan refused the events', async () => {
    usePlannerStore.setState({ addEvents: () => false });
    const { container } = render(<PublishTab />);
    await uploadIcs(container, ics(event('20260907', 'Drin')));
    await userEvent.click(await screen.findByRole('button', { name: '1 Termin übernehmen' }));
    expect(toast.success).not.toHaveBeenCalled();
  });
});

describe('PublishTab: address and key', () => {
  it('typing and taking it back keeps version and stage; a new key resets them', async () => {
    store().patchLink(id, { knownVersion: 7, stage: 'oeffentlich' });
    render(<PublishTab />);
    const address = screen.getByLabelText('WordPress-Adresse');
    await userEvent.type(address, 'x{Backspace}/');
    await userEvent.tab();
    expect(store().config.links[id]).toMatchObject({ knownVersion: 7, stage: 'oeffentlich' });
    expect(store().config.baseUrl).toBe('https://wp.test');
    const key = screen.getByLabelText('Schuljahr-Schlüssel (WP)');
    fireEvent.change(key, { target: { value: '' } });
    fireEvent.blur(key);
    expect(store().config.links[id]).toMatchObject({ schoolyearKey: 'sj', knownVersion: 7 });
    fireEvent.change(key, { target: { value: 'SJ_neu' } });
    expect(store().config.links[id].knownVersion).toBe(7);
    fireEvent.blur(key);
    expect(store().config.links[id]).toMatchObject({ schoolyearKey: 'sj_neu', knownVersion: 0, stage: 'entwurf' });
  });
});

describe('PublishTab: set up calendars', () => {
  const setUp = () => userEvent.click(screen.getByRole('button', { name: /Kalender einrichten/ }));

  it('keeps what changed in the settings meanwhile', async () => {
    vi.mocked(postProfileMap).mockImplementationOnce(async () => {
      store().patchLink(id, { knownVersion: 7 });
      store().setConfig({ ...store().config, links: { ...store().config.links, neu: link } });
      return { status: 'ok', calendars: [{ group: null, label: 'Alle', feedUrl: 'https://wp.test/f.ics' }] };
    });
    render(<PublishTab />);
    await setUp();
    await waitFor(() => expect(store().config.links[id].provisionedCalendars).toHaveLength(1));
    expect(store().config.links[id].knownVersion).toBe(7);
    expect(store().config.links.neu).toBeDefined();
  });

  it('shows why WordPress refused', async () => {
    vi.mocked(postProfileMap).mockResolvedValueOnce({ status: 'error', message: 'Keine Berechtigung', reason: 'forbidden' });
    render(<PublishTab />);
    await setUp();
    expect(await screen.findByText('Keine Berechtigung')).toBeInTheDocument();
    expect(useAuthStore.getState().status).toBe('authenticated');
  });
});

describe('PublishTab: calendar links', () => {
  it('says that a link works without login', () => {
    store().patchLink(id, { provisionedCalendars: [{ group: null, label: 'Alle', feedUrl: 'https://wp.test/f.ics' }] });
    render(<PublishTab />);
    expect(screen.getByText(/kann ihn ohne Anmeldung nutzen.*alle Termine sehen dürfen/)).toBeInTheDocument();
  });
});

describe('PublishTab: requests', () => {
  it('sends nothing if the login belongs to another address', async () => {
    useAuthStore.setState({ baseUrl: 'https://andere.test' });
    render(<PublishTab />);
    await userEvent.click(screen.getByRole('button', { name: 'Verbindung testen' }));
    expect(testConnection).not.toHaveBeenCalled();
    expect(useAuthStore.getState().token).toBeNull();
  });
});
