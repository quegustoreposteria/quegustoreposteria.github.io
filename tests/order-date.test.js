import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const timeZone = 'America/Bogota';
const weekdayNumbers = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 };

function dateParts(date) {
  return Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    weekday: 'short'
  }).formatToParts(date).map(({ type, value }) => [type, value]));
}

function nextDateForWeekday(targetWeekday) {
  const todayParts = dateParts(new Date());
  const start = Date.UTC(Number(todayParts.year), Number(todayParts.month) - 1, Number(todayParts.day));
  for (let offset = 0; offset < 14; offset += 1) {
    const date = new Date(start + offset * 86400000);
    if (date.getUTCDay() === targetWeekday) return date.toISOString().slice(0, 10);
  }
  throw new Error('No se encontró una fecha de prueba.');
}

test('order service accepts only configured dates and slots', () => {
  const service = vm.createContext({
    APP_CONFIG: { timeZone },
    Utilities: {
      formatDate(date, zone, pattern) {
        const parts = dateParts(date);
        if (pattern === 'u') return String(weekdayNumbers[parts.weekday]);
        return `${parts.year}-${parts.month}-${parts.day}`;
      }
    },
    AvailabilityService_validate_(fechaEntrega, franja) {
      const slots = {
        viernes: [
          { franja: 'Mañana', horaInicio: '09:00', horaFin: '12:00' },
          { franja: 'Tarde', horaInicio: '14:00', horaFin: '17:00' }
        ],
        sabado: [
          { franja: 'Mañana', horaInicio: '09:00', horaFin: '12:00' },
          { franja: 'Tarde', horaInicio: '14:00', horaFin: '17:00' }
        ]
      };
      const weekday = new Date(fechaEntrega + 'T12:00:00Z').getUTCDay();
      const dayNames = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'];
      const slot = (slots[dayNames[weekday]] || []).find((item) => item.franja === franja);
      if (!slot) throw new Error('La franja seleccionada ya no está disponible para esa fecha.');
      return slot;
    },
    CatalogRepository_findActiveByIds_: () => [
      { id: 'cookie-1', nombre: 'Cookie de prueba', precio: 12000 }
    ]
  });
  vm.runInContext(readFileSync(new URL('../OrderService.gs', import.meta.url), 'utf8'), service);

  const payloadFor = (fechaEntrega, franja = 'Mañana') => ({
    nombreCliente: 'Ana',
    whatsapp: '3001234567',
    fechaEntrega,
    franja,
    metodoEntrega: 'Recoger en Envigado',
    direccion: '',
    observaciones: '',
    carrito: [{ idProducto: 'cookie-1', cantidad: 1 }]
  });

  const friday = nextDateForWeekday(5);
  const saturday = nextDateForWeekday(6);
  const thursday = nextDateForWeekday(4);
  assert.equal(service.OrderService_prepare_(payloadFor(friday)).fechaEntrega, friday);
  assert.equal(service.OrderService_prepare_(payloadFor(saturday, 'Tarde')).fechaEntrega, saturday);
  assert.equal(service.OrderService_prepare_(payloadFor(friday, 'Tarde')).fechaEntrega, friday);
  assert.throws(
    () => service.OrderService_prepare_(payloadFor(thursday)),
    /ya no está disponible/
  );
});
