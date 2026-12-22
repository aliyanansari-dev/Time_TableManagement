import { describe, expect, it } from 'vitest';
import { INITIAL_DATA } from '../../data/initialData';
import { WeeklyTimetable } from '../../types';
import { schedulingService } from '../schedulingService';

const TIMETABLES: Record<string, WeeklyTimetable> = {
  '1st': INITIAL_DATA.timetable_1st,
  '2nd': INITIAL_DATA.timetable_2nd,
  '3rd': INITIAL_DATA.timetable_3rd,
};

function slotsFor(year: string) {
  return Object.values(TIMETABLES[year]).flat();
}

function countTeacher(year: string, teacher: string): number {
  return slotsFor(year).filter((slot) => slot.teacher === teacher).length;
}

describe('initial dataset teacher rename', () => {
  it('contains no trace of the replaced teacher anywhere in the dataset', () => {
    const replacedTeacher = ['Muhammad', 'Hasnain'].join(' ');
    expect(JSON.stringify(INITIAL_DATA)).not.toContain(replacedTeacher);
  });

  it('lists Tanvir Saqib as teacher t5 with the same designation', () => {
    expect(INITIAL_DATA.teachers).toContainEqual({
      id: 't5',
      name: 'Tanvir Saqib',
      designation: 'Instructor CIT/Electronics',
    });
  });

  it('assigns Tanvir Saqib 8 slots in 1st Year, 5 in 2nd Year and 5 in 3rd Year', () => {
    expect(countTeacher('1st', 'Tanvir Saqib')).toBe(8);
    expect(countTeacher('2nd', 'Tanvir Saqib')).toBe(5);
    expect(countTeacher('3rd', 'Tanvir Saqib')).toBe(5);
    const total = ['1st', '2nd', '3rd'].reduce(
      (sum, year) => sum + countTeacher(year, 'Tanvir Saqib'),
      0
    );
    expect(total).toBe(18);
  });

  it('uses dataset version 2026-27-v9 so cached data refreshes', () => {
    expect(INITIAL_DATA.version).toBe('2026-27-v9');
  });
});

describe('initial dataset integrity', () => {
  it('only assigns teachers who exist in the teachers list', () => {
    const teacherNames = new Set(INITIAL_DATA.teachers.map((teacher) => teacher.name));
    for (const year of Object.keys(TIMETABLES)) {
      for (const slot of slotsFor(year)) {
        expect(teacherNames.has(slot.teacher), `${year} Year slot teacher: ${slot.teacher}`).toBe(true);
      }
    }
  });

  it('only assigns rooms that exist in the rooms list', () => {
    const rooms = new Set(INITIAL_DATA.rooms);
    for (const year of Object.keys(TIMETABLES)) {
      for (const slot of slotsFor(year)) {
        expect(rooms.has(slot.room), `${year} Year slot room: ${slot.room}`).toBe(true);
      }
    }
  });

  it('keeps the seeded audit result after the rename', () => {
    const audit = schedulingService.auditTimetable(INITIAL_DATA);
    expect(audit.teacherClashes).toEqual([]);
    expect(audit.roomClashes).toHaveLength(2);
    expect(audit.overloads.map((overload) => overload.teacher)).toEqual([
      'Mr. Ehsan',
      'Ijaz Ahmad',
    ]);
    expect(audit.totalClashes).toBe(2);
    expect(audit.score).toBe(70);
  });
});
