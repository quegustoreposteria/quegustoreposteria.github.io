import { hoy } from './format.js';

const DELIVERY_WEEKDAYS = new Set([5, 6]);
const VALID_STATUSES = new Set(['available', 'full', 'closed']);

export function parseIsoDate(dateStr) {
  const match = String(dateStr || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const utc = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
  if (
    utc.getUTCFullYear() !== year ||
    utc.getUTCMonth() + 1 !== month ||
    utc.getUTCDate() !== day
  ) {
    return null;
  }
  return utc;
}

export function formatIsoDate(utcDate) {
  const year = utcDate.getUTCFullYear();
  const month = String(utcDate.getUTCMonth() + 1).padStart(2, '0');
  const day = String(utcDate.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function addDays(dateStr, days) {
  const base = parseIsoDate(dateStr);
  if (!base) return '';
  base.setUTCDate(base.getUTCDate() + days);
  return formatIsoDate(base);
}

export function dayOfWeek(dateStr) {
  const date = parseIsoDate(dateStr);
  return date ? date.getUTCDay() : -1;
}

export function isDeliveryWeekday(dateStr) {
  return DELIVERY_WEEKDAYS.has(dayOfWeek(dateStr));
}

export function getCutoffDateTimeIso(dateStr, cutoffWeekday = 3, cutoffHour = 18) {
  const dow = dayOfWeek(dateStr);
  if (dow < 0) return '';
  const daysBack = (dow - cutoffWeekday + 7) % 7;
  const cutoffDateStr = addDays(dateStr, -daysBack);
  const hourStr = String(cutoffHour).padStart(2, '0');
  return `${cutoffDateStr}T${hourStr}:00:00-05:00`;
}

export function isCutoffPassed(dateStr, nowInput = new Date(), cutoffWeekday = 3, cutoffHour = 18) {
  const cutoffIso = getCutoffDateTimeIso(dateStr, cutoffWeekday, cutoffHour);
  if (!cutoffIso) return true;
  const nowMs = nowInput instanceof Date ? nowInput.getTime() : new Date(nowInput).getTime();
  return nowMs >= Date.parse(cutoffIso);
}

function bogotaIsoDate(nowDate) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Bogota',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(nowDate);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

export function computeDeliveryWindow(
  nowInput = new Date(),
  { horizonWeeks = 12, cutoffWeekday = 3, cutoffHour = 18 } = {}
) {
  const nowDate = nowInput instanceof Date ? nowInput : new Date(nowInput);
  const serverDate = bogotaIsoDate(nowDate);
  const dow = dayOfWeek(serverDate);
  const daysUntilFriday = (5 - dow + 7) % 7;
  let firstOpenFriday = addDays(serverDate, daysUntilFriday);

  while (isCutoffPassed(firstOpenFriday, nowDate, cutoffWeekday, cutoffHour)) {
    firstOpenFriday = addDays(firstOpenFriday, 7);
  }

  const closedDates = [];
  let cursor = serverDate;
  while (cursor < firstOpenFriday) {
    if (isDeliveryWeekday(cursor)) closedDates.push(cursor);
    cursor = addDays(cursor, 1);
  }

  const openDates = [];
  const weeks = Math.max(1, Number(horizonWeeks) || 1);
  for (let w = 0; w < weeks; w++) {
    const friday = addDays(firstOpenFriday, w * 7);
    const saturday = addDays(friday, 1);
    openDates.push(friday, saturday);
  }

  return { serverDate, closedDates, openDates };
}

function monthFromIso(dateStr) {
  const parsed = parseIsoDate(dateStr);
  if (!parsed) return null;
  return {
    year: parsed.getUTCFullYear(),
    month: parsed.getUTCMonth() + 1
  };
}

export function compareMonths(a, b) {
  if (a.year !== b.year) return a.year - b.year;
  return a.month - b.month;
}

export function shiftMonth({ year, month }, delta) {
  const shifted = new Date(Date.UTC(year, month - 1 + delta, 1, 12, 0, 0));
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1
  };
}

export function normalizeAvailability(payload) {
  const serverDate = parseIsoDate(payload?.serverDate) ? payload.serverDate : hoy();
  const statusByDate = new Map();
  const detailsByDate = new Map();
  const availableDates = [];
  const defaultQuota = Number.isInteger(payload?.quota) && payload.quota >= 0 ? payload.quota : null;
  const entries = Array.isArray(payload?.dates) ? payload.dates : [];

  entries.forEach((entry) => {
    if (!entry || !parseIsoDate(entry.date)) return;
    const status = VALID_STATUSES.has(entry.status) ? entry.status : 'closed';
    statusByDate.set(entry.date, status);

    const quota = Number.isInteger(entry.quota) && entry.quota >= 0 ? entry.quota : defaultQuota;
    if (quota !== null) {
      const used = Math.max(0, Number(entry.used) || 0);
      const available = Number.isInteger(entry.available)
        ? Math.max(0, entry.available)
        : Math.max(0, quota - used);
      detailsByDate.set(entry.date, {
        date: entry.date,
        status,
        quota,
        used,
        available
      });
    } else {
      detailsByDate.set(entry.date, {
        date: entry.date,
        status,
        quota: null,
        used: 0,
        available: null
      });
    }
  });

  const sortedDates = [...statusByDate.keys()].sort();
  sortedDates.forEach((dateStr) => {
    if (statusByDate.get(dateStr) === 'available') {
      availableDates.push(dateStr);
    }
  });

  const referenceDates = sortedDates.length ? [serverDate, ...sortedDates].sort() : [serverDate];
  const minMonth = monthFromIso(referenceDates[0]);
  const maxMonth = monthFromIso(referenceDates[referenceDates.length - 1]);
  const initialMonth = availableDates.length ? monthFromIso(availableDates[0]) : minMonth;

  return {
    serverDate,
    defaultQuota,
    statusByDate,
    detailsByDate,
    availableDates,
    minMonth,
    maxMonth,
    initialMonth
  };
}

export function buildBakingSlots(detail) {
  if (!detail || detail.status !== 'available') return [];
  if (detail.quota === null || detail.quota === undefined) {
    return [{ index: 1, label: 'Cupo disponible', reserved: false }];
  }
  const quota = Math.max(0, Number(detail.quota) || 0);
  if (quota === 0) return [];
  const available = Number.isInteger(detail.available)
    ? Math.min(quota, Math.max(0, detail.available))
    : Math.min(quota, Math.max(0, quota - (Number(detail.used) || 0)));
  const reservedCount = Math.min(quota, Math.max(0, quota - available));
  const slots = [];
  for (let i = 0; i < quota; i++) {
    slots.push({
      index: i + 1,
      label: `Cupo ${i + 1}`,
      reserved: i < reservedCount
    });
  }
  return slots;
}

export function buildMonthGrid(year, month) {
  const firstDay = new Date(Date.UTC(year, month - 1, 1, 12, 0, 0));
  const daysInMonth = new Date(Date.UTC(year, month, 0, 12, 0, 0)).getUTCDate();
  const leadingEmpty = (firstDay.getUTCDay() + 6) % 7;
  const cells = [];

  for (let i = 0; i < leadingEmpty; i++) {
    cells.push({ iso: '', day: null, inMonth: false });
  }
  for (let day = 1; day <= daysInMonth; day++) {
    const iso = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    cells.push({ iso, day, inMonth: true });
  }
  while (cells.length % 7 !== 0) {
    cells.push({ iso: '', day: null, inMonth: false });
  }

  return cells;
}

export function formatMonthTitle({ year, month }) {
  const date = new Date(Date.UTC(year, month - 1, 1, 12, 0, 0));
  const label = date.toLocaleDateString('es-CO', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC'
  });
  return label.charAt(0).toUpperCase() + label.slice(1);
}

export function formatDayAriaLabel(iso, status, isSelected = false) {
  const date = parseIsoDate(iso);
  if (!date) return '';
  const readable = date.toLocaleDateString('es-CO', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC'
  });
  const capitalized = readable.charAt(0).toUpperCase() + readable.slice(1);

  if (status === 'available') {
    return isSelected ? `${capitalized}, seleccionada` : `${capitalized}, disponible`;
  }
  if (status === 'full') return `${capitalized}, sin cupos disponibles`;
  if (status === 'closed') return `${capitalized}, cerrada`;
  return `${capitalized}, sin entregas`;
}
