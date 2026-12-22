import React, { useMemo, useRef, useState } from 'react';
import { Dataset } from '../types';
import {
  AuditResult,
  getPeriods,
  sameTeacher,
  schedulingService,
  timetableFor
} from '../services/schedulingService';
import { exportService } from '../services/exportService';
import { ModalShell, formatPeriodRange } from './shared';

interface HodDashboardProps {
  dataset: Dataset;
  audit: AuditResult;
  activeYear: string;
  onRunAudit: () => void;
  onOpenQrModal: () => void;
  onExportIcs: () => void;
  onResetSchedule: () => void;
  onShowToast: (msg: string, type: 'info' | 'success' | 'error') => void;
}

interface Substitute {
  teacher: string;
  designation: string;
  workload: number;
  score: number;
  subjectMatch: boolean;
}

/** Subject the absent teacher is actually scheduled to teach in that slot, if any. */
function scheduledSubject(
  dataset: Dataset,
  year: string,
  day: string,
  period: number,
  teacher: string
): string {
  const slot = (timetableFor(dataset, year)[day] || []).find(
    (s) => s.period === period && sameTeacher(s.teacher, teacher)
  );
  return slot?.subject ?? '';
}

export const HodDashboard: React.FC<HodDashboardProps> = ({
  dataset,
  audit,
  activeYear,
  onRunAudit,
  onOpenQrModal,
  onExportIcs,
  onResetSchedule,
  onShowToast
}) => {
  const initialTeacher = dataset.teachers[0]?.name || '';
  const [absentTeacher, setAbsentTeacher] = useState<string>(initialTeacher);
  const [subYear, setSubYear] = useState<string>(activeYear);
  const [subDay, setSubDay] = useState<string>('Monday');
  const [subPeriod, setSubPeriod] = useState<number>(1);
  const [subSubject, setSubSubject] = useState<string>(() =>
    scheduledSubject(dataset, activeYear, 'Monday', 1, initialTeacher)
  );
  const [substitutes, setSubstitutes] = useState<Substitute[] | null>(null);
  const [subjectError, setSubjectError] = useState<string | null>(null);
  const [isResetConfirmOpen, setIsResetConfirmOpen] = useState(false);
  const subjectRef = useRef<HTMLInputElement>(null);

  const periodOptions = useMemo(
    () => getPeriods(dataset, subYear, subDay).filter((p) => !p.isBreak),
    [dataset, subYear, subDay]
  );
  const scheduled = scheduledSubject(dataset, subYear, subDay, subPeriod, absentTeacher);
  const hasAuditIssues =
    audit.teacherClashes.length > 0 || audit.roomClashes.length > 0 || audit.overloads.length > 0;

  // Changing any input clears stale results and refills the subject from the
  // timetable when the absent teacher really has that class.
  const updateSelection = (next: {
    year?: string;
    day?: string;
    period?: number;
    teacher?: string;
  }) => {
    const year = next.year ?? subYear;
    const day = next.day ?? subDay;
    const period = next.period ?? subPeriod;
    const teacher = next.teacher ?? absentTeacher;
    setSubYear(year);
    setSubDay(day);
    setSubPeriod(period);
    setAbsentTeacher(teacher);
    setSubstitutes(null);
    setSubjectError(null);
    setSubSubject(scheduledSubject(dataset, year, day, period, teacher));
  };

  const handleSuggestSubstitute = () => {
    if (!absentTeacher) {
      onShowToast('Choose the absent instructor first.', 'error');
      return;
    }
    if (!subSubject.trim()) {
      setSubjectError(
        'Enter the subject code for this class so teachers who already teach it rank first.'
      );
      subjectRef.current?.focus();
      return;
    }
    setSubjectError(null);
    const results = schedulingService.rankSubstitutes(
      absentTeacher,
      subSubject.trim(),
      subDay,
      subPeriod,
      dataset.teachers,
      dataset,
      subYear
    );
    setSubstitutes(results);
    onShowToast(
      results.length === 0
        ? `No free faculty found for ${subDay} Lec ${subPeriod}.`
        : `Found ${results.length} available faculty member${results.length === 1 ? '' : 's'} for substitution.`,
      results.length === 0 ? 'error' : 'success'
    );
  };

  const handleExportCsv = () => {
    const csv = exportService.generateCsvReport(dataset);
    exportService.downloadFile(csv, 'GCT_CIT_Timetable_Report.csv', 'text/csv');
    onShowToast('Timetable CSV downloaded.', 'success');
  };

  const auditGroup = (title: string, items: string[]) =>
    items.length > 0 ? (
      <div className="audit-group">
        <h4 className="audit-group-heading">
          {title} ({items.length})
        </h4>
        <ul className="audit-list">
          {items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </div>
    ) : null;

  return (
    <section id="hodDashboardView" className="dashboard-section" aria-labelledby="dashboardHeading">
      <h2 id="dashboardHeading" className="section-heading">
        <i className="fas fa-tachometer-alt" aria-hidden="true"></i> Staff Demo Dashboard
      </h2>
      <p className="section-summary">
        Local demo tools for this browser copy of the timetable. Nothing here changes the official
        schedule or reaches students.
      </p>

      <div className="card-grid dashboard-card-grid">
        <article className="notice-card dashboard-card">
          <h3 className="card-title">
            <i className="fas fa-clipboard-check" aria-hidden="true"></i> Timetable Audit
          </h3>
          <p className="card-text">
            Checks every class by clock time for teacher and room clashes, plus teachers over 20
            periods a week. It reports problems; it does not generate a new timetable.
          </p>
          <button type="button" className="btn btn-primary" onClick={onRunAudit}>
            <i className="fas fa-search" aria-hidden="true"></i> Run audit
          </button>
          <p className="audit-summary">
            <strong>Audit score {audit.score}/100</strong> · {audit.teacherClashes.length} teacher
            clash{audit.teacherClashes.length === 1 ? '' : 'es'} · {audit.roomClashes.length}{' '}
            room clash{audit.roomClashes.length === 1 ? '' : 'es'} · {audit.overloads.length}{' '}
            overloaded teacher{audit.overloads.length === 1 ? '' : 's'}
          </p>
          {hasAuditIssues ? (
            <div className="audit-details">
              {auditGroup('Teacher clashes', audit.teacherClashes)}
              {auditGroup('Room clashes', audit.roomClashes)}
              {auditGroup(
                'Overloaded teachers (over 20 periods/week)',
                audit.overloads.map((o) => `${o.teacher} has ${o.load} periods/week`)
              )}
            </div>
          ) : (
            <p className="free-indication">
              <i className="fas fa-check-circle" aria-hidden="true"></i> No teacher clashes, room
              clashes or overloads found.
            </p>
          )}
        </article>

        <article className="notice-card dashboard-card">
          <h3 className="card-title">
            <i className="fas fa-qrcode" aria-hidden="true"></i> Demo Passcode QR
          </h3>
          <p className="card-text">
            Shows a real, scannable QR encoding a 15-minute demo passcode. Scanning it does not
            record or verify attendance; that needs a server.
          </p>
          <button type="button" className="btn btn-secondary" onClick={onOpenQrModal}>
            <i className="fas fa-qrcode" aria-hidden="true"></i> Show demo QR (no attendance
            recording)
          </button>
        </article>

        <article className="notice-card dashboard-card">
          <h3 className="card-title">
            <i className="fas fa-file-export" aria-hidden="true"></i> Exports
          </h3>
          <p className="card-text">
            CSV contains every scheduled slot for all three years. The calendar file (.ics)
            contains the {activeYear} Year timetable for import into a calendar app.
          </p>
          <div className="button-row">
            <button type="button" className="btn btn-secondary" onClick={handleExportCsv}>
              <i className="fas fa-download" aria-hidden="true"></i> Export CSV report
            </button>
            <button type="button" className="btn btn-secondary" onClick={onExportIcs}>
              <i className="fas fa-calendar-plus" aria-hidden="true"></i> Export {activeYear} Year
              calendar (.ics)
            </button>
          </div>
        </article>
      </div>

      <article className="notice-card dashboard-card substitute-card">
        <h3 className="card-title">
          <i className="fas fa-user-clock" aria-hidden="true"></i> Faculty Substitution Finder
        </h3>
        <p className="card-text">
          Pick the year, absent instructor, day and period to find teachers free at that clock
          time, ranked by whether they already teach the subject and by lower workload. The
          subject is filled in from the timetable when that class exists.
        </p>

        <div className="substitute-form-grid">
          <div className="form-group">
            <label htmlFor="sub-year">Year</label>
            <select
              id="sub-year"
              className="form-select"
              value={subYear}
              onChange={(e) => updateSelection({ year: e.target.value })}
            >
              <option value="1st">1st Year</option>
              <option value="2nd">2nd Year</option>
              <option value="3rd">3rd Year</option>
            </select>
          </div>
          <div className="form-group">
            <label htmlFor="sub-absent-teacher">Absent instructor</label>
            <select
              id="sub-absent-teacher"
              className="form-select"
              value={absentTeacher}
              onChange={(e) => updateSelection({ teacher: e.target.value })}
            >
              {dataset.teachers.map((t) => (
                <option key={t.id} value={t.name}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
          <div className="form-group">
            <label htmlFor="sub-day">Day of week</label>
            <select
              id="sub-day"
              className="form-select"
              value={subDay}
              onChange={(e) => updateSelection({ day: e.target.value })}
            >
              {dataset.days.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
          <div className="form-group">
            <label htmlFor="sub-period">Period</label>
            <select
              id="sub-period"
              className="form-select"
              value={subPeriod}
              onChange={(e) => updateSelection({ period: Number(e.target.value) })}
            >
              {periodOptions.map((p) => (
                <option key={String(p.num)} value={Number(p.num)}>
                  {p.label} ({formatPeriodRange(p)})
                </option>
              ))}
            </select>
          </div>
          <div className="form-group">
            <label htmlFor="sub-subject">Subject code</label>
            <input
              ref={subjectRef}
              id="sub-subject"
              type="text"
              className="form-input"
              value={subSubject}
              placeholder="For example CIT-392(P)"
              aria-invalid={subjectError ? true : undefined}
              aria-describedby={
                subjectError ? 'sub-subject-hint sub-subject-error' : 'sub-subject-hint'
              }
              onChange={(e) => {
                setSubSubject(e.target.value);
                setSubjectError(null);
                setSubstitutes(null);
              }}
            />
            <p id="sub-subject-hint" className="field-hint">
              {scheduled
                ? `${absentTeacher} is scheduled to teach ${scheduled} in this slot.`
                : `${absentTeacher || 'The absent instructor'} has no class scheduled in this slot; enter the subject manually.`}
            </p>
            {subjectError && (
              <p id="sub-subject-error" className="field-error" role="alert">
                {subjectError}
              </p>
            )}
          </div>
        </div>

        <button type="button" className="btn btn-primary" onClick={handleSuggestSubstitute}>
          <i className="fas fa-search" aria-hidden="true"></i> Find ranked substitutes
        </button>

        <div aria-live="polite">
          {substitutes && (
            <div className="substitute-results">
              <h4 className="audit-group-heading">
                Ranked available substitutes ({substitutes.length}) for {subYear} Year, {subDay}{' '}
                Lec {subPeriod}
              </h4>
              {substitutes.length === 0 ? (
                <p className="empty-inline">
                  No free instructors found for {subDay} Lec {subPeriod}. Try another period, or
                  check the Faculty Workload view for the full picture.
                </p>
              ) : (
                <div className="card-grid substitute-grid">
                  {substitutes.map((sub) => (
                    <article key={sub.teacher} className="substitute-result-card">
                      <div className="card-title-row">
                        <strong>{sub.teacher}</strong>
                        <span className="role-badge teacher">Rank score {sub.score}</span>
                      </div>
                      <p className="card-subtitle">{sub.designation}</p>
                      <p className="free-indication">
                        <i className="fas fa-check-circle" aria-hidden="true"></i> Free at Lec{' '}
                        {subPeriod} ({sub.workload} periods/week)
                        {sub.subjectMatch ? ', already teaches this subject' : ''}
                      </p>
                    </article>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </article>

      <div className="controls-bar non-printable dashboard-admin-bar">
        <div className="dashboard-admin-note">
          <i className="fas fa-user-shield" aria-hidden="true"></i>
          <span>Local staff demo. Changes stay in this browser only.</span>
        </div>
        <button
          type="button"
          className="btn btn-danger-outline"
          onClick={() => setIsResetConfirmOpen(true)}
        >
          <i className="fas fa-undo" aria-hidden="true"></i> Reset to official schedule
        </button>
      </div>

      <ModalShell
        isOpen={isResetConfirmOpen}
        onClose={() => setIsResetConfirmOpen(false)}
        labelledBy="reset-confirm-title"
        describedBy="reset-confirm-description"
      >
        <div className="modal-header">
          <h2 id="reset-confirm-title">Reset this browser copy?</h2>
          <button
            type="button"
            className="close-btn"
            aria-label="Close reset confirmation"
            onClick={() => setIsResetConfirmOpen(false)}
          >
            &times;
          </button>
        </div>
        <p id="reset-confirm-description" className="card-text">
          This discards every timetable edit and demo notice saved in this browser and restores
          the official schedule (w.e.f {dataset.institution.wef}). The official schedule itself is
          not changed. This cannot be undone.
        </p>
        <div className="modal-actions">
          <button
            type="button"
            className="btn btn-secondary"
            data-autofocus
            onClick={() => setIsResetConfirmOpen(false)}
          >
            Keep my local copy
          </button>
          <button
            type="button"
            className="btn btn-danger"
            onClick={() => {
              setIsResetConfirmOpen(false);
              onResetSchedule();
            }}
          >
            <i className="fas fa-undo" aria-hidden="true"></i> Yes, reset to official schedule
          </button>
        </div>
      </ModalShell>
    </section>
  );
};
