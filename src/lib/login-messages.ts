export const LOGIN_FAILED =
  'Anmeldung fehlgeschlagen. Bitte prüfen Sie, ob die WordPress-Adresse genau stimmt (mit oder ohne „www.“), und versuchen Sie es erneut.';
export const ADDRESS_NOT_STORED =
  'Anmeldung nicht möglich. Die WordPress-Adresse ist in diesem Browser nicht gespeichert, vermutlich ist der Speicher voll. ' +
  'Bitte löschen Sie nicht mehr benötigte Pläne und tragen Sie die Adresse erneut ein.';
export const LOGIN_MOVED = 'Die WordPress-Adresse hat sich geändert. Bitte melden Sie sich erneut an.';

const INCOMPLETE = 'Die Anmeldung bei IServ konnte nicht abgeschlossen werden. Bitte versuchen Sie es erneut.';

/** The codes the plugin puts into #auth_error. */
const REASONS = new Map([
  ['state', 'Die Anmeldung wurde abgebrochen oder hat zu lange gedauert. Bitte versuchen Sie es erneut.'],
  ['token', INCOMPLETE],
  ['nonce', INCOMPLETE],
  ['userinfo', INCOMPLETE],
  ['forbidden', 'Anmeldung abgelehnt. Ihr IServ-Konto hat keine Berechtigung für den Planer. Bitte wenden Sie sich an die Schulleitung.'],
  ['unknown_app', 'Der Planer ist auf WordPress nicht für die Anmeldung eingerichtet. Bitte wenden Sie sich an die Schulleitung.'],
  ['rate_limited', 'Es gab zu viele Anmeldeversuche. Bitte warten Sie einige Minuten und versuchen Sie es erneut.'],
]);

/** Text for a code from the address bar. The code itself is never shown. */
export function describeLoginError(code: string): string {
  return REASONS.get(code) ?? LOGIN_FAILED;
}
