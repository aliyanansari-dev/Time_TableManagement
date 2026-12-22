import React, { useEffect, useRef } from 'react';
import { CurrentUser } from '../types';
import { isStaffUser } from './shared';

type View = 'timetable' | 'teachers' | 'rooms' | 'notices' | 'dashboard';

interface ControlsBarProps {
  activeYear: string;
  onSelectYear: (year: string) => void;
  activeView: View;
  onSelectView: (view: View) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  currentUser: CurrentUser;
}

const YEARS = ['1st', '2nd', '3rd'];
const VIEWS: Array<{ id: View; label: string; icon: string; staffOnly?: boolean }> = [
  { id: 'timetable', label: 'Timetable Grid', icon: 'fa-calendar-alt' },
  { id: 'teachers', label: 'Faculty Workload', icon: 'fa-chalkboard-teacher' },
  { id: 'rooms', label: 'Lab Usage', icon: 'fa-desktop' },
  { id: 'notices', label: 'Notice Board', icon: 'fa-bullhorn' },
  { id: 'dashboard', label: 'Staff Demo Dashboard', icon: 'fa-tachometer-alt', staffOnly: true }
];

export const ControlsBar: React.FC<ControlsBarProps> = ({
  activeYear,
  onSelectYear,
  activeView,
  onSelectView,
  searchQuery,
  onSearchChange,
  currentUser
}) => {
  const searchInputRef = useRef<HTMLInputElement>(null);
  const staff = isStaffUser(currentUser);
  const isMac =
    typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || '');
  const shortcutLabel = isMac ? 'Cmd K' : 'Ctrl K';

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const clearSearch = () => {
    onSearchChange('');
    searchInputRef.current?.focus();
  };

  return (
    <div className="controls-bar">
      <div className="tabs-group year-tabs" role="group" aria-label="Select academic year">
        {YEARS.map((year) => (
          <button
            key={year}
            type="button"
            className={`tab-btn year-tab-btn ${activeYear === year ? 'active' : ''}`}
            aria-pressed={activeYear === year}
            onClick={() => onSelectYear(year)}
          >
            <i className="fas fa-user-graduate" aria-hidden="true"></i> {year} Year
          </button>
        ))}
      </div>

      <div className="controls-divider" aria-hidden="true"></div>

      <nav className="tabs-group view-tabs" aria-label="Timetable sections">
        {VIEWS.filter((view) => !view.staffOnly || staff).map((view) => (
          <button
            key={view.id}
            type="button"
            className={`tab-btn nav-view-btn ${view.staffOnly ? 'admin-only visible' : ''} ${
              activeView === view.id ? 'active' : ''
            }`.trim()}
            aria-pressed={activeView === view.id}
            aria-current={activeView === view.id ? 'page' : undefined}
            onClick={() => onSelectView(view.id)}
          >
            <i className={`fas ${view.icon}`} aria-hidden="true"></i> {view.label}
          </button>
        ))}
      </nav>

      <div className="search-filter-box">
        <label htmlFor="searchInput" className="visually-hidden">
          Search the {activeYear} Year timetable by subject, teacher or room
        </label>
        <div className="input-icon-wrapper">
          <i className="fas fa-search search-icon" aria-hidden="true"></i>
          <input
            ref={searchInputRef}
            type="search"
            id="searchInput"
            className="form-input"
            placeholder="Search subject, teacher, lab..."
            aria-describedby="searchScopeHint"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape' && searchQuery) {
                e.preventDefault();
                clearSearch();
              }
            }}
          />
          {searchQuery ? (
            <button
              type="button"
              className="search-clear-btn"
              aria-label="Clear timetable search"
              onClick={clearSearch}
            >
              <i className="fas fa-times" aria-hidden="true"></i>
            </button>
          ) : (
            <span className="search-kbd-hint" aria-hidden="true">
              {shortcutLabel}
            </span>
          )}
        </div>
        <p id="searchScopeHint" className="search-scope-note">
          {activeView === 'timetable'
            ? `Press ${shortcutLabel} to search. Matching slots stay highlighted, the rest dim.`
            : 'This search applies to the Timetable Grid view.'}
        </p>
      </div>
    </div>
  );
};
