import React, { useEffect, useState, useMemo } from 'react';
import { CurrentUser, Dataset, TimetableSlot, ToastMessage } from './types';
import { INITIAL_DATA } from './data/initialData';
import { getPeriods, schedulingService, timetableFor } from './services/schedulingService';
import { exportService } from './services/exportService';
import { AuthGateway } from './components/AuthGateway';
import { DeptHeader } from './components/DeptHeader';
import { LiveTrackerBanner } from './components/LiveTrackerBanner';
import { ControlsBar } from './components/ControlsBar';
import { TimetableGrid } from './components/TimetableGrid';
import { FacultyWorkload } from './components/FacultyWorkload';
import { LabUsage } from './components/LabUsage';
import { NoticeBoard } from './components/NoticeBoard';
import { HodDashboard } from './components/HodDashboard';
import { SlotModal } from './components/SlotModal';
import { NoticeModal } from './components/NoticeModal';
import { QrModal } from './components/QrModal';
import { ToastContainer } from './components/Toast';
import { isStaffUser } from './components/shared';

type View = 'timetable' | 'teachers' | 'rooms' | 'notices' | 'dashboard';

function loadSavedUser(): CurrentUser {
  const saved = localStorage.getItem('gct_cit_user');
  if (!saved) return null;
  try {
    const parsed = JSON.parse(saved);
    if (parsed && typeof parsed.name === 'string' && typeof parsed.role === 'string') {
      return parsed as CurrentUser;
    }
  } catch {
    // Corrupt local profile: fall through and clear it below.
  }
  localStorage.removeItem('gct_cit_user');
  return null;
}

function loadDataset(): Dataset {
  const expectedVer = INITIAL_DATA.version;
  const savedVer = localStorage.getItem('gct_cit_timetable_version');
  if (savedVer === expectedVer) {
    const saved = localStorage.getItem('gct_cit_timetable_db');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (
          parsed &&
          parsed.institution &&
          parsed.timetable_1st &&
          parsed.timetable_2nd &&
          parsed.timetable_3rd &&
          Array.isArray(parsed.announcements)
        ) {
          return parsed as Dataset;
        }
      } catch (e) {
        console.error('Failed to parse cached dataset', e);
      }
    }
  }
  // Dataset version changed (or first visit): start from the official data.
  localStorage.setItem('gct_cit_timetable_version', expectedVer);
  localStorage.setItem('gct_cit_timetable_db', JSON.stringify(INITIAL_DATA));
  return INITIAL_DATA;
}

export const App: React.FC = () => {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    return localStorage.getItem('gct_cit_theme') === 'dark' ? 'dark' : 'light';
  });

  // Current local profile (student format check or staff demo; not verified identity)
  const [currentUser, setCurrentUser] = useState<CurrentUser>(loadSavedUser);
  const [dataset, setDataset] = useState<Dataset>(loadDataset);

  const [activeYear, setActiveYear] = useState<string>(() => {
    if (currentUser && 'year' in currentUser && currentUser.year) {
      return currentUser.year;
    }
    return '1st';
  });

  const [activeView, setActiveView] = useState<View>('timetable');
  const [searchQuery, setSearchQuery] = useState('');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const [slotModal, setSlotModal] = useState<{
    isOpen: boolean;
    day: string;
    period: number;
    existingSlot?: TimetableSlot;
  }>({
    isOpen: false,
    day: 'Monday',
    period: 1
  });

  const [isNoticeModalOpen, setIsNoticeModalOpen] = useState(false);
  const [isQrModalOpen, setIsQrModalOpen] = useState(false);

  useEffect(() => {
    document.body.classList.toggle('dark-theme', theme === 'dark');
    localStorage.setItem('gct_cit_theme', theme);
  }, [theme]);

  // Persist dataset in this browser only, keeping the version marker in step.
  const saveDataset = (newDataset: Dataset) => {
    setDataset(newDataset);
    localStorage.setItem('gct_cit_timetable_db', JSON.stringify(newDataset));
    localStorage.setItem('gct_cit_timetable_version', newDataset.version);
  };

  const showToast = (message: string, type: 'info' | 'success' | 'error' = 'info') => {
    const id = Date.now().toString() + Math.random().toString(36).slice(2, 6);
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  };

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    showToast(`Switched to ${next} theme.`, 'info');
  };

  const handleLoginSuccess = (user: CurrentUser, detectedYear?: string) => {
    setCurrentUser(user);
    localStorage.setItem('gct_cit_user', JSON.stringify(user));
    if (detectedYear) {
      setActiveYear(detectedYear);
    }
    if (!isStaffUser(user)) {
      setActiveView('timetable');
    }
    showToast(`Welcome ${user?.name}. Edits are saved only in this browser.`, 'success');
  };

  const handleLogout = () => {
    setCurrentUser(null);
    localStorage.removeItem('gct_cit_user');
    setActiveView('timetable');
    setSearchQuery('');
    showToast('Local profile cleared.', 'info');
  };

  const handleExportCalendarIcs = () => {
    const icsContent = exportService.generateIcsFeed(
      activeYear,
      timetableFor(dataset, activeYear),
      (year, day) => getPeriods(dataset, year, day)
    );
    exportService.downloadFile(
      icsContent,
      `GCT_Bhakkar_CIT_${activeYear}_Year_Schedule.ics`,
      'text/calendar;charset=utf-8'
    );
    showToast(`Exported calendar (.ics) for ${activeYear} Year CIT.`, 'success');
  };

  const audit = useMemo(() => schedulingService.auditTimetable(dataset), [dataset]);

  const handleSlotClick = (day: string, period: number, existing?: TimetableSlot) => {
    if (!isStaffUser(currentUser)) return;
    setSlotModal({ isOpen: true, day, period, existingSlot: existing });
  };

  const handleSaveSlot = (day: string, period: number, subject: string, teacher: string, room: string) => {
    const ttKey = `timetable_${activeYear}` as keyof Dataset;
    const currentTt = { ...timetableFor(dataset, activeYear) };
    const daySlots = [...(currentTt[day] || [])].filter((s) => s.period !== period);
    daySlots.push({ period, subject, teacher, room });
    daySlots.sort((a, b) => a.period - b.period);
    currentTt[day] = daySlots;
    saveDataset({ ...dataset, [ttKey]: currentTt });
    setSlotModal({ isOpen: false, day: 'Monday', period: 1 });
    showToast('Slot saved in this browser only.', 'success');
  };

  const handleDeleteSlot = (day: string, period: number) => {
    const ttKey = `timetable_${activeYear}` as keyof Dataset;
    const currentTt = { ...timetableFor(dataset, activeYear) };
    if (currentTt[day]) {
      currentTt[day] = currentTt[day].filter((s) => s.period !== period);
      saveDataset({ ...dataset, [ttKey]: currentTt });
    }
    setSlotModal({ isOpen: false, day: 'Monday', period: 1 });
    showToast("Slot removed from this browser's copy.", 'info');
  };

  const handleAddNotice = (title: string, content: string, category: string, author: string) => {
    const newNotice = {
      id: 'ann-' + Date.now(),
      title,
      content,
      category,
      date: new Date().toISOString().split('T')[0],
      author,
      pinned: false
    };
    saveDataset({
      ...dataset,
      announcements: [newNotice, ...dataset.announcements]
    });
    showToast('Notice saved in this browser only. It is not shared with students yet.', 'success');
  };

  // Audit and reset. The audit reports real clashes; it does not generate
  // or change the timetable. Reset is confirmed in the dashboard first.
  const handleRunAudit = () => {
    const res = schedulingService.auditTimetable(dataset);
    showToast(
      res.totalClashes === 0 && res.overloads.length === 0
        ? `Audit complete: no teacher or room clashes and no overloads. Audit score ${res.score}/100.`
        : `Audit complete: ${res.teacherClashes.length} teacher clash(es), ${res.roomClashes.length} room clash(es), ${res.overloads.length} overloaded teacher(s). Audit score ${res.score}/100.`,
      res.totalClashes === 0 && res.overloads.length === 0 ? 'success' : 'error'
    );
  };

  const handleResetSchedule = () => {
    saveDataset(INITIAL_DATA);
    showToast(
      `This browser's copy reset to the official schedule (w.e.f ${INITIAL_DATA.institution.wef}).`,
      'success'
    );
  };

  const handleSelectView = (view: View) => {
    if (view === 'dashboard' && !isStaffUser(currentUser)) {
      showToast('Staff demo access required for the dashboard.', 'error');
      return;
    }
    setActiveView(view);
  };

  return (
    <div className="min-h-screen">
      <AuthGateway
        isOpen={!currentUser}
        onLoginSuccess={handleLoginSuccess}
        savedUser={currentUser}
        institution={dataset.institution}
      />

      {currentUser && (
        <div id="appContainer">
          <a href="#main-content" className="skip-link">
            Skip to timetable content
          </a>
          <DeptHeader
            currentUser={currentUser}
            institution={dataset.institution}
            activeYear={activeYear}
            theme={theme}
            onToggleTheme={toggleTheme}
            onExportIcs={handleExportCalendarIcs}
            onPrint={() => window.print()}
            onLogout={handleLogout}
          />

          <main id="main-content" className="main-wrapper" tabIndex={-1}>
            <LiveTrackerBanner
              dataset={dataset}
              activeYear={activeYear}
              auditScore={audit.score}
              clashCount={audit.totalClashes}
              overloadCount={audit.overloads.length}
            />

            <ControlsBar
              activeYear={activeYear}
              onSelectYear={setActiveYear}
              activeView={activeView}
              onSelectView={handleSelectView}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              currentUser={currentUser}
            />

            {activeView === 'timetable' && (
              <section id="timetableSection" aria-label={`${activeYear} Year timetable`}>
                <TimetableGrid
                  dataset={dataset}
                  activeYear={activeYear}
                  searchQuery={searchQuery}
                  currentUser={currentUser}
                  onSlotClick={handleSlotClick}
                />
              </section>
            )}

            {activeView === 'teachers' && <FacultyWorkload dataset={dataset} />}
            {activeView === 'rooms' && <LabUsage dataset={dataset} />}

            {activeView === 'notices' && (
              <NoticeBoard
                dataset={dataset}
                currentUser={currentUser}
                onOpenPostNotice={() => setIsNoticeModalOpen(true)}
              />
            )}

            {activeView === 'dashboard' && isStaffUser(currentUser) && (
              <HodDashboard
                dataset={dataset}
                onRunAudit={handleRunAudit}
                audit={audit}
                activeYear={activeYear}
                onOpenQrModal={() => setIsQrModalOpen(true)}
                onExportIcs={handleExportCalendarIcs}
                onResetSchedule={handleResetSchedule}
                onShowToast={showToast}
              />
            )}
          </main>

          <footer>
            <p>
              &copy; 2026 Government College of Technology (GCT), Bhakkar &bull; Department of
              Computer Information Technology (CIT)
            </p>
            <div className="footer-dev-credit">
              <i className="fas fa-code-branch" aria-hidden="true"></i>
              <span>
                Designed and developed by <strong>Aliyan Ansari</strong> (DAE CIT 3rd Year Student)
              </span>
            </div>
          </footer>
        </div>
      )}

      <SlotModal
        isOpen={slotModal.isOpen}
        day={slotModal.day}
        period={slotModal.period}
        existingSlot={slotModal.existingSlot}
        activeYear={activeYear}
        dataset={dataset}
        onClose={() => setSlotModal((prev) => ({ ...prev, isOpen: false }))}
        onSave={handleSaveSlot}
        onDelete={handleDeleteSlot}
        onShowToast={showToast}
      />

      <NoticeModal
        isOpen={isNoticeModalOpen}
        currentUser={currentUser}
        onClose={() => setIsNoticeModalOpen(false)}
        onAddNotice={handleAddNotice}
      />

      <QrModal
        isOpen={isQrModalOpen}
        dataset={dataset}
        activeYear={activeYear}
        onClose={() => setIsQrModalOpen(false)}
        onShowToast={showToast}
      />

      <ToastContainer toasts={toasts} />
    </div>
  );
};
