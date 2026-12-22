import React, { useMemo, useState } from 'react';
import { Dataset } from '../types';
import { YEARS, sameRoomLabel, slotTime, timetableFor } from '../services/schedulingService';
import { formatClockTime } from './shared';

interface LabUsageProps {
  dataset: Dataset;
}

interface RoomBooking {
  year: string;
  day: string;
  period: number;
  subject: string;
  teacher: string;
  timeLabel: string;
}

interface RoomEntry {
  room: string;
  listed: boolean;
  bookings: RoomBooking[];
}

export const LabUsage: React.FC<LabUsageProps> = ({ dataset }) => {
  const [query, setQuery] = useState('');
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  const entries = useMemo<RoomEntry[]>(() => {
    const collect = (room: string): RoomBooking[] => {
      const bookings: RoomBooking[] = [];
      for (const year of YEARS) {
        const tt = timetableFor(dataset, year);
        for (const day of dataset.days) {
          for (const slot of tt[day] || []) {
            // Exact label match: a combined label such as "Room-6/Software Lab"
            // counts once, under its own label, never under each part.
            if (sameRoomLabel(slot.room, room)) {
              const time = slotTime(dataset, year, day, slot.period);
              bookings.push({
                year,
                day,
                period: slot.period,
                subject: slot.subject,
                teacher: slot.teacher,
                timeLabel: time
                  ? `${formatClockTimeFromMinutes(time.start)} to ${formatClockTimeFromMinutes(time.end)}`
                  : ''
              });
            }
          }
        }
      }
      return bookings.sort(
        (a, b) =>
          dataset.days.indexOf(a.day) - dataset.days.indexOf(b.day) || a.period - b.period
      );
    };

    const listed: RoomEntry[] = dataset.rooms.map((room) => ({
      room,
      listed: true,
      bookings: collect(room)
    }));

    // Room labels used in the timetable but missing from the room list are
    // shown too, so no booking is hidden from the counts.
    const unlistedLabels = new Set<string>();
    for (const year of YEARS) {
      const tt = timetableFor(dataset, year);
      for (const day of dataset.days) {
        for (const slot of tt[day] || []) {
          if (slot.room && !dataset.rooms.some((room) => sameRoomLabel(room, slot.room))) {
            unlistedLabels.add(slot.room);
          }
        }
      }
    }
    const unlisted: RoomEntry[] = [...unlistedLabels].sort().map((room) => ({
      room,
      listed: false,
      bookings: collect(room)
    }));

    return [...listed, ...unlisted];
  }, [dataset]);

  const q = query.trim().toLowerCase();
  const visible = q
    ? entries.filter(
        (entry) =>
          entry.room.toLowerCase().includes(q) ||
          entry.bookings.some(
            (b) =>
              b.subject.toLowerCase().includes(q) || b.teacher.toLowerCase().includes(q)
          )
      )
    : entries;

  const totalBookings = entries.reduce((sum, entry) => sum + entry.bookings.length, 0);
  const freeRooms = entries.filter((entry) => entry.bookings.length === 0).length;

  return (
    <section id="roomSection" aria-labelledby="labUsageHeading">
      <div className="section-toolbar">
        <div>
          <h2 id="labUsageHeading" className="section-heading">
            <i className="fas fa-desktop" aria-hidden="true"></i> Department Labs and Room
            Utilization
          </h2>
          <p className="section-summary" role="status" aria-live="polite">
            {visible.length} of {entries.length} rooms shown · {totalBookings} bookings per week
            across all years · {freeRooms} room{freeRooms === 1 ? '' : 's'} with no bookings.
            Combined labels count once, under their own label.
          </p>
        </div>
        <div className="section-search">
          <label htmlFor="roomSearch" className="visually-hidden">
            Search rooms by name, subject or teacher
          </label>
          <div className="input-icon-wrapper">
            <i className="fas fa-search search-icon" aria-hidden="true"></i>
            <input
              id="roomSearch"
              type="search"
              className="form-input"
              placeholder="Search room, subject, teacher..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            {query && (
              <button
                type="button"
                className="search-clear-btn"
                aria-label="Clear room search"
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
          <p>No room matches "{query.trim()}".</p>
          <button type="button" className="btn btn-secondary" onClick={() => setQuery('')}>
            Clear search and show all rooms
          </button>
        </div>
      ) : (
        <div className="card-grid">
          {visible.map((entry) => {
            const isExpanded = !!expanded[entry.room];
            const panelId = `room-bookings-${entry.room.replace(/[^a-zA-Z0-9-]/g, '-')}`;
            const busyDays = dataset.days.filter((day) =>
              entry.bookings.some((b) => b.day === day)
            );
            return (
              <article key={entry.room} className="notice-card lab-card">
                <div className="card-title-row">
                  <h3 className="card-title">
                    <i className="fas fa-desktop" aria-hidden="true"></i> {entry.room}
                  </h3>
                  <span className="role-badge student">
                    {entry.bookings.length} booking{entry.bookings.length === 1 ? '' : 's'}
                  </span>
                </div>
                <p className="card-subtitle">
                  {entry.listed
                    ? 'GCT Bhakkar CIT Building'
                    : 'Used in the timetable, not in the room list'}
                </p>

                {entry.bookings.length === 0 ? (
                  <p className="free-indication">
                    <i className="fas fa-check-circle" aria-hidden="true"></i> Free all week: no
                    bookings in this timetable.
                  </p>
                ) : (
                  <>
                    <ul className="occupancy-summary" aria-label={`Bookings per day for ${entry.room}`}>
                      {dataset.days.map((day) => {
                        const count = entry.bookings.filter((b) => b.day === day).length;
                        return (
                          <li
                            key={day}
                            className={count > 0 ? 'occupancy-busy' : 'occupancy-free'}
                          >
                            {day.slice(0, 3)}: {count > 0 ? count : 'free'}
                          </li>
                        );
                      })}
                    </ul>
                    <p className="card-subtitle">
                      Busy on {busyDays.length} of {dataset.days.length} days ({busyDays.join(', ')}
                      ).
                    </p>
                    <button
                      type="button"
                      className="btn btn-secondary expand-btn"
                      aria-expanded={isExpanded}
                      aria-controls={panelId}
                      onClick={() =>
                        setExpanded((prev) => ({ ...prev, [entry.room]: !prev[entry.room] }))
                      }
                    >
                      <i
                        className={`fas ${isExpanded ? 'fa-chevron-up' : 'fa-chevron-down'}`}
                        aria-hidden="true"
                      ></i>{' '}
                      {isExpanded
                        ? `Hide bookings for ${entry.room}`
                        : `Show all ${entry.bookings.length} bookings for ${entry.room}`}
                    </button>
                    {isExpanded && (
                      <div id={panelId} className="schedule-panel">
                        {dataset.days.map((day) => {
                          const dayBookings = entry.bookings.filter((b) => b.day === day);
                          if (dayBookings.length === 0) return null;
                          return (
                            <div key={day} className="schedule-group">
                              <h4 className="schedule-group-heading">
                                {day} ({dayBookings.length})
                              </h4>
                              <ul className="schedule-list">
                                {dayBookings.map((b, idx) => (
                                  <li key={`${b.year}-${b.period}-${idx}`} className="schedule-item">
                                    <span>
                                      <strong>
                                        {b.year} Year, Lec {b.period}
                                      </strong>
                                      {b.timeLabel ? `, ${b.timeLabel}` : ''}: {b.subject}
                                    </span>
                                    <span className="schedule-item-meta">{b.teacher}</span>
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
