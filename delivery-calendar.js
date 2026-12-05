import { esc, fecha } from './format.js';

const DAY_NAMES = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'];

function isBookableDate(date, dayName, availability, minDate) {
  if (date <= minDate || (dayName !== 'viernes' && dayName !== 'sabado') || !availability) return false;

  const slots = availability.disponibilidadPorDia && availability.disponibilidadPorDia[dayName];
  if (!Array.isArray(slots) || slots.length === 0) return false;

  const capacity = Number(availability.capacidadPorFecha);
  const reserved = Number((availability.cuposUsadosPorFecha || {})[date] || 0);
  const blocked = (availability.fechasBloqueadas || []).includes(date);
  return Number.isInteger(capacity) && capacity > 0 && reserved < capacity && !blocked;
}

export function renderDeliveryCalendar({ month, selectedDate, minDate, availability, availabilityError = '' }) {
  const [year, monthNumber] = month.split('-').map(Number);
  const firstWeekday = new Date(Date.UTC(year, monthNumber - 1, 1)).getUTCDay();
  const leadingCells = (firstWeekday + 6) % 7;
  const daysInMonth = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  const monthLabel = new Date(Date.UTC(year, monthNumber - 1, 15, 12))
    .toLocaleDateString('es-CO', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const cells = Array.from({ length: leadingCells }, () =>
    '<span class="delivery-calendar__empty" aria-hidden="true"></span>'
  );

  for (let day = 1; day <= daysInMonth; day += 1) {
    const date = `${year}-${String(monthNumber).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const dayName = DAY_NAMES[new Date(Date.UTC(year, monthNumber - 1, day)).getUTCDay()];
    const available = isBookableDate(date, dayName, availability, minDate);
    const selected = available && date === selectedDate;
    const reserved = Number((availability && availability.cuposUsadosPorFecha || {})[date] || 0);
    const capacity = Number(availability && availability.capacidadPorFecha || 0);
    const label = available
      ? `${fecha(date)}, disponible: ${capacity - reserved} cupos`
      : `${fecha(date)}, no disponible`;

    cells.push(`<button class="delivery-calendar__date ${available ? 'is-available' : 'is-unavailable'}${selected ? ' is-selected' : ''}" type="button" data-delivery-date="${date}" aria-label="${esc(label)}" aria-pressed="${selected}" ${available ? '' : 'disabled'}>${day}</button>`);
  }

  while (cells.length % 7 !== 0) {
    cells.push('<span class="delivery-calendar__empty" aria-hidden="true"></span>');
  }

  return `<section class="delivery-calendar" aria-labelledby="delivery-calendar-month">
    <header class="delivery-calendar__header">
      <button class="delivery-calendar__nav" type="button" data-delivery-calendar-prev aria-label="Mes anterior" ${month <= minDate.slice(0, 7) ? 'disabled' : ''}>‹</button>
      <h3 class="delivery-calendar__month" id="delivery-calendar-month" aria-live="polite">${esc(monthLabel)}</h3>
      <button class="delivery-calendar__nav" type="button" data-delivery-calendar-next aria-label="Mes siguiente">›</button>
    </header>
    <div class="delivery-calendar__grid" role="group" aria-label="Días de ${esc(monthLabel)}">
      ${['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'].map((weekday) =>
        `<span class="delivery-calendar__weekday" aria-hidden="true">${weekday}</span>`
      ).join('')}
      ${cells.join('')}
    </div>
    <div class="delivery-calendar__legend" aria-label="Leyenda">
      <span><i class="delivery-calendar__key delivery-calendar__key--available" aria-hidden="true"></i>Viernes y sábados disponibles</span>
      <span><i class="delivery-calendar__key delivery-calendar__key--unavailable" aria-hidden="true"></i>No disponible</span>
    </div>
    ${availabilityError
      ? `<p class="delivery-calendar__error" role="alert">${esc(availabilityError)}</p>`
      : '<p class="delivery-calendar__hint">Elige una fecha futura en viernes o sábado. Cada fecha tiene hasta cinco cupos.</p>'}
  </section>`;
}
