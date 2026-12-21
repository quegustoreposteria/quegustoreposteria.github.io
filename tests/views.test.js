import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizeAvailability } from '../src/utils/delivery-schedule.js';
import { checkoutView, catalogView, emptyCartView, notFoundView } from '../src/ui/views.js';

const product = {
  id: 'cookie-1',
  nombre: 'Cookie de prueba',
  categoria: 'Cookies',
  precio: 12000
};

test('checkout view renders custom calendar and baking slots with reserved and selectable quotas', () => {
  const availabilityData = normalizeAvailability({
    ok: true,
    serverDate: '2026-12-09',
    quota: 4,
    dates: [
      { date: '2026-12-11', status: 'closed', quota: 4, used: 0, available: 0 },
      { date: '2026-12-12', status: 'closed', quota: 4, used: 0, available: 0 },
      { date: '2026-12-18', status: 'available', quota: 4, used: 2, available: 2 },
      { date: '2026-12-19', status: 'full', quota: 4, used: 4, available: 0 }
    ]
  });

  const html = checkoutView({
    items: [{ product, quantity: 2 }],
    draft: {
      name: '',
      contact: '',
      delivery_date: '2026-12-18',
      baking_slot: '3',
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
  assert.match(html, /<input id="f-slot" name="baking_slot" type="hidden" value="3">/);
  assert.match(html, /data-cal-date="2026-12-18"[^>]*aria-pressed="true"/);
  assert.match(html, /data-cal-date="2026-12-19"[^>]*sin cupos disponibles" disabled/);
  assert.match(html, /data-cal-date="2026-12-17"[^>]*sin entregas" disabled/);
  assert.match(html, /Separa tu cupo de horneo/);
  assert.match(html, /2 de 4 cupos disponibles/);
  assert.match(html, /qg-slot--reserved" disabled[^>]*aria-label="Cupo 1, ya separado"/);
  assert.match(html, /qg-slot--reserved" disabled[^>]*aria-label="Cupo 2, ya separado"/);
  assert.match(html, /data-cal-slot="3"[^>]*aria-pressed="true"[\s\S]*?Cupo separado ✓/);
  assert.match(html, /data-cal-slot="4"[^>]*aria-pressed="false"[\s\S]*?Separar cupo/);
  assert.match(html, /@somosquegusto/);
  assert.match(html, /Cookie de prueba/);
});

test('catalog view renders responsive Christmas hero banner with mobile and desktop sources', () => {
  const html = catalogView({
    products: [product],
    filter: 'todo',
    cart: {},
    count: 0,
    total: 0
  });

  assert.match(html, /class="qg-hero qg-hero--seasonal"/);
  assert.match(html, /<h1 id="catalog-title" class="qg-sr-only">Edición Navidad 2026: Navidad sin afán\./);
  assert.match(html, /<picture class="qg-hero__picture">/);
  assert.match(html, /<source media="\(max-width: 640px\)" srcset="\.\/assets\/images\/Banner-productos-navidad-movil\.webp"/);
  assert.match(html, /<img class="qg-hero__banner" src="\.\/assets\/images\/Banner-productos-navidad-web\.webp"/);
  assert.match(html, /id="discover-menu"[^>]*>Explorar el menú/);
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

test('not-found view renders animated artisan scene, offline copy and recovery actions', () => {
  const html = notFoundView(2);
  assert.match(html, /isotipo-artesano-transparente\.png/);
  assert.match(html, /qg-artisan-scene__img/);
  assert.match(html, /Error 404 · Fuera de línea/);
  assert.match(html, /Ahora mismo estamos fuera de línea/);
  assert.match(html, /más adelante estaremos de vuelta/i);
  assert.match(html, /href="#\/"[^>]*>Ir al inicio/);
  assert.match(html, /id="retry-404"[^>]*>Volver a intentar/);
  assert.match(html, /@somosquegusto/);
});
