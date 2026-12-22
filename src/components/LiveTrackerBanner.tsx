import React, { useEffect, useState } from 'react';
import { Dataset, Period, TimetableSlot } from '../types';
import { getPeriods, timetableFor, toMinutes } from '../services/schedulingService';
import { formatClockTime, formatPeriodRange, karachiNow } from './shared';

interface LiveTrackerBannerProps {
  dataset: Dataset;
  activeYear: string;
  auditScore: number;
  /** Total teacher plus room clashes from the same audit, if available. */
  clashCount?: number;
  overloadCount?: number;
}

const WEEK = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

interface NextClass {
  day: string;
  whenLabel: string;
  period: Period;
  slot: TimetableSlot;
}

/**
 * The next scheduled class for the year after the given Karachi time.
 * Free periods are skipped, Sunday is skipped, and the search wraps into
 * the following week so there is always an answer when classes exist.
 */
function findNextClass(
  dataset: Dataset,
  year: string,
  todayName: string,
  nowMinutes: number
): NextClass | null {
  const todayIndex = WEEK.indexOf(todayName);
  const timetable = timetableFor(dataset, year);
  for (let offset = 0; offset <= 7; offset++) {
    const day = WEEK[(todayIndex + offset) % 7];
    if (day === 'Sunday') continue;
    const periods = getPeriods(dataset, year, day)
      .filter((p) => !p.isBreak && typeof p.num === 'number')
      .sort((a, b) => (toMinutes(a.start) ?? 0) - (toMinutes(b.start) ?? 0));
    for (const period of periods) {
      const start = toMinutes(period.start);
      if (start === null) continue;
      if (offset === 0 && start <= nowMinutes) continue;
      const slot = (timetable[day] || []).find((s) => s.period === period.num);
      if (slot) {
        return {
          day,
          whenLabel: offset === 0 ? 'Today' : offset === 1 ? 'Tomorrow' : day,
          period,
          slot
        };
      }
    }
  }
  return null;
}

export const LiveTrackerBanner: React.FC<LiveTrackerBannerProps> = ({
  dataset,
  activeYear,
  auditScore,
  clashCount,
  overloadCount
}) => {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const interval = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(interval);
  }, []);

  const k = karachiNow(now);
  const isSunday = k.dayName === 'Sunday';
  const periods = isSunday ? [] : getPeriods(dataset, activeYear, k.dayName);
  const currentPeriod =
    periods.find((p) => {
      const start = toMinutes(p.start);
      const end = toMinutes(p.end);
      return start !== null && end !== null && k.minutes >= start && k.minutes < end;
    }) ?? null;
  const firstPeriod = periods[0] ?? null;
  const lastPeriod = periods[periods.length - 1] ?? null;
  const timetable = timetableFor(dataset, activeYear);
  const currentSlot =
    currentPeriod && !currentPeriod.isBreak
      ? (timetable[k.dayName] || []).find((s) => s.period === currentPeriod.num) ?? null
      : null;
  const nextClass = findNextClass(dataset, activeYear, k.dayName, k.minutes);

  let bannerClass = 'is-free';
  let statusLabel = 'Schedule';
  let mainText = '';
  let progressPct = 0;
  let progressText = 'No period is running';

  if (isSunday) {
    statusLabel = 'Department closed';
    mainText = 'No classes on Sunday.';
    progressText = 'Department closed on Sunday';
  } else if (currentPeriod) {
    const startSec = (toMinutes(currentPeriod.start) ?? 0) * 60;
    const endSec = (toMinutes(currentPeriod.end) ?? 0) * 60;
    progressPct =
      endSec > startSec
        ? Math.min(100, Math.max(0, ((k.seconds - startSec) / (endSec - startSec)) * 100))
        : 0;
    const elapsed = Math.round(progressPct);
    if (currentPeriod.isBreak) {
      bannerClass = 'is-break';
      statusLabel = k.dayName === 'Friday' ? 'Jumma break' : 'Break';
      mainText = `${currentPeriod.label}, ${formatPeriodRange(currentPeriod)}.`;
      progressText = `${elapsed} percent of the break elapsed, ends ${formatClockTime(currentPeriod.end)}`;
    } else if (currentSlot) {
      bannerClass = 'is-live-now';
      statusLabel = `Now running, ${currentPeriod.label} (${activeYear} Year)`;
      mainText = `${currentSlot.subject} with ${currentSlot.teacher} in ${currentSlot.room}, ${formatPeriodRange(currentPeriod)}.`;
      progressText = `${elapsed} percent of ${currentPeriod.label} elapsed, ends ${formatClockTime(currentPeriod.end)}`;
    } else {
      bannerClass = 'is-free';
      statusLabel = `${currentPeriod.label}, no class scheduled (${activeYear} Year)`;
      mainText = `No class is scheduled in this period, ${formatPeriodRange(currentPeriod)}.`;
      progressText = `${elapsed} percent of ${currentPeriod.label} elapsed, ends ${formatClockTime(currentPeriod.end)}`;
    }
  } else if (firstPeriod && k.minutes < (toMinutes(firstPeriod.start) ?? 0)) {
    statusLabel = 'Classes have not started yet';
    mainText = `First period starts at ${formatClockTime(firstPeriod.start)} today (${activeYear} Year).`;
    progressText = 'Classes have not started yet today';
  } else if (lastPeriod && k.minutes >= (toMinutes(lastPeriod.end) ?? 0)) {
    statusLabel = 'Classes finished for today';
    mainText = `Last period ended at ${formatClockTime(lastPeriod.end)} today (${activeYear} Year).`;
    progressPct = 100;
    progressText = 'All periods finished for today';
  } else {
    statusLabel = 'Between periods';
    mainText = `No period is running right now (${activeYear} Year).`;
  }

  const nextText = nextClass
    ? `Next class: ${nextClass.whenLabel} ${nextClass.period.label}, ${nextClass.slot.subject} with ${nextClass.slot.teacher} in ${nextClass.slot.room}, starts ${formatClockTime(nextClass.period.start)}.`
    : 'No further classes are scheduled in this timetable.';

  return (
    <div id="liveTrackerBanner" className={`live-tracker-banner non-printable ${bannerClass}`}>
      <div className="tracker-left">
        <div className="pulse-dot" aria-hidden="true"></div>
        <div>
          <div className="tracker-shift-label">{dataset.institution.shift}</div>
          <div className="tracker-datetime">
            {k.dateLabel} · {k.timeLabel}
          </div>
        </div>
      </div>

      <div className="tracker-center" role="status" aria-live="polite">
        <div className="tracker-ongoing-label">{statusLabel}</div>
        <div id="activePeriodText" className="tracker-main-text">
          {mainText}
        </div>
        <div className="tracker-next">{nextText}</div>
        <div className="tracker-sub-text">
          GCT Bhakkar · CIT Department · {dataset.institution.session}
        </div>
      </div>

      <div className="tracker-right">
        <span
          id="auditScoreBadge"
          className="tracker-chip"
          title="Computed from real teacher and room clashes by clock time, plus teachers over 20 periods a week. It is an audit, not a generated score."
        >
          <i className="fas fa-clipboard-check" aria-hidden="true"></i> Audit score {auditScore}
          /100
          {typeof clashCount === 'number'
            ? ` · ${clashCount} clash${clashCount === 1 ? '' : 'es'}`
            : ''}
          {typeof overloadCount === 'number' && overloadCount > 0
            ? ` · ${overloadCount} overload${overloadCount === 1 ? '' : 's'}`
            : ''}
        </span>
        <span className="tracker-chip">
          <i className="fas fa-save" aria-hidden="true"></i> Saved in this browser only
        </span>
      </div>

      <div
        className="tracker-progress-bar"
        role="progressbar"
        aria-label="Current period progress"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(progressPct)}
        aria-valuetext={progressText}
      >
        <div
          id="trackerProgressFill"
          className="tracker-progress-fill"
          style={{ width: `${progressPct}%` }}
        ></div>
      </div>
    </div>
  );
};
