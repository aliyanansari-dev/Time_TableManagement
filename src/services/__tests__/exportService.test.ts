import { describe, expect, it } from 'vitest';
import { INITIAL_DATA } from '../../data/initialData';
import { escapeCsvField, escapeIcsText, exportService, formatUtcStamp } from '../exportService';
import { getPeriods } from '../schedulingService';

const fixedNow = new Date('2026-12-16T10:00:00Z');

function ics() {
  return exportService.generateIcsFeed(
    '3rd',
    INITIAL_DATA.timetable_3rd,
    (year, day) => getPeriods(INITIAL_DATA, year, day),
    fixedNow
  );
}

describe('ICS export', () => {
  it('starts each weekday in the w.e.f. week (Mon 14-09-2026 ... Sat 19-09-2026)', () => {
    const out = ics();
    expect(out).toContain('DTSTART;TZID=Asia/Karachi:20260914T'); // Monday
    expect(out).toContain('BYDAY=MO');
    expect(out).toContain('DTSTART;TZID=Asia/Karachi:20260918T'); // Friday
    expect(out).toContain('BYDAY=FR');
    expect(out).toContain('DTSTART;TZID=Asia/Karachi:20260919T'); // Saturday
    expect(out).toContain('BYDAY=SA');
    expect(out).not.toContain('20260901');
    expect(out).not.toContain('20260906');
  });

  it('has stable UIDs across exports and a real UTC DTSTAMP', () => {
    const a = ics();
    const b = exportService.generateIcsFeed(
      '3rd', INITIAL_DATA.timetable_3rd, (y, d) => getPeriods(INITIAL_DATA, y, d), new Date('2027-01-01T00:00:00Z')
    );
    const uids = (s: string) => s.split('\r\n').filter((l) => l.startsWith('UID:'));
    expect(uids(a)).toEqual(uids(b));
    expect(a).toContain(`DTSTAMP:${formatUtcStamp(fixedNow)}`);
    expect(formatUtcStamp(fixedNow)).toBe('20261216T100000Z');
  });

  it('includes VTIMEZONE, recurrence end, and escaped text', () => {
    const out = ics();
    expect(out).toContain('BEGIN:VTIMEZONE');
    expect(out).toContain('TZID:Asia/Karachi');
    expect(out).toContain('UNTIL=20270629T190000Z');
    expect(escapeIcsText('A,B;C\\D\nE')).toBe('A\\,B\\;C\\\\D\\nE');
    // Location comma must be escaped in the output.
    expect(out).toContain('GCT Bhakkar');
    expect(out.split('\r\n').some((l) => l.startsWith('LOCATION:') && l.includes('\\,'))).toBe(true);
  });
});

describe('CSV export', () => {
  it('escapes quotes and guards formula injection', () => {
    expect(escapeCsvField('a"b')).toBe('"a""b"');
    expect(escapeCsvField('=SUM(A1:A2)')).toBe('"\'=SUM(A1:A2)"');
    expect(escapeCsvField('+cmd')).toBe('"\'+cmd"');
    expect(escapeCsvField('normal')).toBe('"normal"');
  });

  it('exports a header plus rows for all years', () => {
    const csv = exportService.generateCsvReport(INITIAL_DATA);
    const lines = csv.trim().split('\r\n');
    expect(lines[0]).toBe('"Year","Day","Period","Subject","Teacher","Room"');
    expect(lines.some((l) => l.includes('"1st Year"'))).toBe(true);
    expect(lines.some((l) => l.includes('"3rd Year"'))).toBe(true);
    expect(lines.length).toBeGreaterThan(100);
  });
});
