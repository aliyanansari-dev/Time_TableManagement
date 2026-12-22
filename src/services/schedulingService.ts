import { Dataset, Period, Teacher, TimetableSlot, WeeklyTimetable } from '../types';

export const YEARS = ['1st', '2nd', '3rd'] as const;
export const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;

export interface SlotTime { start: number; end: number; label: string; time: string }
export interface AuditResult {
  score: number;
  teacherClashes: string[];
  roomClashes: string[];
  overloads: Array<{ teacher: string; load: number }>;
  totalClashes: number;
}

export function getPeriods(dataset: Dataset, year: string, day: string): Period[] {
  if (day === 'Friday' && dataset.fridayPeriods) return dataset.fridayPeriods;
  if (year === '1st' && dataset.periods_1st) return dataset.periods_1st;
  return dataset.periods;
}

export function toMinutes(hhmm?: string): number | null {
  if (!hhmm) return null;
  const [h, m] = hhmm.split(':').map(Number);
  return Number.isFinite(h) && Number.isFinite(m) ? h * 60 + m : null;
}

export function slotTime(dataset: Dataset, year: string, day: string, period: number): SlotTime | null {
  const p = getPeriods(dataset, year, day).find((item) => item.num === period && !item.isBreak);
  const start = toMinutes(p?.start);
  const end = toMinutes(p?.end);
  if (!p || start === null || end === null) return null;
  return { start, end, label: p.label, time: p.time };
}

export function overlaps(a: SlotTime, b: SlotTime): boolean {
  return a.start < b.end && b.start < a.end;
}

const norm = (s: string) => s.trim().toLowerCase();
export const sameTeacher = (a: string, b: string) => !!a && !!b && norm(a) === norm(b);

/** Split a combined room label like "Room-6/Software Lab" into its rooms. */
export function roomParts(room: string): string[] {
  return room.split('/').map(norm).filter(Boolean);
}

/** True when two room labels share a physical room (combined labels overlap each part). */
export function roomsOverlap(a: string, b: string): boolean {
  if (!a || !b) return false;
  const partsB = new Set(roomParts(b));
  return roomParts(a).some((part) => partsB.has(part));
}

/** Exact room-label match for usage counting, so a combined slot counts once, under its own label. */
export const sameRoomLabel = (a: string, b: string) => !!a && !!b && norm(a) === norm(b);

export function timetableFor(dataset: Dataset, year: string): WeeklyTimetable {
  return (dataset[`timetable_${year}` as keyof Dataset] as WeeklyTimetable) || {};
}

interface PlacedSlot { year: string; day: string; slot: TimetableSlot; time: SlotTime }

function allPlacedSlots(dataset: Dataset): PlacedSlot[] {
  const placed: PlacedSlot[] = [];
  for (const year of YEARS) {
    const tt = timetableFor(dataset, year);
    for (const day of DAYS) {
      for (const slot of tt[day] || []) {
        const time = slotTime(dataset, year, day, slot.period);
        if (time) placed.push({ year, day, slot, time });
      }
    }
  }
  return placed;
}

export class SchedulingService {
  /**
   * Check a proposed slot against every year by actual clock time.
   * 1st Year runs 40 minutes earlier, so period numbers alone are not comparable.
   * The existing slot at the same year/day/period (the one being edited) is ignored.
   */
  checkConflicts(targetYear: string, day: string, period: number, teacher: string, room: string, dataset: Dataset) {
    const conflicts: string[] = [];
    const target = slotTime(dataset, targetYear, day, period);
    if (!target) return { hasConflict: false, conflicts };

    for (const year of YEARS) {
      const tt = timetableFor(dataset, year);
      for (const s of tt[day] || []) {
        if (year === targetYear && s.period === period) continue;
        const other = slotTime(dataset, year, day, s.period);
        if (!other || !overlaps(target, other)) continue;
        if (sameTeacher(s.teacher, teacher)) {
          conflicts.push(
            `Teacher clash: ${teacher} already teaches ${year} Year ${s.subject} on ${day} ${other.time} (${s.room})`
          );
        }
        if (roomsOverlap(s.room, room)) {
          conflicts.push(
            `Room clash: ${room} is already used by ${year} Year ${s.subject} on ${day} ${other.time} (${s.teacher})`
          );
        }
      }
    }
    return { hasConflict: conflicts.length > 0, conflicts };
  }

  /**
   * Real audit of the current timetable: every overlapping teacher/room pair
   * (by clock time) plus teachers over 20 periods/week.
   * Score = 100 - 10 per clash - 5 per overloaded teacher, clamped to 0-100.
   */
  auditTimetable(dataset: Dataset): AuditResult {
    const placed = allPlacedSlots(dataset);
    const teacherClashes: string[] = [];
    const roomClashes: string[] = [];

    for (let i = 0; i < placed.length; i++) {
      for (let j = i + 1; j < placed.length; j++) {
        const a = placed[i];
        const b = placed[j];
        if (a.day !== b.day || !overlaps(a.time, b.time)) continue;
        const when = `${a.day} ${a.time.time} / ${b.time.time}`;
        if (sameTeacher(a.slot.teacher, b.slot.teacher)) {
          teacherClashes.push(
            `${a.slot.teacher}: ${a.year} Year ${a.slot.subject} (${a.slot.room}) overlaps ${b.year} Year ${b.slot.subject} (${b.slot.room}), ${when}`
          );
        }
        if (roomsOverlap(a.slot.room, b.slot.room)) {
          roomClashes.push(
            `${a.slot.room} / ${b.slot.room}: ${a.year} Year ${a.slot.subject} (${a.slot.teacher}) overlaps ${b.year} Year ${b.slot.subject} (${b.slot.teacher}), ${when}`
          );
        }
      }
    }

    const loads = new Map<string, number>();
    for (const { slot } of placed) loads.set(slot.teacher, (loads.get(slot.teacher) || 0) + 1);
    const overloads = [...loads.entries()]
      .filter(([, load]) => load > 20)
      .map(([teacher, load]) => ({ teacher, load }))
      .sort((a, b) => b.load - a.load);

    const totalClashes = teacherClashes.length + roomClashes.length;
    const score = Math.max(0, Math.min(100, 100 - 10 * totalClashes - 5 * overloads.length));
    return { score, teacherClashes, roomClashes, overloads, totalClashes };
  }

  calculateAuditScore(dataset: Dataset): number {
    return this.auditTimetable(dataset).score;
  }

  /**
   * Rank teachers who are free at the given year/day/period clock time.
   * Subject match is based on subjects the teacher already teaches in this
   * timetable: same subject code scores highest, same subject family less.
   */
  rankSubstitutes(
    absentTeacher: string,
    subject: string,
    day: string,
    period: number,
    teachers: Teacher[],
    dataset: Dataset,
    targetYear: string = '2nd'
  ) {
    const placed = allPlacedSlots(dataset);
    const loads = new Map<string, number>();
    const taughtSubjects = new Map<string, Set<string>>();
    for (const { slot } of placed) {
      loads.set(slot.teacher, (loads.get(slot.teacher) || 0) + 1);
      if (!taughtSubjects.has(slot.teacher)) taughtSubjects.set(slot.teacher, new Set());
      taughtSubjects.get(slot.teacher)!.add(subjectCode(slot.subject));
    }
    const wanted = subjectCode(subject);
    const wantedFamily = wanted.split('-')[0];

    return teachers
      .filter((t) => !sameTeacher(t.name, absentTeacher))
      .filter((t) => {
        // Free at that clock time? Check teacher only, with a room nobody uses.
        const check = this.checkConflicts(targetYear, day, period, t.name, '', dataset);
        return !check.conflicts.some((c) => c.startsWith('Teacher clash'));
      })
      .map((t) => {
        const workload = loads.get(t.name) || 0;
        const taught = taughtSubjects.get(t.name) || new Set<string>();
        const subjectMatch = !!wanted && taught.has(wanted);
        const familyMatch = !!wantedFamily && [...taught].some((s) => s.split('-')[0] === wantedFamily);
        let score = 60 - Math.min(20, workload);
        if (subjectMatch) score += 30;
        else if (familyMatch) score += 10;
        return { teacher: t.name, designation: t.designation, workload, score, subjectMatch };
      })
      .sort((a, b) => b.score - a.score);
  }
}

/** "CIT-392(P)" -> "cit-392"; "CIT-203 (T,P)" -> "cit-203" */
export function subjectCode(subject: string): string {
  return norm(subject).replace(/\s*\([^)]*\)\s*$/, '').trim();
}

export const schedulingService = new SchedulingService();
