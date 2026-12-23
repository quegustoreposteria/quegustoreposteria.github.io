function OrderOutbox_enqueue_(job) {
  const props = PropertiesService.getScriptProperties();
  const payload = {
    idPedido: job.idPedido,
    pedido: job.pedido,
    descuento: Number(job.descuento) || 0,
    totalFinal: Number(job.totalFinal) || 0,
    attempts: 0,
    createdAt: new Date().toISOString()
  };
  props.setProperty('outbox_' + job.idPedido, JSON.stringify(payload));
}

function OrderOutbox_updateTaskUrl_(sheet, idPedido, urlTask) {
  if (!sheet || !urlTask) return;
  const match = sheet.getRange('A:A').createTextFinder(idPedido).matchEntireCell(true).findNext();
  if (match) {
    sheet.getRange(match.getRow(), 12).setValue(urlTask);
  }
}

function procesarAutomatizacionesPendientes() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return;

  try {
    const props = PropertiesService.getScriptProperties();
    const allProps = props.getProperties();
    const keys = Object.keys(allProps).filter(function(key) {
      return key.indexOf('outbox_') === 0;
    });
    if (!keys.length) return;

    const spreadsheetId = typeof SPREADSHEET_ID !== 'undefined' ? SPREADSHEET_ID : APP_CONFIG.spreadsheetId;
    const spreadsheet = SpreadsheetApp.openById(spreadsheetId);
    const ordersSheet = spreadsheet.getSheetByName(APP_CONFIG.sheets.orders);

    keys.forEach(function(key) {
      let job;
      try {
        job = JSON.parse(allProps[key]);
      } catch (parseError) {
        Logger.log('Trabajo outbox inválido (' + key + '): ' + parseError.toString());
        props.deleteProperty(key);
        return;
      }

      try {
        let urlTask = '';

        if (typeof enviarAlertaAdministrador === 'function') {
          try {
            enviarAlertaAdministrador(job.idPedido, job.pedido, job.descuento, job.totalFinal);
          } catch (eMail) {
            Logger.log('Error correo (' + job.idPedido + '): ' + eMail.toString());
          }
          try {
            if (typeof agendarEnCalendario === 'function') {
              agendarEnCalendario(job.idPedido, job.pedido, job.totalFinal);
            }
          } catch (eCal) {
            Logger.log('Error calendario (' + job.idPedido + '): ' + eCal.toString());
          }
          try {
            if (typeof crearTarjetaDeProduccion === 'function') {
              urlTask = crearTarjetaDeProduccion(job.idPedido, job.pedido, job.totalFinal) || '';
            }
          } catch (eTask) {
            Logger.log('Error tasks (' + job.idPedido + '): ' + eTask.toString());
            urlTask = 'Error_Tasks';
          }
        } else if (typeof OrderAutomation_run_ === 'function') {
          const result = OrderAutomation_run_(job.idPedido, job.pedido);
          urlTask = result && result.taskUrl ? result.taskUrl : '';
        }

        if (urlTask) {
          OrderOutbox_updateTaskUrl_(ordersSheet, job.idPedido, urlTask);
        }
        props.deleteProperty(key);
      } catch (error) {
        const attempts = (Number(job.attempts) || 0) + 1;
        Logger.log('Fallo outbox ' + key + ' (intento ' + attempts + '): ' + error.toString());
        if (attempts >= 3) {
          OrderOutbox_updateTaskUrl_(ordersSheet, job.idPedido, 'Error_Auto');
          props.deleteProperty(key);
        } else {
          job.attempts = attempts;
          props.setProperty(key, JSON.stringify(job));
        }
      }
    });
  } finally {
    lock.releaseLock();
  }
}

function instalarTriggerAutomatizaciones() {
  ScriptApp.getProjectTriggers().forEach(function(trigger) {
    if (trigger.getHandlerFunction() === 'procesarAutomatizacionesPendientes') {
      ScriptApp.deleteTrigger(trigger);
    }
  });
  ScriptApp.newTrigger('procesarAutomatizacionesPendientes')
    .timeBased()
    .everyMinutes(1)
    .create();
}
