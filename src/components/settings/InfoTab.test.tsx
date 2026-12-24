import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { APP_VERSION } from '@/lib/app-version';
import { useUiStore } from '@/stores/ui';
import { InfoTab } from './InfoTab';

describe('InfoTab', () => {
  beforeEach(() => {
    useUiStore.setState({ settingsModalOpen: true, helpOpen: false });
    render(<InfoTab />);
  });

  it('keeps the required privacy and AI section', () => {
    expect(screen.getByRole('heading', { name: 'Datenschutz und Entwicklung mit KI' })).toBeInTheDocument();
    for (const name of ['Auf diesem Gerät', 'WordPress der eigenen Schule', 'Kalender-Links', 'Weitere Verbindungen', 'Daten löschen', /Entwicklung mit KI \(/]) {
      expect(screen.getByRole('heading', { level: 4, name })).toBeInTheDocument();
    }
    expect(document.body).toHaveTextContent(/localStorage.*sessionStorage.*50 Versionen.*GitHub Pages.*openholidaysapi\.org/);
  });

  it('shows version, license and the family footer', () => {
    expect(document.body).toHaveTextContent(`Teil der Curricu:lr-Familie · Version ${APP_VERSION} · Datenschutz · Hilfe`);
    expect(document.body).toHaveTextContent('MPL-2.0. Die Wortmarke Curricu:lr und das Logo sind von der Lizenz ausgenommen.');
    expect(screen.getByRole('link', { name: 'Lizenzen fremder Bestandteile' })).toHaveAttribute('href', expect.stringMatching(/\/third-party-licenses\.txt$/));
    expect(screen.getByRole('link', { name: 'Datenschutz' })).toHaveAttribute('href', expect.stringMatching(/DATENSCHUTZ\.md$/));
  });

  it('switches from the settings to the help', () => {
    fireEvent.click(screen.getByRole('button', { name: 'Hilfe' }));
    expect(useUiStore.getState()).toMatchObject({ settingsModalOpen: false, helpOpen: true });
  });
});
