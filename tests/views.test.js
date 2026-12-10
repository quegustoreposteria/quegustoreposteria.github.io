import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizeAvailability } from '../src/utils/delivery-schedule.js';
import { checkoutView, catalogView, emptyCartView } from '../src/ui/views.js';

const product = {
  id: 'cookie-1',
  nombre: 'Cookie de prueba',
  categoria: 'Cookies',
  precio: 12000
};

test('checkout view renders custom calendar with available, full and disabled weekdays without quota numbers', () => {
  const availabilityData = normalizeAvailability({
    ok: true,
    serverDate: '2026-12-09',
    dates: [
      { date: '2026-12-11', status: 'closed' },
      { date: '2026-12-12', status: 'closed' },
      { date: '2026-12-18', status: 'available' },
      { date: '2026-12-19', status: 'full' }
    ]
  });

  const html = checkoutView({
    items: [{ product, quantity: 2 }],
    draft: {
      name: '',
      contact: '',
      delivery_date: '2026-12-18',
      franja: 'Mañana',
      metodoEntrega: 'Domicilio',
      direccion: '',
      notes: '',
      minDate: '2026-12-09'
    },
    count: 2,
    total: 24000,
    availability: { status: 'ready', data: availabilityData, error: '' },
    viewMonth: { year: 2026, month: 12 }
  });

  assert.match(html, /<input id="f-date" name="delivery_date" type="hidden" value="2026-12-18">/);
  assert.match(html, /data-cal-date="2026-12-18"[^>]*aria-pressed="true"/);
  assert.match(html, /data-cal-date="2026-12-19"[^>]*sin cupos disponibles" disabled/);
  assert.match(html, /data-cal-date="2026-12-17"[^>]*sin entregas" disabled/);
  assert.doesNotMatch(html, /\b\d+\s+cupos?\b/i);
  assert.match(html, /@somosquegusto/);
  assert.match(html, /Cookie de prueba/);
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
