import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildBakingSlots,
  buildMonthGrid,
  computeDeliveryWindow,
  isCutoffPassed,
  isDeliveryWeekday,
  normalizeAvailability
} from '../src/utils/delivery-schedule.js';

test('allows only Fridays and Saturdays as delivery weekdays', () => {
  assert.equal(isDeliveryWeekday('2026-12-06'), false); // Sunday
  assert.equal(isDeliveryWeekday('2026-12-07'), false); // Monday
  assert.equal(isDeliveryWeekday('2026-12-08'), false); // Tuesday
  assert.equal(isDeliveryWeekday('2026-12-09'), false); // Wednesday
  assert.equal(isDeliveryWeekday('2026-12-10'), false); // Thursday
  assert.equal(isDeliveryWeekday('2026-12-11'), true);  // Friday
  assert.equal(isDeliveryWeekday('2026-12-12'), true);  // Saturday
});

test('closes current week Friday and Saturday at Wednesday 18:00 America/Bogota', () => {
  const beforeCutoff = '2026-12-09T17:59:59-05:00';
  const atCutoff = '2026-12-09T18:00:00-05:00';

  assert.equal(isCutoffPassed('2026-12-11', beforeCutoff), false);
  assert.equal(isCutoffPassed('2026-12-12', beforeCutoff), false);

  assert.equal(isCutoffPassed('2026-12-11', atCutoff), true);
  assert.equal(isCutoffPassed('2026-12-12', atCutoff), true);
  assert.equal(isCutoffPassed('2026-12-18', atCutoff), false);
  assert.equal(isCutoffPassed('2026-12-19', atCutoff), false);
});

test('computes rolling window across cutoff, weekend, year change and future weeks', () => {
  const defaultWindow = computeDeliveryWindow('2026-12-09T18:00:00-05:00');
  assert.equal(defaultWindow.serverDate, '2026-12-09');
  assert.deepEqual(defaultWindow.closedDates, ['2026-12-11', '2026-12-12']);
  assert.equal(defaultWindow.openDates.length, 24);
  assert.equal(defaultWindow.openDates[0], '2026-12-18');
  assert.equal(defaultWindow.openDates[1], '2026-12-19');
  assert.equal(defaultWindow.openDates[22], '2027-03-05');
  assert.equal(defaultWindow.openDates[23], '2027-03-06');
  assert.ok(defaultWindow.openDates.every((dateStr) => isDeliveryWeekday(dateStr)));

  assert.deepEqual(
    computeDeliveryWindow('2026-12-09T17:59:59-05:00', { horizonWeeks: 1 }),
    {
      serverDate: '2026-12-09',
      closedDates: [],
      openDates: ['2026-12-11', '2026-12-12']
    }
  );

  assert.deepEqual(
    computeDeliveryWindow('2026-12-09T18:00:00-05:00', { horizonWeeks: 1 }),
    {
      serverDate: '2026-12-09',
      closedDates: ['2026-12-11', '2026-12-12'],
      openDates: ['2026-12-18', '2026-12-19']
    }
  );

  assert.deepEqual(
    computeDeliveryWindow('2026-12-11T10:00:00-05:00', { horizonWeeks: 1 }),
    {
      serverDate: '2026-12-11',
      closedDates: ['2026-12-11', '2026-12-12'],
      openDates: ['2026-12-18', '2026-12-19']
    }
  );

  assert.deepEqual(
    computeDeliveryWindow('2026-12-12T10:00:00-05:00', { horizonWeeks: 1 }),
    {
      serverDate: '2026-12-12',
      closedDates: ['2026-12-12'],
      openDates: ['2026-12-18', '2026-12-19']
    }
  );

  assert.deepEqual(
    computeDeliveryWindow('2026-12-13T10:00:00-05:00', { horizonWeeks: 1 }),
    {
      serverDate: '2026-12-13',
      closedDates: [],
      openDates: ['2026-12-18', '2026-12-19']
    }
  );

  assert.deepEqual(
    computeDeliveryWindow('2026-12-30T19:00:00-05:00', { horizonWeeks: 1 }),
    {
      serverDate: '2026-12-30',
      closedDates: ['2027-01-01', '2027-01-02'],
      openDates: ['2027-01-08', '2027-01-09']
    }
  );
});

test('normalizes availability payload with quota details and builds baking slots', () => {
  const normalized = normalizeAvailability({
    ok: true,
    serverDate: '2026-12-30',
    quota: 4,
    dates: [
      { date: '2027-01-01', status: 'closed', quota: 4, used: 0, available: 0 },
      { date: '2027-01-02', status: 'full', quota: 4, used: 4, available: 0 },
      { date: '2027-01-08', status: 'available', quota: 4, used: 2, available: 2 }
    ]
  });

  assert.deepEqual(normalized.availableDates, ['2027-01-08']);
  assert.deepEqual(normalized.minMonth, { year: 2026, month: 12 });
  assert.deepEqual(normalized.maxMonth, { year: 2027, month: 1 });
  assert.deepEqual(normalized.initialMonth, { year: 2027, month: 1 });
  assert.equal(normalized.defaultQuota, 4);
  assert.equal(normalized.statusByDate.get('2027-01-02'), 'full');
  assert.deepEqual(normalized.detailsByDate.get('2027-01-08'), {
    date: '2027-01-08',
    status: 'available',
    quota: 4,
    used: 2,
    available: 2
  });

  const slots = buildBakingSlots(normalized.detailsByDate.get('2027-01-08'));
  assert.equal(slots.length, 4);
  assert.deepEqual(slots.map((slot) => slot.reserved), [true, true, false, false]);
  assert.deepEqual(slots.map((slot) => slot.label), ['Cupo 1', 'Cupo 2', 'Cupo 3', 'Cupo 4']);

  assert.deepEqual(buildBakingSlots(normalized.detailsByDate.get('2027-01-02')), []);
  assert.deepEqual(
    buildBakingSlots({ date: '2027-01-09', status: 'available', quota: null, used: 0, available: null }),
    [{ index: 1, label: 'Cupo disponible', reserved: false }]
  );
});

test('builds Monday-first calendar grid with full 7-day rows', () => {
  const grid = buildMonthGrid(2026, 12);
  assert.equal(grid.length % 7, 0);
  // 2026-12-01 is Tuesday -> index 0 (Monday) is empty, index 1 is day 1
  assert.equal(grid[0].inMonth, false);
  assert.equal(grid[1].inMonth, true);
  assert.equal(grid[1].iso, '2026-12-01');
  const monthDays = grid.filter((cell) => cell.inMonth);
  assert.equal(monthDays.length, 31);
  assert.equal(monthDays[30].iso, '2026-12-31');
});
