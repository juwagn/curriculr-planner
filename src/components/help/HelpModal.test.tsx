import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { useUiStore } from '@/stores/ui';
import { SettingsModal } from '@/components/settings/SettingsModal';
import { GUIDE_BASE_URL, HELP_SECTIONS } from './help-content';
import { HelpModal } from './HelpModal';

describe('HelpModal', () => {
  beforeEach(() => {
    useUiStore.setState({ helpOpen: true, tourPending: false });
  });

  it('renders when helpOpen is true', () => {
    render(<HelpModal />);
    expect(screen.getByText('Hilfe')).toBeInTheDocument();
  });

  it('does not render when helpOpen is false', () => {
    useUiStore.setState({ helpOpen: false });
    render(<HelpModal />);
    expect(screen.queryByText('Hilfe')).not.toBeInTheDocument();
  });

  it('shows Erste Schritte section by default', () => {
    render(<HelpModal />);
    expect(screen.getByTestId('section-start')).toBeInTheDocument();
  });

  it('switches to Termine section on nav click', () => {
    render(<HelpModal />);
    fireEvent.click(screen.getByRole('button', { name: /Termine & Kategorien/i }));
    expect(screen.getByTestId('section-events')).toBeInTheDocument();
  });

  it('switches to Ansichten section on nav click', () => {
    render(<HelpModal />);
    fireEvent.click(screen.getByRole('button', { name: /Ansichten/i }));
    expect(screen.getByTestId('section-views')).toBeInTheDocument();
  });

  it('switches to Vorlagen section on nav click', () => {
    render(<HelpModal />);
    fireEvent.click(screen.getByRole('button', { name: /Vorlagen/i }));
    expect(screen.getByTestId('section-templates')).toBeInTheDocument();
  });

  it('switches to Export section on nav click', () => {
    render(<HelpModal />);
    fireEvent.click(screen.getByRole('button', { name: /Export & Backup/i }));
    expect(screen.getByTestId('section-export')).toBeInTheDocument();
  });

  it('marks the active topic via aria-current', () => {
    render(<HelpModal />);
    fireEvent.click(screen.getByRole('button', { name: /Ansichten/i }));
    expect(screen.getByRole('button', { name: /Ansichten/i })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('button', { name: /Erste Schritte/i })).not.toHaveAttribute('aria-current');
  });

  it('tour CTA closes help and sets tourPending', () => {
    render(<HelpModal />);
    fireEvent.click(screen.getByRole('button', { name: /Geführte Tour starten/i }));
    expect(useUiStore.getState().helpOpen).toBe(false);
    expect(useUiStore.getState().tourPending).toBe(true);
  });

  it.each(HELP_SECTIONS.map((section) => [section.label, section]))('shows %s with a link to its guide', (label, section) => {
    render(<HelpModal />);
    fireEvent.click(screen.getByRole('button', { name: label }));
    const content = screen.getByTestId(`section-${section.id}`);
    expect(within(content).getByRole('heading', { level: 2, name: label })).toBeInTheDocument();
    expect(content).not.toHaveTextContent(/\*\*|`/);
    expect(within(content).getByRole('link', { name: /Ausführliche Anleitung/ }))
      .toHaveAttribute('href', `${GUIDE_BASE_URL}/${section.guide}`);
  });
});

describe('HELP_SECTIONS', () => {
  const texts = HELP_SECTIONS.flatMap((s) => [s.intro, ...s.topics.flatMap((t) => [t.title, ...t.paragraphs])]);

  it('names only settings pages that exist', () => {
    useUiStore.setState({ settingsModalOpen: true });
    render(<SettingsModal />);
    const nav = screen.getByRole('navigation', { name: 'Einstellungs-Navigation' });
    const pages = within(nav).getAllByRole('button').map((b) => b.textContent);
    useUiStore.setState({ settingsModalOpen: false });
    const named = [...texts.join('\n').matchAll(/\*\*Einstellungen → ([^*]+)\*\*/g)].map((m) => m[1]);
    expect(named.length).toBeGreaterThan(5);
    for (const page of named) expect(pages).toContain(page);
  });

  it('links only to guides that exist', () => {
    const guides = Object.keys(import.meta.glob('/docs/anleitung/*.md')).map((path) => path.split('/').pop());
    for (const { guide } of HELP_SECTIONS) expect(guides).toContain(guide);
  });

  it('addresses users formally and without symbols', () => {
    expect(texts.join(' ')).not.toMatch(/\b(du|dein\w*|dir|dich)\b|[!⌨⇧⚠]|\p{Extended_Pictographic}/iu);
  });

  it('keeps sentences below 20 words', () => {
    const sentences = texts.flatMap((t) => t.split(/(?<=[.:])\s+/));
    expect(sentences.filter((s) => s.split(/\s+/).filter((w) => /\p{L}|\d/u.test(w)).length >= 20)).toEqual([]);
  });
});
