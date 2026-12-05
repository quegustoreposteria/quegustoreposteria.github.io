# SSD: Configuración de fechas y franjas de entrega

**Estado:** borrador para validación funcional antes de implementar
**Producto:** Qué Gusto · Repostería
**Fecha:** 26 de noviembre de 2026
**Alcance:** disponibilidad de entregas en el calendario de solicitud de pedidos

## 1. Objetivo

Permitir que la persona administradora configure qué días de la semana y franjas horarias están disponibles para entregar pedidos, y que bloquee fechas puntuales desde el archivo de Google Sheets. La persona cliente podrá enviar una solicitud cualquier día; solo podrá escoger una fecha futura y una franja habilitada para la entrega.

La disponibilidad debe verse en el calendario y validarse nuevamente en el servidor al guardar el pedido. La configuración propuesta conserva una sola hoja nueva para que la operación diaria quede en el mismo archivo de pedidos.

## 2. Contexto actual

- La interfaz y el servidor restringen actualmente las fechas a miércoles y viernes.
- El formulario ofrece las franjas «Mañana» (09:00–12:00) y «Tarde» (14:00–17:00), sin relacionarlas con el día elegido.
- Los pedidos registran fecha y franja en `Pedidos`; las automatizaciones usan esos datos para crear el evento de Calendar.
- Existe una hoja `Capacidad_Logística`, pero no tiene reglas configuradas y no forma parte de este cambio.

## 3. Alcance y exclusiones

### Incluye

- Una hoja nueva `Configuracion_Entregas` para disponibilidad semanal y fechas bloqueadas.
- Calendario que marque visualmente fechas disponibles y no disponibles.
- Selector de franja dependiente de la fecha escogida.
- Validación de fecha y franja en cliente y servidor.
- Uso de la franja configurada al crear el evento de Google Calendar.

### No incluye

- Restringir los días u horarios en que una persona puede enviar una solicitud.
- Configurar fechas excepcionales o cupos independientes por fecha; J2 define una capacidad única para todas las fechas habilitadas.
- Habilitar fechas excepcionales en un día de semana que no esté configurado; las excepciones de fecha solo bloquean.
- Cambios a catálogo, pagos, estados del pedido, método de entrega o dirección.
- Administración desde la interfaz pública.

## 4. Propuesta funcional

### 4.1 Regla de disponibilidad

Una fecha de entrega es seleccionable cuando se cumplen todas estas condiciones:

1. Es posterior al día actual en la zona horaria `America/Bogota`.
2. Su día de la semana tiene al menos una franja activa en `Configuracion_Entregas`.
3. La fecha no aparece en la tabla de fechas bloqueadas.

Una fecha bloqueada prevalece sobre la disponibilidad semanal y deshabilita todas sus franjas. Una persona puede enviar una solicitud cualquier día de la semana; esta regla solo controla la fecha de entrega solicitada.

### 4.2 Franjas

- Al elegir fecha, el formulario muestra únicamente las franjas activas configuradas para ese día.
- Si la fecha seleccionada cambia, la selección de franja se conserva solo si continúa disponible; de lo contrario, se limpia y se solicita escoger otra.
- Si una fecha pierde disponibilidad después de cargarse el formulario, el servidor rechaza la solicitud con un mensaje claro y conserva los datos para que la persona elija otra fecha o franja.
- Las horas de inicio y fin se toman de la configuración para el evento de Calendar. El nombre de franja se mantiene como «Mañana» o «Tarde».

### 4.3 Presentación del calendario

- Fechas habilitadas y deshabilitadas deben diferenciarse visualmente mediante estilo y contraste, no solo por color.
- Las fechas no disponibles no se pueden seleccionar con mouse, teclado ni tecnología asistiva.
- El calendario incluye una indicación textual/leyenda de qué fechas están disponibles.
- La fecha seleccionada se diferencia del resto de días habilitados.
- Se conservan el calendario mensual, la navegación por meses y el comportamiento accesible actuales.

## 5. Configuración propuesta en Google Sheets

Crear la hoja `Configuracion_Entregas` dentro del mismo archivo de pedidos. La hoja tendrá dos tablas independientes:

### 5.1 Tabla de disponibilidad semanal (A:E)

| Columna | Encabezado | Regla |
| --- | --- | --- |
| A | Día | Nombre en español: lunes, martes, miércoles, jueves, viernes, sábado o domingo. |
| B | Franja | `Mañana` o `Tarde`. |
| C | Hora inicio | Hora local en formato `HH:mm`, por ejemplo `09:00`. |
| D | Hora fin | Hora local en formato `HH:mm`, por ejemplo `12:00`. |
| E | Activa | `SI` o `NO`. Solo las filas `SI` ofrecen disponibilidad. |

Cada combinación día/franja debe aparecer una sola vez. Las combinaciones omitidas o con `NO` no están disponibles. Las horas deben ser válidas y la hora de fin debe ser posterior a la de inicio.

**Valores iniciales propuestos para validar:**

| Día | Franja | Hora inicio | Hora fin | Activa |
| --- | --- | --- | --- | --- |
| viernes | Tarde | 14:00 | 17:00 | SI |
| sábado | Mañana | 09:00 | 12:00 | SI |

Solo viernes y sábado pueden habilitarse como fechas de entrega. La cantidad máxima por fecha se configura en `Configuracion_Entregas!J2`; al completarse, el calendario deshabilita esa fecha y el servidor rechaza nuevas reservas.

### 5.2 Tabla de fechas bloqueadas (G:H)

| Columna | Encabezado | Regla |
| --- | --- | --- |
| G | Fecha bloqueada | Texto con formato estricto `DD/MM/YYYY`, por ejemplo `28/11/2026`. |
| H | Motivo (opcional) | Nota administrativa; no se muestra en el calendario público. |

### 5.3 Cupos por fecha (J1:J2)

| Celda | Encabezado o valor | Regla |
| --- | --- | --- |
| J1 | Cupos por fecha | Encabezado informativo. |
| J2 | Cantidad | Entero mayor que cero. Se aplica a cada fecha viernes o sábado habilitada. |

El valor inicial de J2 es `4`. Si J2 está vacío o contiene un valor no válido, el sistema rechaza consultar disponibilidad y guardar pedidos.

Cada fecha bloqueada inhabilita todas las franjas de ese día, incluso si su día de semana está habilitado. No se aceptan fechas inexistentes, duplicadas ni formatos distintos de `DD/MM/YYYY`. La fecha se interpreta en `America/Bogota`.

Las filas de encabezado ocupan la fila 1 de cada tabla; las configuraciones empiezan en la fila 2. Las tablas deben tener validación de datos en Sheets cuando sea posible. Una fila de configuración malformada no debe ignorarse silenciosamente: el sistema debe registrar el error y evitar confirmar pedidos con disponibilidad indeterminada.

## 6. Requisitos funcionales

- **RF-01:** La persona administradora puede activar o desactivar combinaciones de día y franja editando la tabla semanal.
- **RF-02:** La persona administradora puede bloquear una fecha usando `DD/MM/YYYY`; el bloqueo afecta todas las franjas de esa fecha.
- **RF-03:** La aplicación obtiene la disponibilidad desde el servidor y no mantiene una lista fija de días habilitados en el cliente.
- **RF-04:** El calendario habilita solo fechas futuras de viernes o sábado que tengan una franja activa, cupo disponible y no estén bloqueadas.
- **RF-05:** Al seleccionar fecha, se presentan exclusivamente sus franjas activas y sus horarios configurados.
- **RF-06:** El cliente solo envía una solicitud si ha seleccionado fecha y franja disponibles.
- **RF-07:** El servidor vuelve a validar la fecha, la franja, los cupos disponibles y la configuración actual antes de guardar el pedido. Una solicitud manipulada desde el navegador no puede eludir la regla.
- **RF-08:** Si no se puede cargar o interpretar la configuración, se informa que no es posible consultar disponibilidad en ese momento; no se acepta el pedido con una regla por defecto.
- **RF-09:** Un cambio de disponibilidad no modifica pedidos ya registrados ni sus eventos de Calendar.
- **RF-10:** El pedido conserva el valor de fecha y franja en el formato que ya utiliza la hoja `Pedidos`; la configuración de horas solo determina el horario del evento de Calendar.

## 7. Especificación técnica

### 7.1 Componentes afectados previstos

- `Config.gs`: declarar el nombre de la hoja de configuración.
- Nuevo servicio/repositorio de disponibilidad: leer, normalizar y validar ambas tablas.
- `Code.gs`: exponer la lectura de disponibilidad a la interfaz, siguiendo el mecanismo de integración existente.
- `api.js`: incorporar la operación de lectura de disponibilidad.
- `app.js` y `views.js`: cargar la disponibilidad, renderizar el calendario/selector y validar antes del envío.
- `OrderService.gs`: validar disponibilidad actual en el servidor antes de preparar/guardar el pedido.
- `OrderAutomation.gs`: crear el evento con las horas configuradas para el día/franja del pedido.
- Pruebas existentes de calendario y validación de pedidos: reemplazar expectativas fijas miércoles/viernes por casos basados en configuración.
- `README.md` y `design.md`: documentar hoja, formato y regla operativa.

### 7.2 Contrato de disponibilidad

La operación de lectura debe entregar una estructura equivalente a:

```json
{
  "zonaHoraria": "America/Bogota",
  "disponibilidadPorDia": {
    "viernes": [
      { "franja": "Tarde", "horaInicio": "14:00", "horaFin": "17:00" }
    ],
    "sábado": [
      { "franja": "Mañana", "horaInicio": "09:00", "horaFin": "12:00" }
    ]
  },
  "fechasBloqueadas": ["2026-11-28"]
}
```

Para el intercambio interno se usa ISO `YYYY-MM-DD`; la hoja mantiene `DD/MM/YYYY`. La respuesta debe ser la fuente del calendario y del selector de franjas. Al procesar el pedido, el servidor consulta/valida la configuración vigente y devuelve un error de validación explícito si ya no está disponible.

El payload de pedido puede conservar `fechaEntrega` en ISO y `franja` como texto, como en la integración actual. No se debe confiar en campos de disponibilidad, horario o precio enviados por el cliente.

### 7.3 Consistencia y errores

- La zona horaria para comparar hoy, interpretar fechas y generar eventos es `America/Bogota`.
- La interfaz debe mostrar un error recuperable si no puede cargar la configuración; no debe presentar todos los días como disponibles ni asumir los días actuales.
- El servidor registra errores de hoja, formato, filas duplicadas y valores inválidos. Si la configuración es inconsistente, no guarda el pedido.
- Si la configuración cambia durante una sesión, la validación del servidor prevalece; se comunica qué dato debe corregirse y no se limpia el carrito.
- Se puede usar una caché breve para lectura de calendario, pero la aceptación del pedido siempre debe aplicar una configuración actualizada. La caché no debe permitir aceptar fechas o franjas que ya fueron deshabilitadas.

## 8. Criterios de aceptación

1. Con las filas iniciales propuestas, el calendario habilita viernes futuros y sábados futuros, y no habilita otros días.
2. Un viernes futuro permite seleccionar solo «Tarde»; un sábado futuro permite seleccionar solo «Mañana».
3. Una fecha `28/11/2026` en la tabla bloqueada aparece deshabilitada aunque sea sábado y tenga franja activa.
4. Una fecha pasada y el día actual no se pueden seleccionar.
5. Si se desactiva o elimina una franja, deja de ofrecerse en calendario/formulario y el servidor rechaza una solicitud que aún intente usarla.
6. La validación no depende del navegador: enviar directamente una fecha no configurada, bloqueada, pasada o con franja ajena a ese día no guarda pedido.
7. El evento de Calendar usa las horas de inicio/fin configuradas; un cambio de configuración no altera eventos existentes.
8. Si falta la hoja o una fila tiene fecha/hora inválida, la interfaz comunica el problema y el servidor no registra un pedido con disponibilidad indeterminada.
9. Se puede enviar una solicitud en cualquier día de la semana para una fecha de entrega futura disponible.
10. La interfaz indica de manera accesible qué días se pueden elegir y cuáles no; el estado no depende solo del color.

## 9. Supuestos y decisiones pendientes de validación

1. **Días/franjas iniciales:** confirmar viernes en la tarde (14:00–17:00) y sábado en la mañana (09:00–12:00), o indicar otro horario.
2. **Franjas:** se propone conservar solo «Mañana» y «Tarde» como nombres posibles, dejando editables sus horas. ¿Se requieren otros nombres o más de dos franjas?
3. **Fechas de entrega:** se propone mantener el requisito actual de fecha futura (no permitir hoy), aunque la solicitud se pueda enviar cualquier día.
4. **Formato en Sheets:** se propone exigir texto `DD/MM/YYYY` en fechas bloqueadas, con año de cuatro dígitos.
5. **Bloqueos:** se propone que una fecha bloqueada inhabilite todas las franjas y que no permita crear una excepción de apertura para esa fecha.
6. **Cambios de horario:** se propone que afecten solo solicitudes nuevas y no reprogramen pedidos ya confirmados.
7. **Pedidos existentes en miércoles/viernes:** se mantienen intactos; la nueva regla aplica solo a las solicitudes posteriores a la publicación.

## 10. Aprobación

Validar o corregir las decisiones de la sección 9 antes de implementar. En particular, confirmar los horarios iniciales y si las franjas deben limitarse a mañana/tarde. Una vez aprobado, esta especificación será la base de implementación y pruebas.
