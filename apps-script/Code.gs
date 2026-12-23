function jsonResponse_(data) {
  return ContentService
    .createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}

function doGet(e) {
  try {
    const accion = e && e.parameter && e.parameter.accion ? String(e.parameter.accion).trim() : 'catalogo';
    if (accion === 'bootstrap') {
      return jsonResponse_({
        ok: true,
        productos: CatalogService_listActive_(),
        disponibilidad: CapacityService_getAvailability_()
      });
    }
    if (accion === 'disponibilidad') {
      return jsonResponse_(CapacityService_getAvailability_());
    }
    return jsonResponse_({
      ok: true,
      productos: CatalogService_listActive_()
    });
  } catch (error) {
    Logger.log('Error en doGet: ' + error.toString());
    return jsonResponse_({
      ok: false,
      error: error.message || 'No pudimos procesar la solicitud en este momento.'
    });
  }
}

function doPost(e) {
  try {
    const contents = e && e.postData && e.postData.contents ? e.postData.contents : '{}';
    const body = JSON.parse(contents);
    if (body && body.accion === 'crearPedido') {
      return jsonResponse_(OrderService_process_(JSON.stringify(body.datos || {})));
    }
    return jsonResponse_({ status: 'error', message: 'Acción no reconocida.' });
  } catch (error) {
    Logger.log('Error en doPost: ' + error.toString());
    return jsonResponse_({
      status: 'error',
      message: error.message || 'La solicitud no tiene un formato válido.'
    });
  }
}

function obtenerProductosActivos() {
  try {
    return JSON.stringify(CatalogService_listActive_());
  } catch (error) {
    Logger.log('Error al cargar el catálogo: ' + error.toString());
    throw new Error('No pudimos cargar el catálogo en este momento.');
  }
}

function obtenerDisponibilidad() {
  return CapacityService_getAvailability_();
}

function procesarPedido(payloadJSON) {
  return OrderService_process_(payloadJSON);
}
