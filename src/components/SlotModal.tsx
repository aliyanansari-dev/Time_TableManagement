import React, { useEffect, useRef, useState } from 'react';
import { Dataset, TimetableSlot } from '../types';
import { getPeriods, schedulingService } from '../services/schedulingService';
import { ModalShell, formatPeriodRange } from './shared';

interface SlotModalProps {
  isOpen: boolean;
  day: string;
  period: number;
  existingSlot?: TimetableSlot;
  activeYear: string;
  dataset: Dataset;
  onClose: () => void;
  onSave: (day: string, period: number, subject: string, teacher: string, room: string) => void;
  onDelete: (day: string, period: number) => void;
  onShowToast: (msg: string, type: 'info' | 'success' | 'error') => void;
}

export const SlotModal: React.FC<SlotModalProps> = ({
  isOpen,
  day,
  period,
  existingSlot,
  activeYear,
  dataset,
  onClose,
  onSave,
  onDelete,
  onShowToast
}) => {
  const [subject, setSubject] = useState('');
  const [teacher, setTeacher] = useState('');
  const [room, setRoom] = useState('');
  const [subjectError, setSubjectError] = useState<string | null>(null);
  const [conflicts, setConflicts] = useState<string[]>([]);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const subjectRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    setSubject(existingSlot?.subject ?? '');
    // Keep a teacher or room that is no longer in the lists selectable, so
    // opening the editor never silently changes the saved slot.
    setTeacher(existingSlot?.teacher ?? dataset.teachers[0]?.name ?? '');
    setRoom(existingSlot?.room ?? dataset.rooms[0] ?? '');
    setSubjectError(null);
    setConflicts([]);
    setConfirmingDelete(false);
  }, [existingSlot, isOpen, dataset]);

  if (!isOpen) return null;

  const periodInfo = getPeriods(dataset, activeYear, day).find((p) => p.num === period);
  const teacherOptions = dataset.teachers.some((t) => t.name === teacher)
    ? dataset.teachers
    : [...dataset.teachers, { id: 'current-teacher', name: teacher, designation: '' }];
  const roomOptions = dataset.rooms.includes(room) ? dataset.rooms : [...dataset.rooms, room];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanSubject = subject.trim();
    if (!cleanSubject) {
      setSubjectError('Enter the subject code, for example CIT-392(P) or Math-123.');
      setConflicts([]);
      subjectRef.current?.focus();
      return;
    }
    if (!teacher || !room) {
      onShowToast('Choose both an instructor and a room before saving.', 'error');
      return;
    }
    setSubjectError(null);

    // Clock-time check across all years; the slot being edited is ignored.
    const result = schedulingService.checkConflicts(activeYear, day, period, teacher, room, dataset);
    if (result.hasConflict) {
      setConflicts(result.conflicts);
      return;
    }
    setConflicts([]);
    onSave(day, period, cleanSubject, teacher, room);
  };

  return (
    <ModalShell isOpen={isOpen} onClose={onClose} labelledBy="slot-modal-title">
      <div className="modal-header">
        <h2 id="slot-modal-title">
          <i className="fas fa-edit" aria-hidden="true"></i>{' '}
          {existingSlot ? 'Edit' : 'Add'} class: {activeYear} Year, {day} Lec {period}
          {periodInfo ? ` (${formatPeriodRange(periodInfo)})` : ''}
        </h2>
        <button
          type="button"
          className="close-btn"
          aria-label="Close slot editor"
          onClick={onClose}
        >
          &times;
        </button>
      </div>

      <form onSubmit={handleSubmit} noValidate>
        <div className="form-group">
          <label htmlFor="slot-subject">
            <i className="fas fa-book" aria-hidden="true"></i> Subject code and title
          </label>
          <input
            ref={subjectRef}
            id="slot-subject"
            type="text"
            className="form-input"
            placeholder="For example CIT-392(P) or Math-123"
            value={subject}
            data-autofocus
            aria-invalid={subjectError ? true : undefined}
            aria-describedby={subjectError ? 'slot-subject-hint slot-subject-error' : 'slot-subject-hint'}
            onChange={(e) => {
              setSubject(e.target.value);
              setSubjectError(null);
              setConflicts([]);
            }}
          />
          <p id="slot-subject-hint" className="field-hint">
            Add (P) for practical, (T) for theory, or (T,P) for both. The badge in the grid
            follows this suffix.
          </p>
          {subjectError && (
            <p id="slot-subject-error" className="field-error" role="alert">
              {subjectError}
            </p>
          )}
        </div>

        <div className="form-group">
          <label htmlFor="slot-teacher">
            <i className="fas fa-user-tie" aria-hidden="true"></i> Assigned instructor
          </label>
          <select
            id="slot-teacher"
            className="form-select"
            value={teacher}
            onChange={(e) => {
              setTeacher(e.target.value);
              setConflicts([]);
            }}
          >
            {teacherOptions.map((t) => (
              <option key={t.id} value={t.name}>
                {t.name}
                {t.designation ? ` (${t.designation})` : ''}
              </option>
            ))}
          </select>
        </div>

        <div className="form-group">
          <label htmlFor="slot-room">
            <i className="fas fa-door-open" aria-hidden="true"></i> Assigned lab or room
          </label>
          <select
            id="slot-room"
            className="form-select"
            value={room}
            onChange={(e) => {
              setRoom(e.target.value);
              setConflicts([]);
            }}
          >
            {roomOptions.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </div>

        {conflicts.length > 0 && (
          <div className="conflict-message" role="alert">
            <p>
              <strong>Not saved. This slot clashes by clock time:</strong>
            </p>
            <ul className="audit-list">
              {conflicts.map((conflict) => (
                <li key={conflict}>{conflict}</li>
              ))}
            </ul>
            <p>Choose a different instructor, room or period, then save again.</p>
          </div>
        )}

        <p className="gateway-note">
          Saving changes only this browser copy of the timetable. It does not publish anything to
          students or other devices.
        </p>

        {confirmingDelete && existingSlot ? (
          <div className="delete-confirm" role="alert">
            <p>
              Delete {existingSlot.subject} from {day} Lec {period} in this browser copy?
            </p>
            <div className="modal-actions">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setConfirmingDelete(false)}
              >
                Keep this class
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => onDelete(day, period)}
              >
                <i className="fas fa-trash" aria-hidden="true"></i> Yes, delete slot
              </button>
            </div>
          </div>
        ) : (
          <div className="modal-actions modal-actions-split">
            {existingSlot ? (
              <button
                type="button"
                className="btn btn-danger-outline"
                onClick={() => setConfirmingDelete(true)}
              >
                <i className="fas fa-trash" aria-hidden="true"></i> Delete slot
              </button>
            ) : (
              <span></span>
            )}
            <div className="button-row">
              <button type="button" className="btn btn-secondary" onClick={onClose}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary">
                <i className="fas fa-save" aria-hidden="true"></i> Save period
              </button>
            </div>
          </div>
        )}
      </form>
    </ModalShell>
  );
};
