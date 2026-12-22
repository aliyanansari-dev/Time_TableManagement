/**
 * Local demo passcode for the QR modal.
 *
 * There is no backend, so nothing here verifies a student or records
 * attendance. The code is a random, short-lived token rendered as a real
 * QR image so the flow can be demonstrated; a server would need to issue
 * and validate these codes for real attendance.
 */
export interface QrData {
  code: string;
  /** Text encoded into the QR image. */
  payload: string;
  year: string;
  /** Active period number, or null when no class period is running. */
  period: number | null;
  day: string;
  expiresAt: string;
  validForMinutes: number;
}

function randomCode(): string {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  return [...bytes].map((b) => b.toString(36).toUpperCase().padStart(2, '0')).join('').slice(0, 8);
}

export class AttendanceService {
  generateDemoPasscode(year: string, period: number | null, day: string): QrData {
    const validForMinutes = 15;
    const expiresAt = new Date(Date.now() + validForMinutes * 60 * 1000);
    const code = `CIT-${randomCode()}`;
    const payload = [
      'GCT-BHAKKAR-CIT-DEMO-PASSCODE',
      `year=${year}`,
      `day=${day}`,
      `period=${period ?? 'none'}`,
      `code=${code}`,
      `expires=${expiresAt.toISOString()}`,
    ].join('|');
    return { code, payload, year, period, day, expiresAt: expiresAt.toISOString(), validForMinutes };
  }
}

export const attendanceService = new AttendanceService();
