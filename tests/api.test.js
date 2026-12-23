import assert from 'node:assert/strict';
import test from 'node:test';
import { createApiClient } from '../src/services/api.js';

test('loads products from the published API response shape', async () => {
  const calls = [];
  const api = createApiClient({
    endpoint: 'https://example.test/exec',
    fetcher: async (...args) => {
      calls.push(args);
      return new Response(JSON.stringify({ ok: true, productos: [{ id: 'a' }] }), { status: 200 });
    }
  });

  assert.deepEqual(await api.getCatalog(), [{ id: 'a' }]);
  assert.equal(calls[0][0], 'https://example.test/exec');
  assert.equal(calls[0][1].method, 'GET');
});

test('sends an order as JSON and surfaces HTTP failures', async () => {
  let request;
  const api = createApiClient({
    endpoint: 'https://example.test/exec',
    fetcher: async (url, options) => {
      request = { url, options };
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    }
  });
  const payload = { accion: 'crearPedido', datos: { nombreCliente: 'Ana' } };

  assert.deepEqual(await api.createOrder(payload), { ok: true });
  assert.equal(request.options.headers['Content-Type'], 'text/plain;charset=utf-8');
  assert.deepEqual(JSON.parse(request.options.body), payload);

  const failingApi = createApiClient({
    fetcher: async () => new Response('', { status: 503 })
  });
  await assert.rejects(failingApi.getCatalog(), /Error HTTP 503/);
});

test('loads delivery availability and validates response shape', async () => {
  const calls = [];
  const sample = {
    ok: true,
    serverDate: '2026-12-09',
    dates: [{ date: '2026-12-18', status: 'available' }]
  };
  const api = createApiClient({
    endpoint: 'https://example.test/exec',
    fetcher: async (...args) => {
      calls.push(args);
      return new Response(JSON.stringify(sample), { status: 200 });
    }
  });

  assert.deepEqual(await api.getAvailability(), sample);
  assert.equal(calls[0][0], 'https://example.test/exec?accion=disponibilidad');
  assert.equal(calls[0][1].method, 'GET');

  const incompatibleApi = createApiClient({
    endpoint: 'https://example.test/exec',
    fetcher: async () => new Response(JSON.stringify([]), { status: 200 })
  });
  await assert.rejects(incompatibleApi.getAvailability(), /No pudimos consultar las fechas disponibles/);
});

test('loads bootstrap payload with availability and stays compatible with legacy catalog response', async () => {
  const fullPayload = {
    ok: true,
    productos: [{ id: 'a' }],
    disponibilidad: {
      ok: true,
      serverDate: '2026-12-22',
      dates: [{ date: '2026-12-25', status: 'available' }]
    }
  };
  const calls = [];
  const api = createApiClient({
    endpoint: 'https://example.test/exec',
    fetcher: async (...args) => {
      calls.push(args);
      return new Response(JSON.stringify(fullPayload), { status: 200 });
    }
  });

  const bootstrap = await api.getBootstrap();
  assert.equal(calls[0][0], 'https://example.test/exec?accion=bootstrap');
  assert.deepEqual(bootstrap.productos, [{ id: 'a' }]);
  assert.deepEqual(bootstrap.disponibilidad, fullPayload.disponibilidad);

  const legacyApi = createApiClient({
    endpoint: 'https://example.test/exec',
    fetcher: async () => new Response(JSON.stringify({ ok: true, productos: [{ id: 'legacy' }] }), { status: 200 })
  });
  assert.deepEqual(await legacyApi.getBootstrap(), {
    productos: [{ id: 'legacy' }],
    disponibilidad: null
  });
});
