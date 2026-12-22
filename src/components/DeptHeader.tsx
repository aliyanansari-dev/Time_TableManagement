import React, { useEffect, useState } from 'react';
import { CurrentUser, InstitutionInfo } from '../types';
import { isStaffUser, karachiNow } from './shared';

interface DeptHeaderProps {
  currentUser: CurrentUser;
  institution: InstitutionInfo;
  activeYear: string;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onExportIcs: () => void;
  onPrint: () => void;
  onLogout: () => void;
}

export const DeptHeader: React.FC<DeptHeaderProps> = ({
  currentUser,
  institution,
  activeYear,
  theme,
  onToggleTheme,
  onExportIcs,
  onPrint,
  onLogout
}) => {
  const [clockText, setClockText] = useState('--:--:-- PKT');

  useEffect(() => {
    const updateTime = () => setClockText(karachiNow().timeLabel);
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  const staff = isStaffUser(currentUser);
  const nextTheme = theme === 'dark' ? 'light' : 'dark';

  return (
    <header className="dept-header">
      <div className="header-container">
        <div className="brand-info">
          <div className="dept-logo" aria-hidden="true">
            <i className="fas fa-graduation-cap"></i>
          </div>
          <div className="brand-titles">
            <h1>{institution.college}</h1>
            <p>
              <i className="fas fa-laptop-code" aria-hidden="true"></i> {institution.department}{' '}
              &bull; {institution.program} Timetable
            </p>
            <p className="header-meta-line">
              Session {institution.session} &bull; {institution.shift} &bull; w.e.f{' '}
              {institution.wef}
            </p>
          </div>
        </div>

        <div className="header-actions">
          <div
            id="liveClock"
            className="live-clock-pill"
            role="timer"
            aria-label={`Current time in Pakistan: ${clockText}`}
            title="Current time in Pakistan (Asia/Karachi)"
          >
            {clockText}
          </div>

          {currentUser && (
            <div id="userPill" className="user-pill">
              <i className="fas fa-user-circle" aria-hidden="true"></i>
              <span>
                {currentUser.name}
                {'rollNo' in currentUser
                  ? ` (${currentUser.rollNo}, ${currentUser.year} Year)`
                  : ` (${currentUser.role.toUpperCase()})`}
              </span>
              <span className={`role-badge ${currentUser.role}`}>
                {staff ? 'Local demo' : 'Student'}
              </span>
            </div>
          )}

          <button
            id="themeToggleBtn"
            type="button"
            className="btn btn-outline-light btn-icon header-action-btn"
            title={`Switch to ${nextTheme} theme`}
            aria-label={`Switch to ${nextTheme} theme`}
            aria-pressed={theme === 'dark'}
            onClick={onToggleTheme}
          >
            <i className={theme === 'dark' ? 'fas fa-sun' : 'fas fa-moon'} aria-hidden="true"></i>
          </button>

          <button
            id="exportIcsBtn"
            type="button"
            className="btn btn-outline-light header-action-btn"
            title={`Export ${activeYear} Year calendar file (.ics)`}
            aria-label={`Export ${activeYear} Year timetable as a calendar file (.ics)`}
            onClick={onExportIcs}
          >
            <i className="fas fa-calendar-plus" aria-hidden="true"></i> Calendar (.ics)
          </button>

          <button
            id="printBtn"
            type="button"
            className="btn btn-outline-light header-action-btn"
            title="Print the official timetable sheet"
            aria-label="Print the official timetable sheet"
            onClick={onPrint}
          >
            <i className="fas fa-print" aria-hidden="true"></i> Print
          </button>

          <button
            id="logoutBtn"
            type="button"
            className="btn btn-outline-light header-action-btn"
            title="Clear the local profile saved in this browser"
            aria-label="Exit and clear the local profile saved in this browser"
            onClick={onLogout}
          >
            <i className="fas fa-sign-out-alt" aria-hidden="true"></i> Exit
          </button>
        </div>
      </div>
    </header>
  );
};
