export const API_URL = 'https://script.google.com/macros/s/AKfycby1v6jVj1CvDaRhcXaaD-qNFFEHAC0UWxID3WhIyFxZldNiEPYzP7_PoUXau1Io14AV/exec';

export function createApiClient({
  endpoint = API_URL,
  fetcher = (...args) => globalThis.fetch(...args)
} = {}) {
  async function request(url, options) {
    const response = await fetcher(url, options);
    if (!response.ok) throw new Error(`Error HTTP ${response.status}`);
    return response.json();
  }

  async function getCatalog() {
    const data = await request(`${endpoint}?accion=catalogo`, {
      method: 'GET',
      credentials: 'omit',
      redirect: 'follow'
    });
    if (Array.isArray(data)) return data;
    if (data && data.ok && Array.isArray(data.productos)) return data.productos;
    throw new Error(data && data.error ? data.error : 'El catálogo no tiene un formato válido.');
  }

  async function getDeliveryAvailability() {
    const data = await request(`${endpoint}?accion=disponibilidad`, {
      method: 'GET',
      credentials: 'omit',
      redirect: 'follow'
    });
    if (data && data.ok === false) {
      throw new Error(data.error || 'No pudimos consultar la disponibilidad en este momento.');
    }
    if (data && data.zonaHoraria && data.disponibilidadPorDia && Array.isArray(data.fechasBloqueadas)) {
      if (!Number.isInteger(Number(data.capacidadPorFecha)) ||
          Number(data.capacidadPorFecha) < 1 ||
          !data.cuposUsadosPorFecha ||
          typeof data.cuposUsadosPorFecha !== 'object') {
        throw new Error('La disponibilidad de entregas recibida está incompleta. Implementa la versión actual de Apps Script.');
      }
      return data;
    }
    if (data && data.ok && Array.isArray(data.productos)) {
      throw new Error('La Web App publicada no tiene activa la disponibilidad de entregas. Implementa la versión actual de Apps Script.');
    }
    throw new Error('No pudimos consultar la disponibilidad en este momento.');
  }

  async function createOrder(payload) {
    return request(endpoint, {
      method: 'POST',
      credentials: 'omit',
      redirect: 'follow',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload)
    });
  }

  return { getCatalog, getDeliveryAvailability, createOrder };
}
