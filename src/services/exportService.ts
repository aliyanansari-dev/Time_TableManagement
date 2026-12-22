import { Dataset, Period, WeeklyTimetable } from '../types';

/** Escape a text value for iCalendar (RFC 5545 section 3.3.11). */
export function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r\n|\r|\n/g, '\\n');
}

/** Fold a content line to at most 75 octets per physical line. */
export function foldIcsLine(line: string): string {
  const encoder = new TextEncoder();
  if (encoder.encode(line).length <= 75) return line;
  const parts: string[] = [];
  let current = '';
  for (const ch of line) {
    const limit = parts.length === 0 ? 75 : 74; // continuation lines start with a space
    if (encoder.encode(current + ch).length > limit) {
      parts.push(current);
      current = ch;
    } else {
      current += ch;
    }
  }
  if (current) parts.push(current);
  return parts.join('\r\n ');
}

export function formatUtcStamp(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}` +
    `T${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`
  );
}

/** Escape one CSV field, including spreadsheet formula-injection guard. */
export function escapeCsvField(value: string): string {
  let v = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(v)) v = `'${v}`;
  return `"${v.replace(/"/g, '""')}"`;
}

// The revised timetable is effective Monday 14-09-2026, so the first
// occurrence of each weekday is that week: Mon 14th ... Sat 19th.
const BASE_DATES: Record<string, string> = {
  Monday: '20260914',
  Tuesday: '20260915',
  Wednesday: '20260916',
  Thursday: '20260917',
  Friday: '20260918',
  Saturday: '20260919',
};
const DAY_CODES: Record<string, string> = {
  Monday: 'MO', Tuesday: 'TU', Wednesday: 'WE', Thursday: 'TH', Friday: 'FR', Saturday: 'SA',
};
// End of the 2026-27 session (30 Jun 2027, Asia/Karachi) expressed in UTC.
const RECURRENCE_UNTIL_UTC = '20270629T190000Z';

export class ExportService {
  /**
   * Weekly recurring iCalendar export for one year group.
   * Times are Asia/Karachi local times with a VTIMEZONE definition
   * (Pakistan stays on UTC+05:00 year round).
   */
  generateIcsFeed(
    year: string,
    timetableData: WeeklyTimetable,
    periodsContext: (year: string, day: string) => Period[],
    now: Date = new Date()
  ): string {
    const yearTitle = `${year.toUpperCase()} Year CIT`;
    const dtstamp = formatUtcStamp(now);
    const lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//GCT Bhakkar//DAE CIT Timetable//EN',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      `X-WR-CALNAME:${escapeIcsText(`GCT Bhakkar CIT ${yearTitle} Timetable`)}`,
      'X-WR-TIMEZONE:Asia/Karachi',
      'BEGIN:VTIMEZONE',
      'TZID:Asia/Karachi',
      'BEGIN:STANDARD',
      'DTSTART:19700101T000000',
      'TZOFFSETFROM:+0500',
      'TZOFFSETTO:+0500',
      'TZNAME:PKT',
      'END:STANDARD',
      'END:VTIMEZONE',
    ];

    for (const day of Object.keys(BASE_DATES)) {
      const slots = [...(timetableData[day] || [])].sort((a, b) => a.period - b.period);
      const dayPeriods = periodsContext(year, day);
      for (const slot of slots) {
        const p = dayPeriods.find((item) => item.num === slot.period);
        if (!p?.start || !p?.end) continue;
        const startClean = p.start.replace(':', '') + '00';
        const endClean = p.end.replace(':', '') + '00';
        const datePrefix = BASE_DATES[day];
        const uidSubject = slot.subject.toLowerCase().replace(/[^a-z0-9]+/g, '-');
        lines.push(
          'BEGIN:VEVENT',
          `UID:cit-${year}-${day.toLowerCase()}-${slot.period}-${uidSubject}@gctbhakkar.edu.pk`,
          `DTSTAMP:${dtstamp}`,
          `DTSTART;TZID=Asia/Karachi:${datePrefix}T${startClean}`,
          `DTEND;TZID=Asia/Karachi:${datePrefix}T${endClean}`,
          `RRULE:FREQ=WEEKLY;BYDAY=${DAY_CODES[day]};UNTIL=${RECURRENCE_UNTIL_UTC}`,
          `SUMMARY:${escapeIcsText(`${slot.subject} (${yearTitle})`)}`,
          `DESCRIPTION:${escapeIcsText(`Instructor: ${slot.teacher}\nPeriod: ${p.label} (${p.time})\nShift: Afternoon Shift`)}`,
          `LOCATION:${escapeIcsText(`${slot.room}, GCT Bhakkar`)}`,
          'STATUS:CONFIRMED',
          'END:VEVENT'
        );
      }
    }

    lines.push('END:VCALENDAR');
    return lines.map(foldIcsLine).join('\r\n') + '\r\n';
  }

  /** Plain CSV of every scheduled slot for all three years. */
  generateCsvReport(dataset: Dataset): string {
    const rows = [['Year', 'Day', 'Period', 'Subject', 'Teacher', 'Room']];
    const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    for (const y of ['1st', '2nd', '3rd'] as const) {
      const tt = (dataset[`timetable_${y}` as keyof Dataset] as WeeklyTimetable) || {};
      for (const d of days) {
        for (const s of [...(tt[d] || [])].sort((a, b) => a.period - b.period)) {
          rows.push([`${y} Year`, d, `Lec ${s.period}`, s.subject, s.teacher, s.room]);
        }
      }
    }
    return rows.map((row) => row.map(escapeCsvField).join(',')).join('\r\n') + '\r\n';
  }

  downloadFile(content: string, filename: string, mimeType: string) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }
}

export const exportService = new ExportService();
