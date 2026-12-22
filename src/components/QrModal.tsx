import React, { useCallback, useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Dataset } from '../types';
import { attendanceService, QrData } from '../services/attendanceService';
import { getPeriods, toMinutes } from '../services/schedulingService';
import { ModalShell, karachiNow } from './shared';

interface QrModalProps {
  isOpen: boolean;
  activeYear: string;
  dataset: Dataset;
  onClose: () => void;
  onShowToast: (msg: string, type: 'info' | 'success' | 'error') => void;
}

/** Current Karachi weekday and active period number for the year, if any. */
function currentPeriod(dataset: Dataset, year: string): { day: string; period: number | null } {
  const k = karachiNow();
  const active = getPeriods(dataset, year, k.dayName).find((p) => {
    const start = toMinutes(p.start);
    const end = toMinutes(p.end);
    return !p.isBreak && start !== null && end !== null && k.minutes >= start && k.minutes < end;
  });
  return { day: k.dayName, period: typeof active?.num === 'number' ? active.num : null };
}

export const QrModal: React.FC<QrModalProps> = ({ isOpen, activeYear, dataset, onClose, onShowToast }) => {
  const [qrData, setQrData] = useState<QrData | null>(null);
  const [qrImage, setQrImage] = useState<string>('');
  const [qrError, setQrError] = useState(false);
  const [secondsRemaining, setSecondsRemaining] = useState(900);

  const rotate = useCallback(() => {
    const { day, period } = currentPeriod(dataset, activeYear);
    setQrData(attendanceService.generateDemoPasscode(activeYear, period, day));
    setSecondsRemaining(900);
  }, [dataset, activeYear]);

  useEffect(() => {
    if (isOpen) rotate();
  }, [isOpen, rotate]);

  useEffect(() => {
    if (!qrData) return;
    let cancelled = false;
    setQrError(false);
    QRCode.toDataURL(qrData.payload, { width: 440, margin: 2 })
      .then((url) => {
        if (!cancelled) setQrImage(url);
      })
      .catch(() => {
        if (!cancelled) {
          setQrImage('');
          setQrError(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [qrData]);

  useEffect(() => {
    if (!isOpen) return;
    const timer = setInterval(() => {
      setSecondsRemaining((prev) => {
        if (prev <= 1) {
          rotate();
          return 900;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [isOpen, rotate]);

  if (!isOpen) return null;

  const minutes = Math.floor(secondsRemaining / 60);
  const seconds = secondsRemaining % 60;
  const timeFormatted = `${minutes}:${seconds < 10 ? '0' : ''}${seconds}`;

  const copyCode = async () => {
    if (!qrData?.code) return;
    try {
      await navigator.clipboard.writeText(qrData.code);
      onShowToast('Demo passcode copied to clipboard.', 'success');
    } catch {
      onShowToast('Copy failed. Read the passcode from the screen instead.', 'error');
    }
  };

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      labelledBy="qr-modal-title"
      describedBy="qr-modal-note"
      containerClassName="qr-modal-container"
    >
      <div className="modal-header">
        <h2 id="qr-modal-title">
          <i className="fas fa-qrcode" aria-hidden="true"></i> Demo Passcode QR
        </h2>
        <button
          type="button"
          className="close-btn"
          aria-label="Close demo QR"
          onClick={onClose}
        >
          &times;
        </button>
      </div>

      <div className="qr-image-frame">
        {qrImage ? (
          <img
            src={qrImage}
            alt={`QR code encoding demo passcode ${qrData?.code ?? ''}`}
            width={188}
            height={188}
          />
        ) : qrError ? (
          <p className="qr-error-text" role="alert">
            The QR image could not be generated. Use the passcode text below, or generate a new
            passcode.
          </p>
        ) : (
          <p className="qr-loading-text">Generating QR...</p>
        )}
      </div>

      <div className="qr-code-row">
        <button
          type="button"
          className="qr-code-button"
          onClick={copyCode}
          aria-label={`Copy demo passcode ${qrData?.code ?? ''} to clipboard`}
          title="Copy passcode"
        >
          {qrData?.code} <i className="fas fa-copy" aria-hidden="true"></i>
        </button>
      </div>

      <p className="qr-period-line">
        {qrData?.period
          ? `${qrData.day}, Lec ${qrData.period} (${activeYear} Year). `
          : `No class period is running right now (${qrData?.day ?? ''}, ${activeYear} Year). `}
        New passcode in <strong>{timeFormatted}</strong>.
      </p>
      <p id="qr-modal-note" className="gateway-note gateway-note-warning">
        Local demo only: this QR encodes the passcode above, but scanning it does not record or
        verify attendance. That needs a server to issue and check codes.
      </p>

      <button
        type="button"
        className="btn btn-secondary qr-rotate-btn"
        data-autofocus
        onClick={() => {
          rotate();
          onShowToast('New demo passcode generated.', 'info');
        }}
      >
        <i className="fas fa-sync" aria-hidden="true"></i> Generate new passcode
      </button>
    </ModalShell>
  );
};
