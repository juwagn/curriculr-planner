import { describe, it, expect } from 'vitest';
import { mapToEvents, parseIcs, parseIcsWithReport } from './ics-import';
import { buildIcs } from './ics-export';
import { createDemoDoc } from './demo';

const event = (...lines: string[]) => ['BEGIN:VEVENT', 'UID:a@muster', 'SUMMARY:Konferenz', ...lines, 'END:VEVENT'];
const cal = (...lines: string[]) => ['BEGIN:VCALENDAR', 'VERSION:2.0', ...lines, 'END:VCALENDAR'].join('\r\n');
const one = (...lines: string[]) => parseIcs(cal(...event(...lines)))[0]!;
const starts = (...lines: string[]) => parseIcs(cal(...event(...lines))).map((e) => e.start);

describe('parseIcs: times', () => {
  it('converts UTC to German time in summer and winter', () => {
    expect(one('DTSTART:20260915T120000Z', 'DTEND:20260915T140000Z')).toMatchObject({ startTime: '14:00', endTime: '16:00' });
    expect(one('DTSTART:20270115T120000Z', 'DTEND:20270115T140000Z')).toMatchObject({ startTime: '13:00', endTime: '15:00' });
  });

  it('changes the date when the conversion passes midnight', () => {
    expect(one('DTSTART:20260915T223000Z', 'DTEND:20260915T233000Z')).toMatchObject({ start: '2026-09-16', startTime: '00:30', end: '2026-09-16', endTime: '01:30' });
  });

  it('is correct in the hours around the clock change', () => {
    expect(one('DTSTART:20261025T003000Z', 'DTEND:20261025T013000Z')).toMatchObject({ startTime: '02:30' });
    expect(one('DTSTART:20270328T003000Z', 'DTEND:20270328T010000Z')).toMatchObject({ startTime: '01:30', endTime: '03:00' });
  });

  it('converts other time zones and keeps German and local times', () => {
    expect(one('DTSTART;TZID=America/New_York:20260915T090000', 'DTEND;TZID=America/New_York:20260915T100000')).toMatchObject({ startTime: '15:00', endTime: '16:00' });
    expect(one('DTSTART;TZID=Europe/Berlin:20260915T090000', 'DTEND;TZID=Europe/Berlin:20260915T100000')).toMatchObject({ startTime: '09:00', endTime: '10:00' });
    expect(one('DTSTART:20260915T090000', 'DTEND:20260915T100000')).toMatchObject({ startTime: '09:00', endTime: '10:00' });
  });

  it('reads quoted parameters that contain colons and semicolons', () => {
    const { events, notices } = parseIcsWithReport(cal(...event(
      'DTSTART;TZID="(UTC+01:00) Amsterdam, Berlin; Bern":20260915T090000', 'DTEND;TZID="(UTC+01:00) Amsterdam, Berlin; Bern":20260915T100000')));
    expect(events[0]).toMatchObject({ start: '2026-09-15', startTime: '09:00', endTime: '10:00' });
    expect(notices).toEqual([]);
  });

  it('keeps the time of an unknown zone and says so', () => {
    const { events, notices } = parseIcsWithReport(cal(...event('DTSTART;TZID=Musterzeit:20260915T090000', 'DTEND;TZID=Musterzeit:20260915T100000')));
    expect(events[0]).toMatchObject({ startTime: '09:00' });
    expect(notices).toEqual(['Zeitzone „Musterzeit“ ist unbekannt. Die Uhrzeiten wurden unverändert übernommen.']);
  });
});

describe('parseIcs: end of an event', () => {
  it('evaluates DURATION', () => {
    expect(one('DTSTART:20260915T090000', 'DURATION:PT1H30M')).toMatchObject({ endTime: '10:30', end: '2026-09-15' });
    expect(one('DTSTART;VALUE=DATE:20260915', 'DURATION:P3D')).toMatchObject({ allDay: true, end: '2026-09-17' });
  });

  it('accepts DTEND equal to DTSTART as a one-day event', () => {
    expect(one('DTSTART;VALUE=DATE:20260915', 'DTEND;VALUE=DATE:20260915')).toMatchObject({ start: '2026-09-15', end: '2026-09-15' });
  });

  it('ends at 23:59 of the day before instead of 00:00', () => {
    expect(one('DTSTART:20260915T190000', 'DTEND:20260916T000000')).toMatchObject({ end: '2026-09-15', endTime: '23:59' });
  });

  it('keeps the start time and reports a missing or reversed end', () => {
    const missing = parseIcsWithReport(cal(...event('DTSTART:20260915T090000')));
    expect(missing.events[0]).toMatchObject({ allDay: false, startTime: '09:00', endTime: '09:00' });
    expect(missing.notices).toHaveLength(1);
    const reversed = parseIcsWithReport(cal(...event('DTSTART:20260915T090000', 'DTEND:20260914T080000')));
    expect(reversed.events[0]).toMatchObject({ end: '2026-09-15', endTime: '09:00' });
    expect(reversed.notices[0]).toContain('Ende lag vor dem Beginn');
  });
});

describe('parseIcs: structure', () => {
  it('ignores reminders inside an event', () => {
    expect(one('DTSTART;VALUE=DATE:20260915', 'DESCRIPTION:Aula', 'BEGIN:VALARM', 'DESCRIPTION:Erinnerung', 'DURATION:PT5M', 'END:VALARM', 'LOCATION:Haus A'))
      .toMatchObject({ description: 'Aula', location: 'Haus A' });
  });

  it('does not care about upper and lower case', () => {
    const text = 'begin:vcalendar\nBegin:VEvent\nsummary:Fest\ndtstart;value=date:20260915\nend:vevent\nend:vcalendar';
    expect(parseIcs(text)).toMatchObject([{ summary: 'Fest', start: '2026-09-15' }]);
  });

  it('unescapes in one pass', () => {
    expect(one('DTSTART;VALUE=DATE:20260915', 'DESCRIPTION:C:\\\\neu\\nZeile\\, zwei\\; drei')).toMatchObject({ description: 'C:\\neu\nZeile, zwei; drei' });
  });

  it('keeps an escaped comma inside a category', () => {
    expect(one('DTSTART;VALUE=DATE:20260915', 'CATEGORIES:Eltern\\, Kinder,Fest').categories).toEqual(['Eltern, Kinder', 'Fest']);
  });

  it('skips and reports cancelled, invalid, far-off and overlong entries but keeps the rest', () => {
    const { events, notices } = parseIcsWithReport(cal(
      ...event('DTSTART;VALUE=DATE:20260915', 'STATUS:CANCELLED'),
      ...event('DTSTART;VALUE=DATE:20260230'),
      ...event('DTSTART:Quatsch'),
      ...event(),
      ...event('DTSTART;VALUE=DATE:00260915', 'DTEND;VALUE=DATE:20260916'),
      ...event('DTSTART;VALUE=DATE:20260915', 'DTEND;VALUE=DATE:20291001'),
      ...event('DTSTART:20260915T080000Z', 'DTEND:99991231T235900Z'),
      ...event('DTSTART;VALUE=DATE:20261001')
    ));
    expect(events.map((e) => e.start)).toEqual(['2026-10-01']);
    expect(notices).toEqual([
      '„Konferenz“ (15.09.2026): abgesagt, nicht übernommen.',
      '„Konferenz“: ohne gültiges Datum, nicht übernommen.',
      '„Konferenz“ (15.09.0026): Datum liegt außerhalb der Jahre 2000 bis 2100, nicht übernommen.',
      '„Konferenz“ (15.09.2026): dauert länger als 400 Tage, nicht übernommen.'
    ]);
  });
});

describe('parseIcs: series', () => {
  it('repeats weekly on several days until a date', () => {
    expect(starts('DTSTART;VALUE=DATE:20260901', 'RRULE:FREQ=WEEKLY;BYDAY=TU,TH;UNTIL=20260910')).toEqual(['2026-09-01', '2026-09-03', '2026-09-08', '2026-09-10']);
  });

  it('respects the interval and the count', () => {
    expect(starts('DTSTART;VALUE=DATE:20260901', 'RRULE:FREQ=WEEKLY;INTERVAL=2;COUNT=3')).toEqual(['2026-09-01', '2026-09-15', '2026-09-29']);
    expect(starts('DTSTART;VALUE=DATE:20260901', 'RRULE:FREQ=DAILY;COUNT=3')).toEqual(['2026-09-01', '2026-09-02', '2026-09-03']);
  });

  it('keeps the local time of a series across the clock change', () => {
    const events = parseIcs(cal(...event('DTSTART;TZID=Europe/Berlin:20261020T180000', 'DTEND;TZID=Europe/Berlin:20261020T200000', 'RRULE:FREQ=WEEKLY;UNTIL=20261027T170000Z')));
    expect(events.map((e) => [e.start, e.startTime, e.endTime])).toEqual([['2026-10-20', '18:00', '20:00'], ['2026-10-27', '18:00', '20:00']]);
  });

  it('leaves out EXDATE and adds RDATE', () => {
    expect(starts('DTSTART:20260901T080000', 'DTEND:20260901T090000', 'RRULE:FREQ=WEEKLY;COUNT=3', 'EXDATE:20260908T080000', 'RDATE:20260910T080000')).toEqual(['2026-09-01', '2026-09-15', '2026-09-10']);
  });

  it('replaces single appointments through RECURRENCE-ID and drops cancelled ones', () => {
    const { events, notices } = parseIcsWithReport(cal(
      ...event('DTSTART:20260901T080000', 'DTEND:20260901T090000', 'RRULE:FREQ=WEEKLY;COUNT=3'),
      ...event('RECURRENCE-ID:20260908T080000', 'DTSTART:20260909T100000', 'DTEND:20260909T110000'),
      ...event('RECURRENCE-ID:20260915T080000', 'DTSTART:20260915T080000', 'DTEND:20260915T090000', 'STATUS:CANCELLED')
    ));
    expect(events.map((e) => [e.start, e.startTime])).toEqual([['2026-09-01', '08:00'], ['2026-09-09', '10:00']]);
    expect(notices).toHaveLength(1);
  });

  it('stops an endless series at the limit and says so', () => {
    const { events, notices } = parseIcsWithReport(cal(...event('DTSTART;VALUE=DATE:20260901', 'RRULE:FREQ=DAILY')));
    expect(events).toHaveLength(400);
    expect(notices[0]).toContain('mehr als 400 Termine. Übernommen bis 05.10.2027');
  });

  it('takes only the first appointment of an unsupported rule and says so', () => {
    const { events, notices } = parseIcsWithReport(cal(...event('DTSTART;VALUE=DATE:20260901', 'RRULE:FREQ=YEARLY;BYWEEKNO=36')));
    expect(events.map((e) => e.start)).toEqual(['2026-09-01']);
    expect(notices[0]).toContain('Nur der erste Termin wurde übernommen');
  });
});

describe('re-import of the own export', () => {
  it('returns the same events without repeating the groups in the notes', () => {
    const doc = createDemoDoc();
    const { events, notices } = parseIcsWithReport(buildIcs(doc));
    const strip = (list: typeof doc.events) => list.map((e) => ({ ...e, id: '' }));
    expect(notices).toEqual([]);
    expect(strip(mapToEvents(events, doc.categories, 'x'))).toEqual(strip(doc.events));
  });
});
