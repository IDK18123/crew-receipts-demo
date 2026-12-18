const pad = (n: number) => String(n).padStart(2, '0');

export function fmtDateInput(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${pad(d.getMonth() + 1)}/${pad(d.getDate())}/${d.getFullYear()}`;
}

export function fmtTimeInput(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const h = d.getHours();
  return `${h % 12 || 12}:${pad(d.getMinutes())} ${h < 12 ? 'AM' : 'PM'}`;
}

/** Parses "MM/DD/YYYY" (or M/D/YY) + optional "h:mm AM" into an ISO string in the phone's timezone. */
export function parseDateTime(dateStr: string, timeStr: string): string | null {
  const m = /^\s*(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2}|\d{4})\s*$/.exec(dateStr);
  if (!m) return null;
  let year = Number(m[3]);
  if (year < 100) year += 2000;
  const month = Number(m[1]);
  const day = Number(m[2]);
  let hours = 12;
  let minutes = 0;
  const t = /^\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm|a|p)?\s*$/i.exec(timeStr);
  if (timeStr.trim() && t) {
    hours = Number(t[1]);
    minutes = t[2] ? Number(t[2]) : 0;
    const ap = t[3]?.toLowerCase();
    if (ap?.startsWith('p') && hours < 12) hours += 12;
    if (ap?.startsWith('a') && hours === 12) hours = 0;
  }
  if (month < 1 || month > 12 || day < 1 || day > 31 || hours > 23 || minutes > 59) return null;
  const d = new Date(year, month - 1, day, hours, minutes);
  if (d.getMonth() !== month - 1) return null; // e.g. 02/31
  return d.toISOString();
}

export function fmtDateTime(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });
}

export function fmtShortDate(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function numText(n: number | null, places?: number): string {
  if (n === null || n === undefined) return '';
  return places === undefined ? String(n) : n.toFixed(places);
}

export function parseNum(s: string): number | null {
  const cleaned = s.replace(/[^0-9.]/g, '');
  if (!cleaned || cleaned === '.') return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}
