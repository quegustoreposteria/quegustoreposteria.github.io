const APP_CONFIG = Object.freeze({
  webAppUrl: 'https://script.google.com/macros/s/AKfycby1v6jVj1CvDaRhcXaaD-qNFFEHAC0UWxID3WhIyFxZldNiEPYzP7_PoUXau1Io14AV/exec',
  spreadsheetId: '1zIA3HL0adg9bP6oHXWuY7K7Kz38eEIsqEdOI_Igkblk',
  adminEmail: 'quegustoreposteria@gmail.com',
  timeZone: 'America/Bogota',
  catalogCacheSeconds: 120,
  availabilityCacheSeconds: 30,
  defaultDailyQuota: 4,
  bookingHorizonWeeks: 12,
  cutoffDayOfWeek: 3,
  cutoffHour: 18,
  allowedDeliveryDays: Object.freeze([5, 6]),
  canceledStatus: 'cancelado',
  sheets: Object.freeze({
    products: 'Productos',
    orders: 'Pedidos',
    orderDetails: 'Detalle_Pedidos',
    capacity: 'Capacidad_Logística'
  })
});
