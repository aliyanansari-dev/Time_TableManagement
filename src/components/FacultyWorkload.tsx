import React, { useMemo, useState } from 'react';
import { Dataset } from '../types';
import { YEARS, sameTeacher, slotTime, timetableFor } from '../services/schedulingService';
import { formatClockTime } from './shared';

interface FacultyWorkloadProps {
  dataset: Dataset;
}

interface AssignedSlot {
  year: string;
  day: string;
  period: number;
  subject: string;
  room: string;
  timeLabel: string;
}

interface TeacherEntry {
  id: string;
  name: string;
  designation: string;
  slots: AssignedSlot[];
}

const OVERLOAD_LIMIT = 20;

export const FacultyWorkload: React.FC<FacultyWorkloadProps> = ({ dataset }) => {
  const [query, setQuery] = useState('');
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  const entries = useMemo<TeacherEntry[]>(() => {
    const collect = (name: string): AssignedSlot[] => {
      const slots: AssignedSlot[] = [];
      for (const year of YEARS) {
        const tt = timetableFor(dataset, year);
        for (const day of dataset.days) {
          for (const slot of tt[day] || []) {
            if (sameTeacher(slot.teacher, name)) {
              const time = slotTime(dataset, year, day, slot.period);
              slots.push({
                year,
                day,
                period: slot.period,
                subject: slot.subject,
                room: slot.room,
                timeLabel: time
                  ? `${formatClockTimeFromMinutes(time.start)} to ${formatClockTimeFromMinutes(time.end)}`
                  : ''
              });
            }
          }
        }
      }
      return slots.sort(
        (a, b) =>
          dataset.days.indexOf(a.day) - dataset.days.indexOf(b.day) || a.period - b.period
      );
    };

    const listed: TeacherEntry[] = dataset.teachers.map((teacher) => ({
      id: teacher.id,
      name: teacher.name,
      designation: teacher.designation,
      slots: collect(teacher.name)
    }));

    // Teachers named in the timetable but missing from the faculty list are
    // shown too, so their load is never hidden from the count.
    const unlistedNames = new Set<string>();
    for (const year of YEARS) {
      const tt = timetableFor(dataset, year);
      for (const day of dataset.days) {
        for (const slot of tt[day] || []) {
          if (slot.teacher && !dataset.teachers.some((t) => sameTeacher(t.name, slot.teacher))) {
            unlistedNames.add(slot.teacher);
          }
        }
      }
    }
    const unlisted: TeacherEntry[] = [...unlistedNames].sort().map((name) => ({
      id: `unlisted-${name}`,
      name,
      designation: 'Named in the timetable, not in the faculty list',
      slots: collect(name)
    }));

    return [...listed, ...unlisted];
  }, [dataset]);

  const q = query.trim().toLowerCase();
  const visible = q
    ? entries.filter(
        (entry) =>
          entry.name.toLowerCase().includes(q) ||
          entry.designation.toLowerCase().includes(q) ||
          entry.slots.some((s) => s.subject.toLowerCase().includes(q))
      )
    : entries;

  const totalPeriods = entries.reduce((sum, entry) => sum + entry.slots.length, 0);
  const overloadedCount = entries.filter((entry) => entry.slots.length > OVERLOAD_LIMIT).length;

  return (
    <section id="teacherSection" aria-labelledby="facultyWorkloadHeading">
      <div className="section-toolbar">
        <div>
          <h2 id="facultyWorkloadHeading" className="section-heading">
            <i className="fas fa-chalkboard-teacher" aria-hidden="true"></i> Faculty Workload and
            Weekly Schedule
          </h2>
          <p className="section-summary" role="status" aria-live="polite">
            {visible.length} of {entries.length} teachers shown · {totalPeriods} scheduled
            periods per week across all years · {overloadedCount} over the {OVERLOAD_LIMIT}{' '}
            period limit.
          </p>
        </div>
        <div className="section-search">
          <label htmlFor="facultySearch" className="visually-hidden">
            Search teachers by name, designation or subject
          </label>
          <div className="input-icon-wrapper">
            <i className="fas fa-search search-icon" aria-hidden="true"></i>
            <input
              id="facultySearch"
              type="search"
              className="form-input"
              placeholder="Search teacher or subject..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            {query && (
              <button
                type="button"
                className="search-clear-btn"
                aria-label="Clear teacher search"
                onClick={() => setQuery('')}
              >
                <i className="fas fa-times" aria-hidden="true"></i>
              </button>
            )}
          </div>
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="empty-state">
          <p>No teacher matches "{query.trim()}".</p>
          <button type="button" className="btn btn-secondary" onClick={() => setQuery('')}>
            Clear search and show all teachers
          </button>
        </div>
      ) : (
        <div className="card-grid">
          {visible.map((entry) => {
            const isOverloaded = entry.slots.length > OVERLOAD_LIMIT;
            const isExpanded = !!expanded[entry.id];
            const panelId = `faculty-schedule-${entry.id.replace(/[^a-zA-Z0-9-]/g, '-')}`;
            return (
              <article key={entry.id} className="notice-card workload-card">
                <div className="card-title-row">
                  <h3 className="card-title">{entry.name}</h3>
                  <span className={`role-badge ${isOverloaded ? 'hod' : 'teacher'}`}>
                    {entry.slots.length} periods/week
                  </span>
                </div>
                <p className="card-subtitle">{entry.designation}</p>
                {isOverloaded && (
                  <p className="overload-flag" role="status">
                    <i className="fas fa-exclamation-triangle" aria-hidden="true"></i> Overload:
                    more than {OVERLOAD_LIMIT} periods per week.
                  </p>
                )}
                {entry.slots.length === 0 ? (
                  <p className="empty-inline">No assigned lectures in this timetable.</p>
                ) : (
                  <>
                    <button
                      type="button"
                      className="btn btn-secondary expand-btn"
                      aria-expanded={isExpanded}
                      aria-controls={panelId}
                      onClick={() =>
                        setExpanded((prev) => ({ ...prev, [entry.id]: !prev[entry.id] }))
                      }
                    >
                      <i
                        className={`fas ${isExpanded ? 'fa-chevron-up' : 'fa-chevron-down'}`}
                        aria-hidden="true"
                      ></i>{' '}
                      {isExpanded
                        ? `Hide full weekly schedule for ${entry.name}`
                        : `Show full weekly schedule for ${entry.name} (${entry.slots.length} periods)`}
                    </button>
                    {isExpanded && (
                      <div id={panelId} className="schedule-panel">
                        {dataset.days.map((day) => {
                          const daySlots = entry.slots.filter((s) => s.day === day);
                          if (daySlots.length === 0) return null;
                          return (
                            <div key={day} className="schedule-group">
                              <h4 className="schedule-group-heading">
                                {day} ({daySlots.length})
                              </h4>
                              <ul className="schedule-list">
                                {daySlots.map((s, idx) => (
                                  <li key={`${s.year}-${s.period}-${idx}`} className="schedule-item">
                                    <span>
                                      <strong>
                                        {s.year} Year, Lec {s.period}
                                      </strong>
                                      {s.timeLabel ? `, ${s.timeLabel}` : ''}: {s.subject}
                                    </span>
                                    <span className="slot-room">{s.room}</span>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};

function formatClockTimeFromMinutes(totalMinutes: number): string {
  const hour = Math.floor(totalMinutes / 60);
  const minute = totalMinutes % 60;
  return formatClockTime(
    `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
  );
}
