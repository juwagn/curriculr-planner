import { describe, expect, it } from 'vitest';
import type { Holiday, PlanEvent } from '@/types';
import {
  InvalidDocError, dateProblem, describePath, isPlausibleDate, isRealDate, schoolyearDatesProblem,
  shiftRange, todayIso, validateEvent, validateSchoolyear
} from './plan-validation';

const event: PlanEvent = {
  id: 'e', title: 'Konferenz', start: '2026-09-10', end: '2026-09-12', allDay: true, categoryId: 'c', groups: []
};
const sy = {
  label: '2026/27', firstSchoolDay: '2026-08-24', firstTeachingDay: '2026-08-31', lastSchoolDay: '2027-07-16',
  holidays: [] as Holiday[]
};
const holiday: Holiday = { id: 'h', label: 'Herbst', start: '2026-10-12', end: '2026-10-24', type: 'ferien' };

describe('dates', () => {
  it('isRealDate rejects dates outside the calendar', () => {
    expect(isRealDate('2028-02-29')).toBe(true);
    expect(isRealDate('2026-02-30')).toBe(false);
    expect(isRealDate('')).toBe(false);
  });
  it('isPlausibleDate allows the years 2000 to 2100', () => {
    expect(['0026-01-01', '1999-12-31', '2101-01-01'].some(isPlausibleDate)).toBe(false);
    expect(['2000-01-01', '2100-12-31'].every(isPlausibleDate)).toBe(true);
    expect(dateProblem('0026-08-24', 'Startdatum')).toBe('Startdatum: Bitte ein Jahr zwischen 2000 und 2100 angeben.');
  });
  it('todayIso uses the local day', () => {
    expect(todayIso(new Date(2026, 8, 1, 0, 30))).toBe('2026-09-01');
  });
  it('shiftRange keeps the length', () => {
    expect(shiftRange({ start: '2026-09-10', end: '2026-09-12' }, '2026-09-30')).toEqual({ start: '2026-09-30', end: '2026-10-02' });
  });
});

describe('validateEvent', () => {
  const check = (patch: Partial<PlanEvent>) => validateEvent({ ...event, ...patch }, ['c']);
  it('accepts a valid event', () => expect(check({})).toEqual({}));
  it('names each faulty field', () => {
    expect(Object.keys(check({ title: ' ', start: '', end: '' }))).toEqual(['title', 'start', 'end']);
    expect(check({ end: '2026-09-01' }).end).toMatch(/vor dem Startdatum/);
    expect(check({ categoryId: 'x' }).categoryId).toBeDefined();
  });
  it('allows 400 days, not 401', () => {
    expect(check({ start: '2026-01-01', end: '2027-02-04' })).toEqual({});
    expect(check({ start: '2026-01-01', end: '2027-02-05' }).end).toMatch(/400 Tage/);
  });
  it('rejects an end time before the start time only on the same day', () => {
    const timed = { allDay: false, startTime: '14:00', endTime: '09:00' };
    expect(check({ ...timed, end: '2026-09-10' }).endTime).toMatch(/vor der Startzeit/);
    expect(check(timed)).toEqual({});
  });
});

describe('schoolyear', () => {
  it('accepts a normal year', () => expect(validateSchoolyear({ ...sy, holidays: [holiday] })).toBeNull());
  it.each([
    [{ label: ' ' }, 'label'],
    [{ firstSchoolDay: '' }, 'firstSchoolDay'],
    [{ firstSchoolDay: '0026-08-24' }, 'firstSchoolDay'],
    [{ firstTeachingDay: '2026-08-01' }, 'firstTeachingDay'],
    [{ firstTeachingDay: '2027-08-01' }, 'firstTeachingDay'],
    [{ lastSchoolDay: '2026-08-24' }, 'lastSchoolDay'],
    [{ lastSchoolDay: '2028-08-25' }, 'lastSchoolDay'],
    [{ holidays: [{ ...holiday, label: '' }] }, 'h:label'],
    [{ holidays: [{ ...holiday, start: '' }] }, 'h:start'],
    [{ holidays: [{ ...holiday, end: '2026-10-01' }] }, 'h:end']
  ])('rejects %o', (patch, field) => {
    expect(validateSchoolyear({ ...sy, ...patch })?.field).toBe(field);
  });
  it('allows 550 days in the forms, as WordPress does', () => {
    expect(validateSchoolyear({ ...sy, lastSchoolDay: '2028-02-25' })).toBeNull();
    expect(validateSchoolyear({ ...sy, lastSchoolDay: '2028-02-26' })?.message).toMatch(/550 Tage/);
  });
  it('still accepts backups of up to two years', () => {
    expect(schoolyearDatesProblem({ ...sy, lastSchoolDay: '2028-08-24' })).toBeNull();
    expect(schoolyearDatesProblem({ ...sy, lastSchoolDay: '2028-08-25' })?.field).toBe('lastSchoolDay');
  });
  it('schoolyearDatesProblem ignores the order of the teaching day (old backups)', () => {
    expect(schoolyearDatesProblem({ ...sy, firstTeachingDay: '2026-08-01' })).toBeNull();
  });
});

describe('describePath', () => {
  it('names area, number and field', () => {
    expect(describePath(['events', 3, 'end'])).toBe('Termin 4, Feld „Enddatum“');
    expect(describePath(['annotations', 0, 'text'])).toBe('Notiz 1, Feld „Text“');
    expect(describePath(['schoolyear', 'holidays', 0, 'label'])).toBe('Schuljahr, Ferien 1, Feld „Bezeichnung“');
    expect(new InvalidDocError(['meta', 'name']).message).toBe('Plan, Feld „Name“ fehlt oder ist ungültig.');
  });
});
