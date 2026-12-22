import React, { useEffect, useMemo, useState } from 'react';
import { CurrentUser, Dataset, Period, TimetableSlot } from '../types';
import { getPeriods, schedulingService, timetableFor, toMinutes } from '../services/schedulingService';
import { formatClockTime, formatPeriodRange, isStaffUser, karachiNow } from './shared';

interface TimetableGridProps {
  dataset: Dataset;
  activeYear: string;
  searchQuery: string;
  currentUser: CurrentUser;
  onSlotClick: (day: string, period: number, existing?: TimetableSlot) => void;
}

function slotType(subject: string): { label: string; badgeClass: string; cardClass: string } {
  const upper = subject.toUpperCase();
  if (upper.includes('(T,P)') || upper.includes('(TP)') || upper.includes('(T+P)')) {
    return { label: 'Theory + Practical', badgeClass: 'badge-tp', cardClass: 'type-tp' };
  }
  if (upper.includes('(P)')) {
    return { label: 'Practical', badgeClass: 'badge-practical', cardClass: 'type-practical' };
  }
  if (upper.includes('(T)') || upper.includes('THEORY')) {
    return { label: 'Theory', badgeClass: 'badge-theory', cardClass: 'type-theory' };
  }
  return { label: 'Lecture', badgeClass: 'badge-lecture', cardClass: 'type-lecture' };
}

export const TimetableGrid: React.FC<TimetableGridProps> = ({
  dataset,
  activeYear,
  searchQuery,
  currentUser,
  onSlotClick
}) => {
  const staff = isStaffUser(currentUser);

  // Re-render every 20 seconds so the today column and the running period
  // stay correct without a page reload.
  const [, setTick] = useState(0);
  useEffect(() => {
    const interval = setInterval(() => setTick((t) => t + 1), 20000);
    return () => clearInterval(interval);
  }, []);

  const k = karachiNow();
  const todayPeriods = k.dayName === 'Sunday' ? [] : getPeriods(dataset, activeYear, k.dayName);
  const activePeriodNum =
    todayPeriods.find((p) => {
      const start = toMinutes(p.start);
      const end = toMinutes(p.end);
      return start !== null && end !== null && k.minutes >= start && k.minutes < end;
    })?.num ?? null;

  const headerPeriods = getPeriods(dataset, activeYear, 'Monday');
  const fridayPeriods = getPeriods(dataset, activeYear, 'Friday');
  const fridayFirst = fridayPeriods[0];
  const fridayBreak = fridayPeriods.find((p) => p.isBreak);
  const timetableData = timetableFor(dataset, activeYear);

  const query = searchQuery.trim().toLowerCase();
  const matchCount = useMemo(() => {
    if (!query) return null;
    let count = 0;
    for (const day of dataset.days) {
      for (const slot of timetableData[day] || []) {
        if (`${slot.subject} ${slot.teacher} ${slot.room}`.toLowerCase().includes(query)) {
          count += 1;
        }
      }
    }
    return count;
  }, [dataset.days, timetableData, query]);

  const renderSlot = (
    day: string,
    period: Period,
    slot: TimetableSlot,
    isFriday: boolean,
    index: number
  ) => {
    const isMatch =
      !query ||
      `${slot.subject} ${slot.teacher} ${slot.room}`.toLowerCase().includes(query);
    const type = slotType(slot.subject);
    const isLiveNow = day === k.dayName && period.num === activePeriodNum;
    const conflictCheck = schedulingService.checkConflicts(
      activeYear,
      day,
      Number(period.num),
      slot.teacher,
      slot.room,
      dataset
    );
    const className = [
      'slot-card',
      type.cardClass,
      isLiveNow ? 'live-active-slot' : '',
      query ? (isMatch ? 'slot-match' : 'slot-dimmed') : ''
    ]
      .filter(Boolean)
      .join(' ');

    const content = (
      <>
        {isLiveNow && (
          <span className="live-now-tag">
            <i className="fas fa-satellite-dish" aria-hidden="true"></i> Now
            <span className="visually-hidden"> (this class is running now)</span>
          </span>
        )}
        {isFriday && (
          <span className="slot-time-sub">
            <i className="fas fa-clock" aria-hidden="true"></i> {formatPeriodRange(period)}
          </span>
        )}
        <span className="slot-subject-row">
          <span className="slot-subject">{slot.subject}</span>
          <span className={`badge-type ${type.badgeClass}`}>{type.label}</span>
        </span>
        <span className="slot-teacher">
          <i className="fas fa-user-tie" aria-hidden="true"></i> {slot.teacher}
        </span>
        <span className="slot-room">
          <i className="fas fa-door-open" aria-hidden="true"></i> {slot.room}
        </span>
        {conflictCheck.hasConflict && (
          <span className="conflict-badge" title={conflictCheck.conflicts.join('\n')}>
            <i className="fas fa-exclamation-triangle" aria-hidden="true"></i> Clash
            <span className="visually-hidden">: {conflictCheck.conflicts.join(' ')}</span>
          </span>
        )}
      </>
    );

    if (staff) {
      return (
        <button
          key={`${slot.subject}-${slot.teacher}-${index}`}
          type="button"
          className={`${className} slot-card-button`}
          data-day={day}
          data-period={period.num}
          aria-label={`Edit ${day} ${period.label}, ${slot.subject} with ${slot.teacher} in ${slot.room}`}
          onClick={() => onSlotClick(day, Number(period.num), slot)}
        >
          {content}
        </button>
      );
    }
    return (
      <div
        key={`${slot.subject}-${slot.teacher}-${index}`}
        className={className}
        data-day={day}
        data-period={period.num}
      >
        {content}
      </div>
    );
  };

  return (
    <div id="timetableGridContainer" className="timetable-container">
      <div className="printable-official-header">
        <h2>{dataset.institution.college}</h2>
        <h3>
          {dataset.institution.department} ({dataset.institution.program})
        </h3>
        <p>
          TIME TABLE, {activeYear.toUpperCase()} YEAR CIT ({dataset.institution.session}) |{' '}
          {dataset.institution.shift} | w.e.f {dataset.institution.wef}
        </p>
        <p className="printable-generated-line">Printed on: {k.dateLabel}</p>
      </div>

      {query && (
        <p className="search-match-count" role="status" aria-live="polite">
          {matchCount === 0
            ? `No slots in the ${activeYear} Year timetable match "${searchQuery.trim()}". All slots are dimmed; clear the search to see the full timetable.`
            : `${matchCount} matching slot${matchCount === 1 ? '' : 's'} in the ${activeYear} Year timetable for "${searchQuery.trim()}". Non-matching slots are dimmed, not hidden.`}
        </p>
      )}

      <table className="timetable-table">
        <caption className="timetable-caption">
          Weekly timetable for {activeYear} Year CIT, Monday to Saturday.
          {fridayFirst && fridayBreak
            ? ` Friday uses special timing: periods start at ${formatClockTime(fridayFirst.start)} and the Jumma break runs ${formatPeriodRange(fridayBreak)}. Friday cells show their own times.`
            : ''}
          {staff ? ' Select a slot to edit it in this browser.' : ''}
        </caption>
        <thead>
          <tr>
            <th scope="col" className="day-cell day-cell-sticky">
              Day / Period
            </th>
            {headerPeriods.map((p) => (
              <th
                key={String(p.num)}
                scope="col"
                className={p.isBreak ? 'break-col-header' : undefined}
              >
                {p.label}
                <span className="period-time-line">{formatPeriodRange(p)}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {dataset.days.map((day) => {
            const isToday = day === k.dayName;
            const isFriday = day === 'Friday';
            const rowPeriods = getPeriods(dataset, activeYear, day);

            return (
              <tr key={day} className={isToday ? 'today-row' : undefined}>
                <th
                  scope="row"
                  className={`day-cell day-cell-sticky ${isToday ? 'live-day-header' : ''} ${
                    isFriday ? 'friday-day-cell' : ''
                  }`.trim()}
                  aria-current={isToday ? 'date' : undefined}
                >
                  {day}
                  {isToday && <span className="today-badge">Today</span>}
                  {isFriday && fridayFirst && fridayBreak && (
                    <span className="friday-timing-note">
                      Special timing: starts {formatClockTime(fridayFirst.start)}, Jumma break{' '}
                      {formatPeriodRange(fridayBreak)}
                    </span>
                  )}
                </th>

                {rowPeriods.map((p) => {
                  if (p.isBreak) {
                    const isLiveBreak = isToday && p.num === activePeriodNum;
                    return (
                      <td
                        key={String(p.num)}
                        className={`break-cell ${isFriday ? 'break-cell-friday' : ''} ${
                          isLiveBreak ? 'live-active-slot' : ''
                        }`.trim()}
                      >
                        <span className="break-cell-icon" aria-hidden="true">
                          <i className={isFriday ? 'fas fa-mosque' : 'fas fa-mug-hot'}></i>
                        </span>
                        <span className="break-cell-label">
                          {isFriday ? 'Jumma break' : 'Break'}
                        </span>
                        <span className="break-cell-time">{formatPeriodRange(p)}</span>
                        {isLiveBreak && <span className="visually-hidden">(break is running now)</span>}
                      </td>
                    );
                  }

                  const slots = (timetableData[day] || []).filter((s) => s.period === p.num);
                  const isLiveNow = isToday && p.num === activePeriodNum;

                  if (slots.length > 0) {
                    return (
                      <td key={String(p.num)}>
                        {slots.map((slot, index) => renderSlot(day, p, slot, isFriday, index))}
                      </td>
                    );
                  }

                  const emptyContent = (
                    <>
                      {isFriday && (
                        <span className="slot-time-sub">
                          <i className="fas fa-clock" aria-hidden="true"></i>{' '}
                          {formatPeriodRange(p)}
                        </span>
                      )}
                      <span className="free-slot-label">No class scheduled</span>
                      {staff && (
                        <span className="free-slot-add">
                          <i className="fas fa-plus" aria-hidden="true"></i> Add class
                        </span>
                      )}
                    </>
                  );

                  return (
                    <td key={String(p.num)}>
                      {staff ? (
                        <button
                          type="button"
                          className={`free-slot free-slot-button ${isLiveNow ? 'live-active-slot' : ''}`.trim()}
                          aria-label={`Add a class on ${day} ${p.label}, ${formatPeriodRange(p)}. No class is scheduled in this period.`}
                          onClick={() => onSlotClick(day, Number(p.num))}
                        >
                          {emptyContent}
                        </button>
                      ) : (
                        <div className={`free-slot ${isLiveNow ? 'live-active-slot' : ''}`.trim()}>
                          {emptyContent}
                        </div>
                      )}
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>

      <div className="printable-signature-footer">
        <div className="sig-box">{dataset.institution.signatories.incharge}</div>
        <div className="sig-box">{dataset.institution.signatories.hod}</div>
        <div className="sig-box">{dataset.institution.signatories.academic}</div>
      </div>
    </div>
  );
};
