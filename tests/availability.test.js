import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

test('availability service reads Friday and Saturday morning and afternoon with five cups', () => {
  const delivery = {
    disponibilidadSemanal: [
      { dia: 'viernes', franja: 'Mañana', horaInicio: '09:00', horaFin: '12:00', activa: true },
      { dia: 'viernes', franja: 'Tarde', horaInicio: '14:00', horaFin: '17:00', activa: true },
      { dia: 'sabado', franja: 'Mañana', horaInicio: '09:00', horaFin: '12:00', activa: true },
      { dia: 'sabado', franja: 'Tarde', horaInicio: '14:00', horaFin: '17:00', activa: true }
    ],
    fechasBloqueadas: [],
    cuposPorFecha: 5
  };
  const service = vm.createContext({
    APP_CONFIG: { timeZone: 'America/Bogota', delivery },
    AvailabilityRepository_read_: () => ({
      weeklyRows: delivery.disponibilidadSemanal,
      blockedRows: delivery.fechasBloqueadas,
      capacityPerDate: delivery.cuposPorFecha
    }),
    AvailabilityRepository_countReservations_: () => ({}),
    Logger: { log() {} }
  });
  vm.runInContext(readFileSync(new URL('../AvailabilityService.gs', import.meta.url), 'utf8'), service);

  const availability = service.AvailabilityService_getAvailability_();
  assert.equal(availability.capacidadPorFecha, 5);
  assert.equal(availability.disponibilidadPorDia.viernes.map((slot) => slot.franja).join(','), 'Mañana,Tarde');
  assert.equal(availability.disponibilidadPorDia.sabado.map((slot) => slot.franja).join(','), 'Mañana,Tarde');
});
