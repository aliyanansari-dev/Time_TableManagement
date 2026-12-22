import React, { useRef, useState } from 'react';
import { CurrentUser, InstitutionInfo } from '../types';

interface AuthGatewayProps {
  isOpen: boolean;
  onLoginSuccess: (user: CurrentUser, year?: string) => void;
  savedUser: CurrentUser;
  institution: InstitutionInfo;
}

const YEAR_BY_PREFIX: Record<string, string> = { '26': '1st', '25': '2nd', '24': '3rd' };

interface FieldErrors {
  name?: string;
  roll?: string;
  year?: string;
}

export const AuthGateway: React.FC<AuthGatewayProps> = ({
  isOpen,
  onLoginSuccess,
  savedUser,
  institution
}) => {
  const [activeTab, setActiveTab] = useState<'student' | 'staff'>('student');
  const [studentName, setStudentName] = useState(
    savedUser && savedUser.role === 'student' ? savedUser.name : ''
  );
  const [rollNo, setRollNo] = useState(
    savedUser && savedUser.role === 'student' ? savedUser.rollNo : ''
  );
  const [year, setYear] = useState(
    savedUser && savedUser.role === 'student' ? savedUser.year : '3rd'
  );
  const [staffRole, setStaffRole] = useState<'faculty' | 'hod'>('hod');
  const [errors, setErrors] = useState<FieldErrors>({});

  const nameRef = useRef<HTMLInputElement>(null);
  const rollRef = useRef<HTMLInputElement>(null);
  const yearRef = useRef<HTMLSelectElement>(null);
  const studentTabRef = useRef<HTMLButtonElement>(null);
  const staffTabRef = useRef<HTMLButtonElement>(null);

  if (!isOpen) return null;

  const selectTab = (tab: 'student' | 'staff', focus = false) => {
    setActiveTab(tab);
    setErrors({});
    if (focus) {
      (tab === 'student' ? studentTabRef : staffTabRef).current?.focus();
    }
  };

  const handleTabKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      selectTab(activeTab === 'student' ? 'staff' : 'student', true);
    }
  };

  const handleRollChange = (val: string) => {
    setRollNo(val);
    setErrors((prev) => ({ ...prev, roll: undefined, year: undefined }));
    const match = val.trim().toUpperCase().match(/^(\d{2})-CIT-/);
    if (match && YEAR_BY_PREFIX[match[1]]) {
      setYear(YEAR_BY_PREFIX[match[1]]);
    }
  };

  const handleStudentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: FieldErrors = {};
    const name = studentName.trim();
    let roll = rollNo.trim().toUpperCase();

    if (!name) {
      nextErrors.name = 'Enter your full name.';
    } else if (name.length < 3) {
      nextErrors.name = 'Enter your full name, not initials only.';
    }

    if (!roll) {
      nextErrors.roll = 'Enter your CIT roll number, for example 24-CIT-015.';
    } else {
      // Auto-complete a roll number typed as digits only, using the chosen year.
      if (/^\d{1,3}$/.test(roll)) {
        const prefix = year === '3rd' ? '24' : year === '2nd' ? '25' : '26';
        roll = `${prefix}-CIT-${roll.padStart(3, '0')}`;
        setRollNo(roll);
      }
      if (!/^\d{2}-CIT-\d{3}$/.test(roll)) {
        nextErrors.roll = 'Roll number must be in the format YY-CIT-XXX, for example 24-CIT-015.';
      } else if (!YEAR_BY_PREFIX[roll.slice(0, 2)]) {
        nextErrors.roll =
          'That roll prefix is not a current CIT session. Current sessions start with 24, 25 or 26.';
      } else if (YEAR_BY_PREFIX[roll.slice(0, 2)] !== year) {
        nextErrors.year = `Roll ${roll} belongs to ${YEAR_BY_PREFIX[roll.slice(0, 2)]} Year. Change the academic year to match.`;
      }
    }

    setErrors(nextErrors);
    if (nextErrors.name) {
      nameRef.current?.focus();
      return;
    }
    if (nextErrors.roll) {
      rollRef.current?.focus();
      return;
    }
    if (nextErrors.year) {
      yearRef.current?.focus();
      return;
    }

    const detectedYear = YEAR_BY_PREFIX[roll.slice(0, 2)] ?? year;
    onLoginSuccess(
      {
        role: 'student',
        rollNo: roll,
        name,
        year: detectedYear,
        lastLoginAt: new Date().toISOString()
      },
      detectedYear
    );
  };

  // Local demo access only: there is no account system or server behind
  // this, so no password is asked for and nothing is verified.
  const handleStaffSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});
    const user: CurrentUser =
      staffRole === 'faculty'
        ? { role: 'faculty', name: 'Faculty (local demo)', email: '' }
        : { role: 'hod', name: 'HOD (local demo)', email: '' };
    onLoginSuccess(user);
  };

  return (
    <div id="authGateway" className="auth-gateway" style={{ display: 'flex' }}>
      <div className="gateway-card">
        <div className="gateway-header">
          <div className="gateway-logo-badge" aria-hidden="true">
            <i className="fas fa-graduation-cap"></i>
          </div>
          <h1>{institution.college}</h1>
          <p>
            <i className="fas fa-laptop-code" aria-hidden="true"></i> {institution.department}
          </p>
          <p className="gateway-meta-line">
            {institution.program} · {institution.session} · {institution.shift} · w.e.f{' '}
            {institution.wef}
          </p>
          <div className="dev-by-badge">
            <i className="fas fa-code" aria-hidden="true"></i> Developed by Aliyan Ansari (DAE CIT
            3rd Year)
          </div>
        </div>

        <div
          className="gateway-segmented-control"
          role="tablist"
          aria-label="Choose how to open the timetable"
          onKeyDown={handleTabKeyDown}
        >
          <button
            ref={studentTabRef}
            type="button"
            role="tab"
            id="gateway-tab-student"
            aria-selected={activeTab === 'student'}
            aria-controls="gateway-panel-student"
            tabIndex={activeTab === 'student' ? 0 : -1}
            className={`gateway-tab-btn ${activeTab === 'student' ? 'active' : ''}`}
            onClick={() => selectTab('student')}
          >
            <i className="fas fa-user-graduate" aria-hidden="true"></i> Student
          </button>
          <button
            ref={staffTabRef}
            type="button"
            role="tab"
            id="gateway-tab-staff"
            aria-selected={activeTab === 'staff'}
            aria-controls="gateway-panel-staff"
            tabIndex={activeTab === 'staff' ? 0 : -1}
            className={`gateway-tab-btn ${activeTab === 'staff' ? 'active' : ''}`}
            onClick={() => selectTab('staff')}
          >
            <i className="fas fa-user-shield" aria-hidden="true"></i> Staff demo
          </button>
        </div>

        {activeTab === 'student' ? (
          <form
            id="gateway-panel-student"
            role="tabpanel"
            aria-labelledby="gateway-tab-student"
            onSubmit={handleStudentSubmit}
            noValidate
          >
            <div className="form-group">
              <label htmlFor="gateway-student-name">Student full name</label>
              <div className="gw-input-wrapper">
                <i className="fas fa-user gw-icon" aria-hidden="true"></i>
                <input
                  ref={nameRef}
                  id="gateway-student-name"
                  type="text"
                  className="form-input"
                  placeholder="For example Aliyan Ansari"
                  autoComplete="name"
                  value={studentName}
                  aria-invalid={errors.name ? true : undefined}
                  aria-describedby={errors.name ? 'gateway-name-error' : undefined}
                  onChange={(e) => {
                    setStudentName(e.target.value);
                    setErrors((prev) => ({ ...prev, name: undefined }));
                  }}
                />
              </div>
              {errors.name && (
                <p id="gateway-name-error" className="field-error" role="alert">
                  {errors.name}
                </p>
              )}
            </div>

            <div className="form-group">
              <label htmlFor="gateway-roll-no">CIT roll number</label>
              <div className="gw-input-wrapper">
                <i className="fas fa-id-card gw-icon" aria-hidden="true"></i>
                <input
                  ref={rollRef}
                  id="gateway-roll-no"
                  type="text"
                  className="form-input"
                  placeholder="For example 24-CIT-015"
                  autoComplete="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                  value={rollNo}
                  aria-invalid={errors.roll ? true : undefined}
                  aria-describedby={
                    errors.roll ? 'gateway-roll-hint gateway-roll-error' : 'gateway-roll-hint'
                  }
                  onChange={(e) => handleRollChange(e.target.value)}
                />
              </div>
              <p id="gateway-roll-hint" className="field-hint">
                Format YY-CIT-XXX. Digits only also works; the year prefix is filled in for you.
              </p>
              {errors.roll && (
                <p id="gateway-roll-error" className="field-error" role="alert">
                  {errors.roll}
                </p>
              )}
            </div>

            <div className="form-group">
              <label htmlFor="gateway-year">Academic year</label>
              <div className="gw-input-wrapper">
                <i className="fas fa-graduation-cap gw-icon" aria-hidden="true"></i>
                <select
                  ref={yearRef}
                  id="gateway-year"
                  className="form-input"
                  value={year}
                  aria-invalid={errors.year ? true : undefined}
                  aria-describedby={errors.year ? 'gateway-year-error' : undefined}
                  onChange={(e) => {
                    setYear(e.target.value);
                    setErrors((prev) => ({ ...prev, year: undefined }));
                  }}
                >
                  <option value="1st">1st Year (26-CIT)</option>
                  <option value="2nd">2nd Year (25-CIT)</option>
                  <option value="3rd">3rd Year (24-CIT)</option>
                </select>
              </div>
              {errors.year && (
                <p id="gateway-year-error" className="field-error" role="alert">
                  {errors.year}
                </p>
              )}
            </div>

            <p className="gateway-note">
              This only checks the roll number format to pick your year. Your identity is not
              verified, and nothing is sent to a server.
            </p>
            <button type="submit" className="btn btn-primary gateway-submit-btn">
              <i className="fas fa-calendar-alt" aria-hidden="true"></i> Open timetable
            </button>
          </form>
        ) : (
          <form
            id="gateway-panel-staff"
            role="tabpanel"
            aria-labelledby="gateway-tab-staff"
            onSubmit={handleStaffSubmit}
          >
            <div className="form-group">
              <label htmlFor="gateway-staff-role">Demo role</label>
              <div className="gw-input-wrapper">
                <i className="fas fa-user-shield gw-icon" aria-hidden="true"></i>
                <select
                  id="gateway-staff-role"
                  className="form-input"
                  value={staffRole}
                  aria-describedby="gateway-staff-note"
                  onChange={(e) => setStaffRole(e.target.value as 'faculty' | 'hod')}
                >
                  <option value="hod">HOD demo</option>
                  <option value="faculty">Faculty demo</option>
                </select>
              </div>
            </div>

            <p id="gateway-staff-note" className="gateway-note gateway-note-warning">
              Local demo only. There is no staff account, password or shared database yet:
              timetable edits and notices are saved only in this browser and will not reach
              students or other devices.
            </p>

            <button type="submit" className="btn btn-primary gateway-submit-btn">
              <i className="fas fa-user-shield" aria-hidden="true"></i> Open local staff demo
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
