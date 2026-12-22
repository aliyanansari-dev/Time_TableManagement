import React, { useEffect, useRef } from 'react';
import { CurrentUser, Period } from '../types';
import { toMinutes } from '../services/schedulingService';

/** Staff demo roles that may edit the local copy. There is no real account system. */
export function isStaffUser(user: CurrentUser): boolean {
  return !!user && user.role !== 'student';
}

export interface KarachiNow {
  /** Weekday name in Asia/Karachi, for example "Friday". */
  dayName: string;
  /** Minutes since midnight in Asia/Karachi. */
  minutes: number;
  /** Seconds since midnight in Asia/Karachi. */
  seconds: number;
  /** For example "Friday, 18 September 2026". */
  dateLabel: string;
  /** For example "1:05:09 PM PKT". */
  timeLabel: string;
}

/**
 * Current time in Asia/Karachi, read with Intl parts so the result does not
 * depend on the viewer's device timezone or on reparsing a locale string.
 */
export function karachiNow(now: Date = new Date()): KarachiNow {
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Karachi',
      weekday: 'long',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23'
    }).formatToParts(now);
    const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
    const hour = Number(get('hour')) % 24;
    const minute = Number(get('minute'));
    const second = Number(get('second'));
    const dateLabel = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Karachi',
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    }).format(now);
    const hour12 = hour % 12 === 0 ? 12 : hour % 12;
    const suffix = hour < 12 ? 'AM' : 'PM';
    const pad = (n: number) => String(n).padStart(2, '0');
    return {
      dayName: get('weekday'),
      minutes: hour * 60 + minute,
      seconds: hour * 3600 + minute * 60 + second,
      dateLabel,
      timeLabel: `${hour12}:${pad(minute)}:${pad(second)} ${suffix} PKT`
    };
  } catch {
    const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    return {
      dayName: dayNames[now.getDay()],
      minutes: now.getHours() * 60 + now.getMinutes(),
      seconds: now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds(),
      dateLabel: now.toLocaleDateString('en-GB', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      }),
      timeLabel: `${now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', second: '2-digit' })} PKT`
    };
  }
}

/** "13:10" becomes "1:10 PM". Returns the input unchanged if it cannot be parsed. */
export function formatClockTime(hhmm?: string): string {
  const total = toMinutes(hhmm);
  if (total === null) return hhmm ?? '';
  const hour = Math.floor(total / 60);
  const minute = total % 60;
  const hour12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${hour12}:${String(minute).padStart(2, '0')} ${hour < 12 ? 'AM' : 'PM'}`;
}

/** Period range in 12-hour form, for example "12:10 PM to 12:50 PM". */
export function formatPeriodRange(period: Period): string {
  if (period.start && period.end) {
    return `${formatClockTime(period.start)} to ${formatClockTime(period.end)}`;
  }
  return period.time;
}

interface ModalShellProps {
  isOpen: boolean;
  onClose: () => void;
  /** id of the heading element inside the dialog. */
  labelledBy: string;
  describedBy?: string;
  containerClassName?: string;
  containerStyle?: React.CSSProperties;
  children: React.ReactNode;
}

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Dialog shell shared by every modal: role and aria wiring, Escape to close,
 * a Tab focus trap, initial focus (element with data-autofocus, else the
 * first focusable element), focus returned to the opener on close, and
 * click on the backdrop to close.
 */
export const ModalShell: React.FC<ModalShellProps> = ({
  isOpen,
  onClose,
  labelledBy,
  describedBy,
  containerClassName,
  containerStyle,
  children
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!isOpen) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const container = containerRef.current;
    const initial =
      container?.querySelector<HTMLElement>('[data-autofocus]') ??
      container?.querySelector<HTMLElement>(FOCUSABLE) ??
      container;
    initial?.focus();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCloseRef.current();
        return;
      }
      if (e.key !== 'Tab' || !containerRef.current) return;
      const focusable = Array.from(
        containerRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)
      ).filter((el) => el.offsetParent !== null || el === document.activeElement);
      if (focusable.length === 0) {
        e.preventDefault();
        containerRef.current.focus();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      if (previouslyFocused && document.contains(previouslyFocused)) {
        previouslyFocused.focus();
      }
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div
      className="modal-overlay active"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={containerRef}
        className={`modal-container ${containerClassName ?? ''}`.trim()}
        style={containerStyle}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        aria-describedby={describedBy}
        tabIndex={-1}
      >
        {children}
      </div>
    </div>
  );
};
