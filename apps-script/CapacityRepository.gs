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

function CapacityRepository_countActiveOrdersByDate_(spreadsheet) {
  const sheet = spreadsheet.getSheetByName(APP_CONFIG.sheets.orders);
  if (!sheet) {
    throw new Error('No existe la hoja ' + APP_CONFIG.sheets.orders + '.');
  }

  const lastRow = sheet.getLastRow();
  const counts = {};
  if (lastRow < 2) return counts;

  const lastCol = Math.max(11, sheet.getLastColumn());
  const headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
  let dateCol = 5;
  let statusCol = 11;

  headers.forEach(function(header, index) {
    const label = String(header || '').trim();
    if (/fecha.*entrega/i.test(label)) dateCol = index + 1;
    if (/estado/i.test(label)) statusCol = index + 1;
  });

  const rows = sheet.getRange(2, 1, lastRow - 1, Math.max(dateCol, statusCol)).getValues();
  const canceled = String(APP_CONFIG.canceledStatus || 'cancelado').trim().toLowerCase();

  rows.forEach(function(row) {
    const dateStr = CapacityRepository_normalizeDateValue_(row[dateCol - 1]);
    if (!dateStr) return;
    const status = String(row[statusCol - 1] || '').trim().toLowerCase();
    if (status === canceled) return;
    counts[dateStr] = (counts[dateStr] || 0) + 1;
  });

  return counts;
}
