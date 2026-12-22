# DAE CIT Timetable - GCT Bhakkar

Timetable viewer for the **Department of Computer Information Technology (CIT)** at **Government College of Technology (GCT), Bhakkar**, built with React, TypeScript, and Vite.

- **Session**: Self Finance (2026–27)
- **Shift**: Afternoon Shift (12:10 PM – 05:20 PM)
- **Timetable revision**: Effective w.e.f 14-09-2026
- **Designed & Developed by**: Aliyan Ansari (DAE CIT 3rd Year)
- **Live site**: https://time-table-management-pearl.vercel.app/

## What it does

- Three-year timetable grid (1st, 2nd, 3rd Year) with theory/practical badges, search (`Ctrl+K` / `⌘K`), and a print-friendly sheet with the official signature block.
- Live period tracker in Pakistan Standard Time (`Asia/Karachi`), including the Friday/Jumma schedule (11:10 AM start, 1:10 PM – 2:00 PM break) and the 1st Year shifted schedule (11:30 AM start).
- Faculty workload view (periods per week, overload flag over 20) and lab/room usage view.
- Notice board.
- Calendar export: weekly recurring `.ics` file per year group, starting the week of Monday 14-09-2026.
- CSV export of every scheduled slot.
- Staff demo dashboard: timetable audit (real teacher/room clash detection by clock time, plus overloads), substitution finder (teachers free at a given time, ranked by subject taught and workload), and a demo passcode QR.

## Honest limitations

This is a front-end-only app. There is **no backend, no account system, and no shared database yet**:

- The student entry only checks the roll-number format to pick the right year. Identity is not verified.
- Staff access is a **local demo** (choose HOD or Faculty demo). There is no password because there is nothing server-side to check it against.
- Timetable edits, notices, theme, and profile are saved in the browser's `localStorage` only. They do not reach students or other devices, and clearing browser data removes them.
- The QR code is a real, scannable QR encoding a short-lived demo passcode, but scanning it does **not** record or verify attendance. Real attendance needs a server to issue and validate codes.
- The audit reports clashes in the current timetable; it does not generate a new timetable.

Real staff authentication, shared timetable/notices, and attendance records need a backend (for example Node/Express with a database) - that is future work, not part of this repo today.

## Tech stack

- React 19 + TypeScript + Vite
- `qrcode` for rendering the demo passcode QR
- Custom CSS design system (light/dark theme), FontAwesome icons, Google Fonts
- Vitest for unit tests

## Development

```bash
npm ci
npm run dev      # dev server on port 3000
npm test         # unit tests
npm run build    # typecheck + production build into dist/
npm run preview  # preview the production build
```

## Deployment

The production build is a static site in `dist/` with relative asset paths (`base: './'`), so it works on GitHub Pages (see `.github/workflows/deploy.yml`, which uploads `./dist`) and on Vercel as a Vite project with output directory `dist`.
