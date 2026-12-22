import { describe, expect, it } from 'vitest';
import { INITIAL_DATA } from '../../data/initialData';
import { Dataset } from '../../types';
import {
  roomsOverlap,
  sameRoomLabel,
  sameTeacher,
  schedulingService,
} from '../schedulingService';

function clone(): Dataset {
  return JSON.parse(JSON.stringify(INITIAL_DATA));
}

describe('clock-time conflict detection', () => {
  it('audits the seeded timetable by clock time', () => {
    // By clock time the seeded data has no teacher clashes, but the combined
    // "Room-6/Software Lab" slots on Thursday overlap both a Room-6 class and
    // a Software Lab class, and two teachers are over 20 periods/week.
    const audit = schedulingService.auditTimetable(INITIAL_DATA);
    expect(audit.teacherClashes).toEqual([]);
    expect(audit.roomClashes).toHaveLength(2);
    expect(audit.roomClashes.every((c) => c.includes('Thursday'))).toBe(true);
    expect(audit.overloads.map((o) => o.teacher)).toEqual(['Mr. Ehsan', 'Ijaz Ahmad']);
    expect(audit.score).toBe(70);
    expect(audit.score).toBeLessThan(100);
    expect(audit.score).toBe(
      Math.max(0, 100 - 10 * audit.totalClashes - 5 * audit.overloads.length)
    );
  });

  it('compares overlapping clock times, not period numbers', () => {
    const data = clone();
    // 1st Year Lec 2 runs 12:10-12:50; 2nd Year Lec 1 runs 12:10-12:50.
    // Same clock time, different period numbers: must clash.
    const slot = data.timetable_2nd.Monday.find((s) => s.period === 1)!;
    const check = schedulingService.checkConflicts('1st', 'Monday', 2, slot.teacher, 'Nowhere', data);
    expect(check.conflicts.some((c) => c.startsWith('Teacher clash'))).toBe(true);

    // 1st Year Lec 1 runs 11:30-12:10, before 2nd Year Lec 1 (12:10-12:50): no clash.
    const early = schedulingService.checkConflicts('1st', 'Monday', 1, slot.teacher, 'Nowhere', data);
    expect(early.conflicts.some((c) => c.startsWith('Teacher clash'))).toBe(false);
  });

  it('ignores the slot being edited', () => {
    const slot = INITIAL_DATA.timetable_1st.Monday.find((s) => s.period === 1)!;
    const check = schedulingService.checkConflicts('1st', 'Monday', 1, slot.teacher, slot.room, INITIAL_DATA);
    expect(check.conflicts.join(' ')).not.toContain('CIT-114(P) (Computer Lab-1) overlaps');
    expect(check.conflicts.every((c) => !c.includes('1st Year'))).toBe(true);
  });

  it('treats combined rooms as overlapping each part, with no Room-6 exemption', () => {
    expect(roomsOverlap('Room-6/Software Lab', 'Room-6')).toBe(true);
    expect(roomsOverlap('Room-6/Software Lab', 'Software Lab')).toBe(true);
    expect(roomsOverlap('Room-6', 'Room-6')).toBe(true);
    expect(roomsOverlap('Room-6', 'Software Lab')).toBe(false);
  });

  it('exact room-label counting does not double-count combined rooms', () => {
    expect(sameRoomLabel('Room-6/Software Lab', 'Room-6/Software Lab')).toBe(true);
    expect(sameRoomLabel('Room-6/Software Lab', 'Room-6')).toBe(false);
    expect(sameRoomLabel('Room-6/Software Lab', 'Software Lab')).toBe(false);
  });

  it('teacher matching is exact, not substring', () => {
    expect(sameTeacher('Ijaz Ahmad', 'ijaz ahmad')).toBe(true);
    expect(sameTeacher('Ijaz Ahmad', 'Ijaz')).toBe(false);
  });
});

describe('substitute ranking', () => {
  it('only returns teachers free at that clock time and boosts subject teachers', () => {
    const results = schedulingService.rankSubstitutes(
      'Rao M. Haziq', 'CIT-392(P)', 'Wednesday', 1, INITIAL_DATA.teachers, INITIAL_DATA, '3rd'
    );
    expect(results.some((r) => r.teacher === 'Rao M. Haziq')).toBe(false);
    // Mahmood-Ul-Hassan teaches 1st Year Wed Lec 1 (11:30-12:10) and 3rd Year
    // Wed Lec 1 is 12:10-12:50, so he is free at that clock time.
    for (const r of results) {
      const check = schedulingService.checkConflicts('3rd', 'Wednesday', 1, r.teacher, '', INITIAL_DATA);
      expect(check.conflicts.some((c) => c.startsWith('Teacher clash'))).toBe(false);
    }
    const sorted = [...results].sort((a, b) => b.score - a.score);
    expect(results).toEqual(sorted);
  });
});
