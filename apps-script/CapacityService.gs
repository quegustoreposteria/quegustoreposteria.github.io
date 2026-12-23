function CapacityService_createError_(code, message) {
  const error = new Error(message);
  error.code = code;
  return error;
}

function CapacityService_parseIsoDate_(dateStr) {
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

function CapacityService_formatIsoDate_(utcDate) {
  const year = utcDate.getUTCFullYear();
  const month = ('0' + (utcDate.getUTCMonth() + 1)).slice(-2);
  const day = ('0' + utcDate.getUTCDate()).slice(-2);
  return year + '-' + month + '-' + day;
}

function CapacityService_addDays_(dateStr, days) {
  const base = CapacityService_parseIsoDate_(dateStr);
  if (!base) return '';
  base.setUTCDate(base.getUTCDate() + days);
  return CapacityService_formatIsoDate_(base);
}

function CapacityService_dayOfWeek_(dateStr) {
  const date = CapacityService_parseIsoDate_(dateStr);
  return date ? date.getUTCDay() : -1;
}

function CapacityService_isAllowedDay_(dateStr) {
  return APP_CONFIG.allowedDeliveryDays.includes(CapacityService_dayOfWeek_(dateStr));
}

function CapacityService_getCutoffMs_(dateStr) {
  const dow = CapacityService_dayOfWeek_(dateStr);
  const daysBack = (dow - APP_CONFIG.cutoffDayOfWeek + 7) % 7;
  const cutoffDateStr = CapacityService_addDays_(dateStr, -daysBack);
  const hourStr = ('0' + APP_CONFIG.cutoffHour).slice(-2);
  return new Date(cutoffDateStr + 'T' + hourStr + ':00:00-05:00').getTime();
}

function CapacityService_getWindow_(nowDate) {
  const now = nowDate instanceof Date ? nowDate : new Date();
  const nowMs = now.getTime();
  const serverDate = Utilities.formatDate(now, APP_CONFIG.timeZone, 'yyyy-MM-dd');

  const dow = CapacityService_dayOfWeek_(serverDate);
  const daysUntilFriday = (5 - dow + 7) % 7;
  let firstOpenFriday = CapacityService_addDays_(serverDate, daysUntilFriday);

  while (nowMs >= CapacityService_getCutoffMs_(firstOpenFriday)) {
    firstOpenFriday = CapacityService_addDays_(firstOpenFriday, 7);
  }

  const closedDates = [];
  let cursor = serverDate;
  while (cursor < firstOpenFriday) {
    if (CapacityService_isAllowedDay_(cursor)) {
      closedDates.push(cursor);
    }
    cursor = CapacityService_addDays_(cursor, 1);
  }

  const openDates = [];
  const weeks = Math.max(1, Number(APP_CONFIG.bookingHorizonWeeks) || 1);
  for (let w = 0; w < weeks; w++) {
    const friday = CapacityService_addDays_(firstOpenFriday, w * 7);
    const saturday = CapacityService_addDays_(friday, 1);
    openDates.push(friday, saturday);
  }

  return {
    serverDate: serverDate,
    nowMs: nowMs,
    closedDates: closedDates,
    openDates: openDates
  };
}

function CapacityService_invalidateCache_() {
  CapacityRepository_invalidateCache_();
}

function CapacityService_getAvailability_(nowDate, options) {
  const skipCache = Boolean(nowDate) || Boolean(options && options.skipCache);
  const cache = CacheService.getScriptCache();
  const cacheKey = 'availability-v1';

  if (!skipCache) {
    const cached = cache.get(cacheKey);
    if (cached) {
      try {
        return JSON.parse(cached);
      } catch (e) {
        Logger.log('No se pudo leer caché de disponibilidad: ' + e.toString());
      }
    }
  }

  const spreadsheet = SpreadsheetApp.openById(APP_CONFIG.spreadsheetId);
  const quota = CapacityRepository_getDailyQuota_(spreadsheet);
  const counts = CapacityRepository_countActiveOrdersByDate_(spreadsheet);
  const windowInfo = CapacityService_getWindow_(nowDate);

  const dates = [];
  windowInfo.closedDates.forEach(function(dateStr) {
    const used = counts[dateStr] || 0;
    dates.push({
      date: dateStr,
      status: 'closed',
      quota: quota,
      used: Math.min(quota, used),
      available: 0
    });
  });
  windowInfo.openDates.forEach(function(dateStr) {
    const used = counts[dateStr] || 0;
    const available = Math.max(0, quota - used);
    dates.push({
      date: dateStr,
      status: available > 0 ? 'available' : 'full',
      quota: quota,
      used: used,
      available: available
    });
  });

  const payload = {
    ok: true,
    timezone: APP_CONFIG.timeZone,
    serverDate: windowInfo.serverDate,
    horizonWeeks: APP_CONFIG.bookingHorizonWeeks,
    quota: quota,
    cutoff: {
      weekday: APP_CONFIG.cutoffDayOfWeek,
      hour: APP_CONFIG.cutoffHour
    },
    dates: dates
  };

  if (!skipCache) {
    const ttl = Number(APP_CONFIG.availabilityCacheSeconds) || 30;
    cache.put(cacheKey, JSON.stringify(payload), ttl);
  }

  return payload;
}

function CapacityService_validateRequestedDate_(dateStr, nowDate) {
  if (!CapacityService_parseIsoDate_(dateStr)) {
    throw CapacityService_createError_('DATE_INVALID', 'Elige una fecha de entrega válida.');
  }
  if (!CapacityService_isAllowedDay_(dateStr)) {
    throw CapacityService_createError_(
      'DATE_NOT_ALLOWED',
      'Solo hacemos entregas los viernes y sábados. Elige una de esas fechas.'
    );
  }

  const windowInfo = CapacityService_getWindow_(nowDate);
  if (windowInfo.closedDates.includes(dateStr) || windowInfo.nowMs >= CapacityService_getCutoffMs_(dateStr)) {
    throw CapacityService_createError_(
      'CUTOFF_PASSED',
      'El tiempo para pedir para esta fecha cerró el miércoles a las 6:00 p. m. Elige el próximo fin de semana.'
    );
  }
  if (!windowInfo.openDates.includes(dateStr)) {
    throw CapacityService_createError_(
      'DATE_OUT_OF_RANGE',
      'Esa fecha aún no está habilitada para pedidos.'
    );
  }
}

function CapacityService_assertSlotAvailable_(spreadsheet, dateStr, nowDate) {
  CapacityService_validateRequestedDate_(dateStr, nowDate);
  const quota = CapacityRepository_getDailyQuota_(spreadsheet);
  const counts = CapacityRepository_countActiveOrdersByDate_(spreadsheet);
  const used = counts[dateStr] || 0;
  if (used >= quota) {
    throw CapacityService_createError_(
      'DATE_FULL',
      'Esta fecha ya completó sus cupos. Elige otra fecha disponible en el calendario.'
    );
  }
}
