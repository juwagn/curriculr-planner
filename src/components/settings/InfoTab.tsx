import type { ReactNode } from 'react';
import { APP_VERSION } from '@/lib/app-version';
import { useUiStore } from '@/stores/ui';

const REPO_URL = 'https://github.com/juwagn/curriculr-planner';
const PRIVACY_URL = `${REPO_URL}/blob/main/DATENSCHUTZ.md`;

const linkClass =
  'text-[var(--color-marine-700)] underline underline-offset-2 hover:text-[var(--color-marine-800)] transition-colors';

function ExternalText({ href, children }: { href: string; children: ReactNode }) {
  return <a href={href} className={linkClass} target="_blank" rel="noreferrer">{children}</a>;
}

function Topic({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="space-y-2">
      <h4 className="font-semibold">{title}</h4>
      {children}
    </div>
  );
}

export function InfoTab() {
  const closeSettings = useUiStore((s) => s.closeSettings);
  const openHelp = useUiStore((s) => s.openHelp);

  const showHelp = () => {
    closeSettings();
    openHelp();
  };

  return (
    <div className="max-w-[72ch] space-y-6 text-[14px] leading-5 text-[var(--color-ink-900)]">

      {/* Über */}
      <div className="space-y-3">
        <div className="space-y-1">
          <h3 className="text-[18px] leading-[26px] font-semibold">Curricu:lr Planer</h3>
          <p>Version <span className="tabular-nums">{APP_VERSION}</span></p>
          <p className="text-[var(--color-ink-500)]">Werkzeug für Schulleitungen zum Erstellen des Jahresterminplans.</p>
        </div>
        <p>
          Entwickelt von Julian Wagner. Ehrenamtliches Open-Source-Projekt ohne Supportvertrag.
        </p>
        <ul className="space-y-1">
          <li><ExternalText href={`${REPO_URL}/tree/main/docs/anleitung`}>Anleitungen</ExternalText></li>
          <li><ExternalText href={`${REPO_URL}/blob/main/CHANGELOG.md`}>Änderungsverlauf</ExternalText></li>
          <li><ExternalText href={REPO_URL}>Quellcode auf GitHub</ExternalText></li>
        </ul>
        <p className="text-[var(--color-ink-500)]">
          Lizenz: MPL-2.0. Die Wortmarke Curricu:lr und das Logo sind von der Lizenz ausgenommen.{' '}
          <ExternalText href={`${import.meta.env.BASE_URL}third-party-licenses.txt`}>Lizenzen fremder Bestandteile</ExternalText>
        </p>
      </div>

      {/* Datenschutz — legally required, do NOT remove or abridge */}
      <div className="space-y-5 border-t border-[var(--color-ink-200)] pt-4">
        <div className="space-y-1">
          <h3 className="text-[18px] leading-[26px] font-semibold">Datenschutz und Entwicklung mit KI</h3>
          <p className="text-[var(--color-ink-500)]">
            Verantwortlich für den Einsatz ist die jeweilige Schule. Rechtsgrundlage und Ansprechpersonen stehen in
            ihrem Datenschutzkonzept.
          </p>
        </div>

        <Topic title="Auf diesem Gerät">
          <p>
            Pläne liegen im Speicher dieses Browsers (<code>localStorage</code>), bis Sie sie löschen. Dort stehen auch
            Ansichtseinstellungen, WordPress-Adresse, Verknüpfungen und Kalender-Links.
          </p>
          <p>
            Die Anmeldung liegt mit der zugehörigen WordPress-Adresse im <code>sessionStorage</code>, bis Sie sich abmelden oder den Tab schließen.
            IServ-Passwörter erhält der Planer nicht.
          </p>
        </Topic>

        <Topic title="WordPress der eigenen Schule">
          <p>
            Ohne Verbindung sendet der Planer keine Pläne. Mit Verbindung nennt IServ der Schule Ihre Kennung, Ihren
            Anzeigenamen und freigegebene Gruppen.
          </p>
          <p>
            Beim Veröffentlichen speichert WordPress den Plan. Zu jeder Version gehören IServ-Kennung, Name und
            Zeitpunkt. Je Schuljahr bleiben bis zu 50 Versionen erhalten. Wo WordPress betrieben wird, legt die
            Schule fest.
          </p>
        </Topic>

        <Topic title="Kalender-Links">
          <p>
            Wer einen Kalender-Link kennt, kann ihn ohne Anmeldung nutzen. Senden Sie nur Inhalte, die alle
            Berechtigten sehen dürfen. Schreiben Sie nichts Vertrauliches in Titel, Ort oder Notizen.
          </p>
        </Topic>

        <Topic title="Weitere Verbindungen">
          <p>
            Die Oberfläche lädt von <strong>GitHub Pages</strong> (GitHub/Microsoft, USA). Dabei wird Ihre IP-Adresse in
            ein Drittland übertragen. Plandaten gehen nicht dorthin.
          </p>
          <p>
            <strong>Ferien &amp; Feiertage abrufen</strong> fragt den Dienst OpenHolidays (openholidaysapi.org).
            Übertragen werden IP-Adresse, Bundesland und Zeitraum. Der Abruf startet nur auf Klick.
          </p>
        </Topic>

        <Topic title="Daten löschen">
          <p>
            Klicken Sie in der Kopfzeile auf den Plan-Namen. Dort löschen Sie einzelne Pläne oder wählen{' '}
            <strong>Alle lokalen Daten löschen</strong>. Den Plan auf WordPress löscht die Administration Ihrer Schule.
          </p>
          <p>Mehr dazu: <ExternalText href={PRIVACY_URL}>Beschreibung der Datenverarbeitung</ExternalText></p>
        </Topic>

        <div className="space-y-1 rounded-[var(--radius-default)] border border-[var(--color-ink-200)] bg-[var(--color-paper-bg)] p-4">
          <h4 className="font-semibold">Entwicklung mit KI („Vibecoding“)</h4>
          <p>
            Planer und WordPress-Plugin entstehen mit KI-gestützter Softwareentwicklung. Vor dem Einsatz mit
            personenbezogenen Daten sind Tests, übliche Sorgfalt und eine datenschutzrechtliche Bewertung nötig.
          </p>
        </div>
      </div>

      <footer className="border-t border-[var(--color-ink-200)] pt-3 text-[12px] leading-4 text-[var(--color-ink-500)]">
        Teil der Curricu:lr-Familie · Version <span className="tabular-nums">{APP_VERSION}</span> ·{' '}
        <ExternalText href={PRIVACY_URL}>Datenschutz</ExternalText> ·{' '}
        <button type="button" onClick={showHelp} className={`${linkClass} min-h-6 pointer-coarse:min-h-11`}>Hilfe</button>
      </footer>
    </div>
  );
}
