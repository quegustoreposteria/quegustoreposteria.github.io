function include(filename) {
  const allowedFiles = ['styles', 'app'];
  if (!allowedFiles.includes(filename)) {
    throw new Error('Plantilla no permitida.');
  }
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

function obtenerProductosActivos() {
  try {
    return JSON.stringify(CatalogService_listActive_());
  } catch (error) {
    Logger.log('Error al cargar el catálogo: ' + error.toString());
    throw new Error('No pudimos cargar el catálogo en este momento.');
  }
}

function procesarPedido(payloadJSON) {
  return OrderService_process_(payloadJSON);
}

function obtenerDisponibilidadEntregas() {
  try {
    return JSON.stringify(AvailabilityService_getAvailability_());
  } catch (error) {
    Logger.log('Error al cargar disponibilidad: ' + error.toString());
    throw new Error('No pudimos consultar la disponibilidad en este momento.');
  }
}

function doGet(request) {
  const action = request && request.parameter ? request.parameter.accion : '';
  if (action === 'catalogo') {
    return ContentService.createTextOutput(obtenerProductosActivos())
      .setMimeType(ContentService.MimeType.JSON);
  }
  if (action === 'disponibilidad') {
    try {
      return ContentService.createTextOutput(obtenerDisponibilidadEntregas())
        .setMimeType(ContentService.MimeType.JSON);
    } catch (error) {
      return ContentService.createTextOutput(JSON.stringify({
        ok: false,
        error: error.message || 'No pudimos consultar la disponibilidad en este momento.'
      })).setMimeType(ContentService.MimeType.JSON);
    }
  }
  return HtmlService.createTemplateFromFile('Index')
    .evaluate()
    .setTitle('Qué Gusto · Repostería')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

function doPost(request) {
  try {
    const body = JSON.parse(request.postData.contents);
    if (body.accion === 'crearPedido') {
      const result = OrderService_process_(JSON.stringify(body.datos || body));
      return ContentService.createTextOutput(JSON.stringify(result))
        .setMimeType(ContentService.MimeType.JSON);
    }
    return ContentService.createTextOutput(JSON.stringify({
      status: 'error',
      message: 'La operación no es válida.'
    })).setMimeType(ContentService.MimeType.JSON);
  } catch (error) {
    return ContentService.createTextOutput(JSON.stringify({
      status: 'error',
      message: error.message || 'La solicitud no tiene un formato válido.'
    })).setMimeType(ContentService.MimeType.JSON);
  }
}
