const APP_CONFIG = Object.freeze({
  webAppUrl: 'https://script.google.com/macros/s/AKfycby1v6jVj1CvDaRhcXaaD-qNFFEHAC0UWxID3WhIyFxZldNiEPYzP7_PoUXau1Io14AV/exec',
  spreadsheetId: '1zIA3HL0adg9bP6oHXWuY7K7Kz38eEIsqEdOI_Igkblk',
  adminEmail: 'quegustoreposteria@gmail.com',
  timeZone: 'America/Bogota',
  catalogCacheSeconds: 60,
  delivery: Object.freeze({
    disponibilidadSemanal: Object.freeze([
      Object.freeze({ dia: 'viernes', franja: 'Mañana', horaInicio: '09:00', horaFin: '12:00', activa: true }),
      Object.freeze({ dia: 'viernes', franja: 'Tarde', horaInicio: '14:00', horaFin: '17:00', activa: true }),
      Object.freeze({ dia: 'sabado', franja: 'Mañana', horaInicio: '09:00', horaFin: '12:00', activa: true }),
      Object.freeze({ dia: 'sabado', franja: 'Tarde', horaInicio: '14:00', horaFin: '17:00', activa: true })
    ]),
    fechasBloqueadas: Object.freeze([]),
    cuposPorFecha: 5
  }),
  sheets: Object.freeze({
    products: 'Productos',
    orders: 'Pedidos',
    orderDetails: 'Detalle_Pedidos',
  })
});
