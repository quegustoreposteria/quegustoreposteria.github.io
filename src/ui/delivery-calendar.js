import { esc, fecha } from '../utils/format.js';
import {
  buildBakingSlots,
  buildMonthGrid,
  compareMonths,
  formatDayAriaLabel,
  formatMonthTitle
} from '../utils/delivery-schedule.js';

const WEEKDAYS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const PREV_ICON = '<svg class="qg-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>';
const NEXT_ICON = '<svg class="qg-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';

function formatCapitalizedDate(dateStr) {
  const readable = fecha(dateStr);
  return readable ? readable.charAt(0).toUpperCase() + readable.slice(1) : '';
}

function renderSlotsSection({ data, selectedDate, selectedSlot }) {
  const hasAvailableDates = data.availableDates.length > 0;
  if (!hasAvailableDates) {
    return '<p class="qg-cal__empty-notice body-sm" role="status">Por ahora no tenemos fechas abiertas para nuevos pedidos. Escríbenos por WhatsApp o Instagram y te contamos cuando abramos nuevos cupos.</p>';
  }

  const selectedIsAvailable = selectedDate && data.statusByDate.get(selectedDate) === 'available';
  if (!selectedIsAvailable) {
    return '<p class="qg-slots__idle body-sm muted">Elige una fecha disponible arriba para ver y separar tu cupo de horneo.</p>';
  }

  const detail = data.detailsByDate?.get(selectedDate) || {
    date: selectedDate,
    status: 'available',
    quota: null,
    used: 0,
    available: null
  };
  const slots = buildBakingSlots(detail);
  const chosenSlot = slots.find((slot) => !slot.reserved && String(slot.index) === String(selectedSlot));
  const quotaBadge = detail.quota !== null && detail.available !== null
    ? `<span class="qg-slots__meta caption">${detail.available} de ${detail.quota} ${detail.available === 1 ? 'cupo disponible' : 'cupos disponibles'}</span>`
    : '';

  const slotButtons = slots.map((slot) => {
    if (slot.reserved) {
      return `<button type="button" class="qg-slot qg-slot--reserved" disabled aria-label="${esc(slot.label)}, ya separado">
        <span class="qg-slot__name body-strong">${esc(slot.label)}</span>
        <span class="qg-slot__cta caption">Cupo separado</span>
      </button>`;
    }
    const isChosen = Boolean(chosenSlot && chosenSlot.index === slot.index);
    return `<button type="button" class="qg-slot qg-slot--available${isChosen ? ' is-selected' : ''}" data-cal-slot="${slot.index}" aria-pressed="${isChosen ? 'true' : 'false'}" aria-label="${esc(slot.label)}, ${isChosen ? 'separado para tu pedido' : 'disponible, separar cupo'}">
      <span class="qg-slot__name body-strong">${esc(slot.label)}</span>
      <span class="qg-slot__cta caption">${isChosen ? 'Cupo separado ✓' : 'Separar cupo'}</span>
    </button>`;
  }).join('');

  const slotStatus = chosenSlot
    ? `<p class="qg-cal__selected body-sm" role="status">Separaste el <strong>${esc(chosenSlot.label)}</strong> para el <strong>${esc(fecha(selectedDate))}</strong>. Completa tus datos y envía tu solicitud para confirmarlo.</p>`
    : '<p class="qg-slots__hint body-sm muted">Elige un cupo disponible para apartarlo en tu solicitud.</p>';

  return `<section class="qg-slots" aria-labelledby="slots-title">
      <div class="qg-slots__head">
        <div>
          <h3 class="qg-slots__title heading-sm" id="slots-title">Separa tu cupo de horneo</h3>
          <p class="qg-slots__date body-sm">${esc(formatCapitalizedDate(selectedDate))}</p>
        </div>
        ${quotaBadge}
      </div>
      <div class="qg-slots__grid" role="group" aria-label="Cupos de horneo">
        ${slotButtons}
      </div>
      ${slotStatus}
    </section>`;
}

export function deliveryCalendarView({
  availability = { status: 'loading' },
  selectedDate = '',
  selectedSlot = '',
  viewMonth = null
} = {}) {
  const hiddenInputs = `<input id="f-date" name="delivery_date" type="hidden" value="${esc(selectedDate)}">
    <input id="f-slot" name="baking_slot" type="hidden" value="${esc(selectedSlot)}">`;
  const hint = '<p class="qg-field__hint body-sm" id="date-hint">Entregamos los viernes y sábados. Los pedidos de cada fin de semana cierran el miércoles a las 6:00 p. m.</p>';

  if (availability.status === 'loading' || availability.status === 'idle') {
    return `${hiddenInputs}${hint}
      <div class="qg-cal qg-cal--state" role="status" aria-live="polite">
        <p class="body-sm muted">Consultando fechas disponibles…</p>
      </div>`;
  }

  if (availability.status === 'error') {
    return `${hiddenInputs}${hint}
      <div class="qg-cal qg-cal--state qg-cal--error" role="alert">
        <p class="body-sm">${esc(availability.error || 'No pudimos consultar las fechas disponibles.')}</p>
        <button type="button" class="qg-btn qg-btn--secondary body-sm" data-cal-retry>Reintentar</button>
      </div>`;
  }

  const data = availability.data;
  const activeMonth = viewMonth || data.initialMonth;
  const prevDisabled = compareMonths(activeMonth, data.minMonth) <= 0;
  const nextDisabled = compareMonths(activeMonth, data.maxMonth) >= 0;
  const grid = buildMonthGrid(activeMonth.year, activeMonth.month);

  const weekdayHeaders = WEEKDAYS
    .map((label) => `<span class="qg-cal__weekday caption" aria-hidden="true">${label}</span>`)
    .join('');

  const dayCells = grid.map((cell) => {
    if (!cell.inMonth) {
      return '<span class="qg-cal__empty" aria-hidden="true"></span>';
    }
    const dayStatus = data.statusByDate.get(cell.iso) || 'unavailable';
    const isAvailable = dayStatus === 'available';
    const isSelected = isAvailable && selectedDate === cell.iso;
    const ariaLabel = formatDayAriaLabel(cell.iso, dayStatus, isSelected);
    const classes = ['qg-cal__day', `qg-cal__day--${dayStatus}`, isSelected ? 'is-selected' : '']
      .filter(Boolean)
      .join(' ');

    return `<button type="button" class="${classes}" data-cal-date="${cell.iso}" aria-label="${esc(ariaLabel)}"${isAvailable ? ` aria-pressed="${isSelected ? 'true' : 'false'}"` : ' disabled'}>${cell.day}</button>`;
  }).join('');

  return `${hiddenInputs}${hint}
    <div class="qg-cal" role="group" aria-labelledby="date-label" aria-describedby="date-hint date-error">
      <div class="qg-cal__head">
        <button type="button" class="qg-cal__nav" data-cal-nav="prev" aria-label="Mes anterior"${prevDisabled ? ' disabled' : ''}>${PREV_ICON}</button>
        <span class="qg-cal__title heading-sm" aria-live="polite">${esc(formatMonthTitle(activeMonth))}</span>
        <button type="button" class="qg-cal__nav" data-cal-nav="next" aria-label="Mes siguiente"${nextDisabled ? ' disabled' : ''}>${NEXT_ICON}</button>
      </div>
      <div class="qg-cal__weekdays">${weekdayHeaders}</div>
      <div class="qg-cal__grid">${dayCells}</div>
      <div class="qg-cal__legend caption" aria-hidden="true">
        <span><i class="qg-cal__dot qg-cal__dot--available"></i>Disponible</span>
        <span><i class="qg-cal__dot qg-cal__dot--selected"></i>Seleccionada</span>
        <span><i class="qg-cal__dot qg-cal__dot--full"></i>Sin cupos</span>
      </div>
    </div>
    ${renderSlotsSection({ data, selectedDate, selectedSlot })}`;
}
