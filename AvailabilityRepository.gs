function AvailabilityRepository_read_() {
  return {
    weeklyRows: APP_CONFIG.delivery && APP_CONFIG.delivery.disponibilidadSemanal
      ? APP_CONFIG.delivery.disponibilidadSemanal
      : null,
    blockedRows: APP_CONFIG.delivery && APP_CONFIG.delivery.fechasBloqueadas
      ? APP_CONFIG.delivery.fechasBloqueadas
      : null,
    capacityPerDate: APP_CONFIG.delivery ? APP_CONFIG.delivery.cuposPorFecha : null
  };
}

function AvailabilityRepository_countReservations_() {
  const spreadsheet = SpreadsheetApp.openById(APP_CONFIG.spreadsheetId);
  const sheet = spreadsheet.getSheetByName(APP_CONFIG.sheets.orders);
  if (!sheet) throw new Error('No existe la hoja Pedidos.');

  const lastRow = Math.max(sheet.getLastRow(), 2);
  const rows = sheet.getRange(2, 5, lastRow - 1, 5).getValues();
  const reservations = {};

  rows.forEach(function(row) {
    const dateValue = row[0];
    let date = '';
    if (dateValue instanceof Date) {
      date = Utilities.formatDate(dateValue, APP_CONFIG.timeZone, 'yyyy-MM-dd');
    } else {
      date = String(dateValue || '').trim();
      const blockedMatch = /^([0-9]{2})\/([0-9]{2})\/([0-9]{4})$/.exec(date);
      if (blockedMatch) {
        date = `${blockedMatch[3]}-${blockedMatch[2]}-${blockedMatch[1]}`;
      }
    }
    const status = String(row[4] || '').trim().toLowerCase();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return;
    if (['cancelado', 'cancelada', 'anulado', 'anulada', 'rechazado', 'rechazada', 'canceled', 'cancelled'].indexOf(status) !== -1) return;
    reservations[date] = (reservations[date] || 0) + 1;
  });

  return reservations;
}
