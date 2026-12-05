function AvailabilityService_normalizeDay_(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function AvailabilityService_parseIsoDate_(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ''))) return null;
  const parts = String(value).split('-').map(Number);
  const date = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  if (date.getUTCFullYear() !== parts[0] ||
      date.getUTCMonth() !== parts[1] - 1 ||
      date.getUTCDate() !== parts[2]) return null;
  return value;
}

function AvailabilityService_parseBlockedDate_(value) {
  const text = String(value || '').trim();
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text);
  if (!match) return null;
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function AvailabilityService_parseTime_(value) {
  const text = String(value || '').trim();
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(text)) return null;
  return text;
}

function AvailabilityService_getAvailability_() {
  try {
    const source = AvailabilityRepository_read_();
    const slotsByDay = {};
    const seenSlots = {};

    if (!Array.isArray(source.weeklyRows) || !Array.isArray(source.blockedRows)) {
      throw new Error('Falta la configuración de disponibilidad.');
    }

    for (let index = 0; index < source.weeklyRows.length; index += 1) {
      const row = source.weeklyRows[index];
      if (!row || typeof row !== 'object') {
        throw new Error(`La entrada ${index + 1} de disponibilidad semanal tiene valores inválidos.`);
      }
      const day = AvailabilityService_normalizeDay_(row.dia);
      const slotName = String(row.franja || '').trim();
      const start = AvailabilityService_parseTime_(row.horaInicio);
      const end = AvailabilityService_parseTime_(row.horaFin);
      const active = row.activa === true;

      if (!['lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado', 'domingo'].includes(day) ||
          !['Mañana', 'Tarde'].includes(slotName) ||
          !start || !end ||
          start >= end ||
          typeof row.activa !== 'boolean') {
        throw new Error(`La entrada ${index + 1} de disponibilidad semanal tiene valores inválidos.`);
      }

      const key = day + '|' + slotName;
      if (seenSlots[key]) {
        throw new Error(`La combinación ${row.dia} / ${slotName} aparece duplicada.`);
      }
      seenSlots[key] = true;

      if (active) {
        if (!slotsByDay[day]) slotsByDay[day] = [];
        slotsByDay[day].push({
          franja: slotName,
          horaInicio: start,
          horaFin: end
        });
      }
    }

    const blocked = [];
    const seenBlocked = {};
    for (let index = 0; index < source.blockedRows.length; index += 1) {
      const dateText = String(source.blockedRows[index] || '').trim();
      const iso = AvailabilityService_parseIsoDate_(dateText);
      if (!iso) throw new Error(`La fecha bloqueada ${dateText} no tiene el formato YYYY-MM-DD.`);
      if (seenBlocked[iso]) {
        throw new Error(`La fecha bloqueada ${dateText} aparece duplicada.`);
      }
      seenBlocked[iso] = true;
      blocked.push(iso);
    }

    Object.keys(slotsByDay).forEach(function(day) {
      slotsByDay[day].sort(function(a, b) {
        return a.horaInicio.localeCompare(b.horaInicio);
      });
    });

    const capacityPerDate = Number(source.capacityPerDate);
    if (!Number.isInteger(capacityPerDate) || capacityPerDate < 1) {
      throw new Error('La cantidad de cupos por fecha debe ser un entero mayor a cero.');
    }

    return {
      zonaHoraria: APP_CONFIG.timeZone,
      disponibilidadPorDia: slotsByDay,
      fechasBloqueadas: blocked,
      capacidadPorFecha: capacityPerDate,
      cuposUsadosPorFecha: AvailabilityRepository_countReservations_()
    };
  } catch (error) {
    Logger.log('Error al leer la configuración de entregas: ' + error.toString());
    throw new Error('No pudimos consultar la disponibilidad en este momento.');
  }
}

function AvailabilityService_validate_(fechaEntrega, franja) {
  const iso = AvailabilityService_parseIsoDate_(fechaEntrega);
  if (!iso) throw new Error('Elige una fecha de entrega válida.');

  const today = Utilities.formatDate(new Date(), APP_CONFIG.timeZone, 'yyyy-MM-dd');
  if (iso <= today) throw new Error('La fecha de entrega debe ser posterior al día actual.');

  const availability = AvailabilityService_getAvailability_();
  if (availability.fechasBloqueadas.indexOf(iso) !== -1) {
    throw new Error('La fecha seleccionada está bloqueada. Elige otra fecha.');
  }

  const weekday = new Date(iso + 'T12:00:00Z').getUTCDay();
  const dayNames = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'];
  const day = dayNames[weekday];
  const slots = availability.disponibilidadPorDia[day] || [];
  const slot = slots.find(function(item) { return item.franja === franja; });
  if (!slot) {
    throw new Error('La franja seleccionada ya no está disponible para esa fecha.');
  }

  const capacity = availability.capacidadPorFecha;
  const reservations = AvailabilityRepository_countReservations_();
  if ((reservations[iso] || 0) >= capacity) {
    throw new Error(`Esta fecha ya alcanzó los ${capacity} cupos disponibles. Elige otra fecha.`);
  }
  return slot;
}
