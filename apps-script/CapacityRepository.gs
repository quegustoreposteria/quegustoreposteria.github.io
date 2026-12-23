function CapacityRepository_normalizeDateValue_(value) {
  if (value instanceof Date && !isNaN(value.getTime())) {
    return Utilities.formatDate(value, APP_CONFIG.timeZone, 'yyyy-MM-dd');
  }
  const text = String(value || '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return text;
  const isoMatch = text.match(/^(\d{4}-\d{2}-\d{2})T/);
  return isoMatch ? isoMatch[1] : '';
}

function CapacityRepository_getDailyQuota_(spreadsheet) {
  const sheet = spreadsheet.getSheetByName(APP_CONFIG.sheets.capacity);
  if (!sheet) {
    Logger.log('No existe la hoja ' + APP_CONFIG.sheets.capacity + '; usando cupo por defecto.');
    return APP_CONFIG.defaultDailyQuota;
  }

  const lastRow = sheet.getLastRow();
  if (lastRow < 1) {
    Logger.log('La hoja ' + APP_CONFIG.sheets.capacity + ' está vacía; usando cupo por defecto.');
    return APP_CONFIG.defaultDailyQuota;
  }

  const rows = sheet.getRange(1, 1, lastRow, 2).getValues();
  for (let i = 0; i < rows.length; i++) {
    const key = String(rows[i][0] || '').trim().toLowerCase();
    if (key === 'cupos_por_fecha') {
      const raw = rows[i][1];
      if (raw === '' || raw === null || raw === undefined) break;
      const parsed = Number(raw);
      if (Number.isInteger(parsed) && parsed >= 0) {
        return parsed;
      }
      Logger.log('Valor inválido para cupos_por_fecha: ' + raw + '; usando cupo por defecto.');
      return APP_CONFIG.defaultDailyQuota;
    }
  }

  Logger.log('No se encontró el parámetro cupos_por_fecha; usando cupo por defecto.');
  return APP_CONFIG.defaultDailyQuota;
}

function CapacityRepository_invalidateCache_() {
  const cache = CacheService.getScriptCache();
  cache.remove('availability-v1');
}

function CapacityRepository_getOrderColumnIndices_(sheet) {
  const cache = CacheService.getScriptCache();
  const cacheKey = 'pedidos-cols-v1';
  const cached = cache.get(cacheKey);
  if (cached) {
    try {
      const parsed = JSON.parse(cached);
      if (parsed && parsed.dateCol && parsed.statusCol) return parsed;
    } catch (e) {
      Logger.log('No se pudo leer caché de columnas de Pedidos: ' + e.toString());
    }
  }

  const lastCol = Math.max(11, sheet.getLastColumn());
  const headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
  let dateCol = 5;
  let statusCol = 11;

  headers.forEach(function(header, index) {
    const label = String(header || '').trim();
    if (/fecha.*entrega/i.test(label)) dateCol = index + 1;
    if (/estado/i.test(label)) statusCol = index + 1;
  });

  const cols = { dateCol: dateCol, statusCol: statusCol };
  cache.put(cacheKey, JSON.stringify(cols), 600);
  return cols;
}

function CapacityRepository_countActiveOrdersByDate_(spreadsheet) {
  const sheet = spreadsheet.getSheetByName(APP_CONFIG.sheets.orders);
  if (!sheet) {
    throw new Error('No existe la hoja ' + APP_CONFIG.sheets.orders + '.');
  }

  const lastRow = sheet.getLastRow();
  const counts = {};
  if (lastRow < 2) return counts;

  const cols = CapacityRepository_getOrderColumnIndices_(sheet);
  const numRows = lastRow - 1;
  const dateValues = sheet.getRange(2, cols.dateCol, numRows, 1).getValues();
  const statusValues = sheet.getRange(2, cols.statusCol, numRows, 1).getValues();
  const canceled = String(APP_CONFIG.canceledStatus || 'cancelado').trim().toLowerCase();

  for (let i = 0; i < numRows; i++) {
    const dateStr = CapacityRepository_normalizeDateValue_(dateValues[i][0]);
    if (!dateStr) continue;
    const status = String(statusValues[i][0] || '').trim().toLowerCase();
    if (status === canceled) continue;
    counts[dateStr] = (counts[dateStr] || 0) + 1;
  }

  return counts;
}
