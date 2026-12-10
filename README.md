# Qué Gusto · Repostería

Interfaz mobile-first para el catálogo y la solicitud de pedidos de Qué Gusto · Repostería. No captura pagos ni incluye un panel administrativo: el catálogo se mantiene directamente en Google Sheets, con acceso compartido solo a las cuentas autorizadas.

Consulta [docs/design.md](./docs/design.md) para las reglas visuales, tipografía, componentes, accesibilidad y tono de contenido.

## Arquitectura

La app separa la interfaz, las operaciones de negocio y las integraciones:

- `index.html`, `404.html`, `mantenimiento.html` y `preview.html`: entrada principal para GitHub Pages, página 404/fuera de línea, aviso de mantenimiento de la plataforma de pedidos y vista previa local con datos de muestra.
- `assets/images/`: isotipo y logotipo de la marca.
- `src/app.js`: enrutamiento, coordinación de pantallas, disponibilidad de fechas y eventos del navegador.
- `src/styles/styles.css`: estilos globales de la aplicación.
- `src/ui/views.js`: plantillas HTML de portada, catálogo, pedido y estados.
- `src/ui/delivery-calendar.js`: componente visual de calendario de entregas (solo viernes y sábados disponibles).
- `src/state/cart-store.js`: estado persistido del carrito, cantidades y totales.
- `src/services/api.js`: comunicación con la Web App de Apps Script.
- `src/utils/format.js`: formato monetario, fechas, escape HTML y validación de URLs.
- `src/utils/delivery-schedule.js`: reglas de corte semanal, horizonte y grilla del calendario.
- `tests/`: pruebas unitarias del cliente API, carrito, calendario, vistas y utilidades. Ejecuta `npm test` con Node.js.
- `apps-script/`: código backend para Google Apps Script:
  - `Code.gs`: puntos de entrada JSON (`doGet` / `doPost`) de la Web App.
  - `CatalogService.gs` y `CatalogRepository.gs`: caché breve y lectura del catálogo en Sheets.
  - `CapacityService.gs` y `CapacityRepository.gs`: reglas de viernes/sábado, corte miércoles 6:00 p. m., horizonte parametrizable (12 semanas por defecto) y conteo dinámico de cupos.
  - `OrderService.gs` y `OrderRepository.gs`: validación del pedido, verificación atómica de cupos bajo `LockService` y persistencia.
  - `OrderAutomation.gs`: correo, Calendar y Tasks; sus fallos no deshacen un pedido guardado.
  - `Config.gs`: nombres de hojas, zona horaria, cupos por defecto y configuración del proyecto.
- `docs/design.md`: guía de diseño, tipografía, componentes y accesibilidad.

En Google Apps Script todos los archivos `.gs` comparten el mismo espacio de nombres global plano; por eso dentro de `apps-script/` se mantienen sin subcarpetas internas, conservando responsabilidades separadas.

## Estructura esperada en Google Sheets

La hoja `Productos` usa las columnas A:G para ID, nombre, categoría, descripción, precio, URL de imagen y estado activo. La columna F debe contener una URL HTTPS directa y accesible sin iniciar sesión; los enlaces `lh3.googleusercontent.com` del archivo de referencia se muestran directamente. Un enlace a una página de vista previa de Drive no es una URL de imagen directa. Si una URL falta o no carga, la tarjeta muestra un placeholder. El estado activo acepta casillas booleanas y valores `1`/`0`, como aparecen en el archivo de referencia. Las modificaciones del catálogo se reflejan en la tienda en un máximo aproximado de un minuto por la caché breve.

La hoja `Pedidos` conserva sus primeras diez columnas en este orden: ID del pedido, fecha de registro, cliente, WhatsApp, fecha de entrega, franja, observaciones, total, estado y URL de Google Tasks. La columna K se usa para el método de entrega y la L para la dirección. El script completa esos encabezados si están vacíos.

La hoja `Detalle_Pedidos` usa las columnas A:F para ID del detalle, ID del pedido, ID del producto, nombre, cantidad y subtotal.

La hoja `Capacidad_Logística` parametriza los cupos por fecha mediante una tabla clave–valor en las columnas `A:B`:

| Parámetro (A) | Valor (B) | Descripción |
| --- | --- | --- |
| `cupos_por_fecha` | `4` | Máximo de pedidos por cada viernes o sábado (compartidos entre mañana y tarde) |

Las entregas se habilitan únicamente los **viernes y sábados** dentro de un horizonte móvil de **12 semanas** (~3 meses, configurable en `Config.gs`), con corte semanal el **miércoles a las 6:00 p. m.** (`America/Bogota`). Cada pedido guardado ocupa un cupo hasta que su estado en `Pedidos` cambie a `Cancelado`, momento en el que se libera automáticamente. Si `cupos_por_fecha` es `0`, todas las fechas aparecen bloqueadas; si falta la fila o tiene un valor inválido, se usa el valor por defecto de `Config.gs` (`4`).

El servidor vuelve a validar los productos activos y calcula el total desde los precios de Sheets. No toma el total enviado por el navegador como valor definitivo. Los pedidos se guardan bajo un bloqueo para reducir colisiones cuando llegan solicitudes simultáneas.

Google Sheets y Apps Script son adecuados para comenzar y mantener una operación pequeña. Si el volumen o la concurrencia crecen, las capas de repositorio permiten migrar el almacenamiento sin rehacer la interfaz ni las reglas principales del pedido; Apps Script y Sheets siguen sujetos a sus cuotas y límites.

## Publicación

Web App publicada: https://script.google.com/macros/s/AKfycby1v6jVj1CvDaRhcXaaD-qNFFEHAC0UWxID3WhIyFxZldNiEPYzP7_PoUXau1Io14AV/exec

1. Actualiza los archivos de `apps-script/` en Google Apps Script primero y publica una nueva versión de la Web App (para que el endpoint `?accion=disponibilidad` esté activo antes de publicar el frontend).
2. Verifica los encabezados de las hojas (`Productos`, `Pedidos`, `Detalle_Pedidos` y el parámetro `cupos_por_fecha` en `Capacidad_Logística`) y que `SPREADSHEET_ID` y el correo de administración en `Config.gs` sean los correctos.
3. Habilita el servicio avanzado de Google Tasks si quieres crear tareas de producción.
4. Ejecuta `forzarPermisos` una vez desde el editor para solicitar permisos de correo, Calendar y Tasks.
5. Publica el frontend en GitHub Pages y prueba la carga de productos, el calendario de disponibilidad y el envío de un pedido.