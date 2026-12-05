import assert from 'node:assert/strict';
import test from 'node:test';
import { checkoutView, catalogView, emptyCartView } from '../views.js';

const product = {
  id: 'cookie-1',
  nombre: 'Cookie de prueba',
  categoria: 'Cookies',
  precio: 12000
};

test('checkout calendar uses configured weekly availability and blocked dates', () => {
  const html = checkoutView({
    items: [{ product, quantity: 2 }],
    draft: {
      name: '',
      contact: '',
      delivery_date: '',
      franja: 'Mañana',
      metodoEntrega: 'Domicilio',
      direccion: '',
      notes: '',
      minDate: '2026-03-15'
    },
    availability: {
      zonaHoraria: 'America/Bogota',
      disponibilidadPorDia: {
        viernes: [
          { franja: 'Mañana', horaInicio: '09:00', horaFin: '12:00' },
          { franja: 'Tarde', horaInicio: '14:00', horaFin: '17:00' }
        ],
        sabado: [
          { franja: 'Mañana', horaInicio: '09:00', horaFin: '12:00' },
          { franja: 'Tarde', horaInicio: '14:00', horaFin: '17:00' }
        ]
      },
      fechasBloqueadas: ['2026-03-18'],
      capacidadPorFecha: 5,
      cuposUsadosPorFecha: { '2026-03-20': 5, '2026-03-27': 1 }
    },
    calendarMonth: '2026-03',
    count: 2,
    total: 24000
  });

  const calendarDay = (date) => html.match(new RegExp(`<button[^>]*data-delivery-date="${date}"[^>]*>`))?.[0] || '';
  assert.match(html, /class="delivery-calendar"/);
  assert.match(html, /Selecciona la fecha/);
  assert.match(html, /<details class="qg-date-accordion" id="date-accordion"\s*>/);
  assert.match(calendarDay('2026-03-18'), /disabled/);
  assert.match(calendarDay('2026-03-18'), /is-unavailable/);
  assert.match(calendarDay('2026-03-20'), /disabled/);
  assert.match(calendarDay('2026-03-20'), /is-unavailable/);
  assert.doesNotMatch(calendarDay('2026-03-27'), /disabled/);
  assert.doesNotMatch(calendarDay('2026-03-21'), /disabled/);
  assert.match(calendarDay('2026-03-21'), /is-available/);
  assert.match(calendarDay('2026-03-19'), /disabled/);
  assert.match(calendarDay('2026-03-17'), /disabled/);
  assert.match(html, /Elige una fecha futura en viernes o sábado/);
  assert.match(html, /@somosquegusto/);
  assert.match(html, /Cookie de prueba/);
});

test('date accordion can open and displays the selected date when closed', () => {
  const props = {
    items: [{ product, quantity: 1 }],
    draft: {
      name: '',
      contact: '',
      delivery_date: '2026-03-18',
      franja: 'Mañana',
      metodoEntrega: 'Domicilio',
      direccion: '',
      notes: '',
      minDate: '2026-03-15'
    },
    calendarMonth: '2026-03',
    count: 1,
    total: 12000
  };
  const closed = checkoutView(props);
  const open = checkoutView({ ...props, calendarExpanded: true });

  assert.match(closed, /Fecha seleccionada: miércoles, 18 de marzo/);
  assert.match(open, /<details class="qg-date-accordion" id="date-accordion" open>/);
});

test('calendar shows why dates are unavailable when the availability API fails', () => {
  const html = checkoutView({
    items: [{ product, quantity: 1 }],
    draft: {
      name: '',
      contact: '',
      delivery_date: '',
      franja: '',
      metodoEntrega: 'Domicilio',
      direccion: '',
      notes: '',
      minDate: '2026-03-15'
    },
    availability: null,
    availabilityError: 'La Web App publicada no tiene activa la disponibilidad de entregas. Implementa la versión actual de Apps Script.',
    calendarMonth: '2026-03',
    count: 1,
    total: 12000
  });

  const friday = html.match(/<button[^>]*data-delivery-date="2026-03-20"[^>]*>/)?.[0] || '';
  const saturday = html.match(/<button[^>]*data-delivery-date="2026-03-21"[^>]*>/)?.[0] || '';
  assert.match(friday, /disabled/);
  assert.match(saturday, /disabled/);
  assert.match(html, /role="alert">La Web App publicada no tiene activa la disponibilidad/);
});

test('catalog view filters products while preserving cart summary', () => {
  const html = catalogView({
    products: [product, { ...product, id: 'roll-1', nombre: 'Rollo de canela', categoria: 'Rollos' }],
    filter: 'Cookies',
    cart: { 'cookie-1': 1 },
    count: 1,
    total: 12000
  });

  assert.match(html, /Cookie de prueba/);
  assert.doesNotMatch(html, /Rollo de canela/);
  assert.match(html, /Ver mi pedido · 1 · \$12\.000/);
});

test('empty-cart view includes the shared footer', () => {
  assert.match(emptyCartView(), /@somosquegusto/);
});
