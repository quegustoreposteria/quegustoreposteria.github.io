# SSD: Configuración de fechas y franjas de entrega

**Estado:** borrador para validación funcional antes de implementar
**Producto:** Qué Gusto · Repostería
**Fecha:** 26 de noviembre de 2026
**Alcance:** disponibilidad de entregas en el calendario de solicitud de pedidos

## 1. Objetivo

Permitir que la persona administradora configure qué días de la semana y franjas horarias están disponibles para entregar pedidos, los cupos por fecha y las fechas bloqueadas desde el archivo de configuración del proyecto. La persona cliente podrá enviar una solicitud cualquier día; solo podrá escoger una fecha futura y una franja habilitada para la entrega.

La disponibilidad debe verse en el calendario y validarse nuevamente en el servidor al guardar el pedido. La configuración se mantiene junto al código del proyecto y no requiere una hoja adicional en Google Sheets.

## 2. Contexto actual

- La disponibilidad se configura en `APP_CONFIG.delivery` dentro de `Config.gs`.
- El formulario ofrece las franjas «Mañana» (09:00–12:00) y «Tarde» (14:00–17:00), sin relacionarlas con el día elegido.
- Los pedidos registran fecha y franja en `Pedidos`; las automatizaciones usan esos datos para crear el evento de Calendar.
- `Config.gs` centraliza actualmente la configuración del proyecto, incluida la zona horaria y los nombres de las hojas.

## 3. Alcance y exclusiones

### Incluye

- Configuración de disponibilidad semanal, fechas bloqueadas y cupos por fecha en `Config.gs`.
- Calendario que marque visualmente fechas disponibles y no disponibles.
- Selector de franja dependiente de la fecha escogida.
- Validación de fecha y franja en cliente y servidor.
- Uso de la franja configurada al crear el evento de Google Calendar.

### No incluye

- Restringir los días u horarios en que una persona puede enviar una solicitud.
- Configurar cupos distintos para cada fecha; se define una capacidad única compartida por todas las fechas habilitadas.
- Habilitar fechas excepcionales en un día de semana que no esté configurado; las excepciones de fecha solo bloquean.
- Cambios a catálogo, pagos, estados del pedido, método de entrega o dirección.
- Administración desde la interfaz pública.

## 4. Propuesta funcional

### 4.1 Regla de disponibilidad

Una fecha de entrega es seleccionable cuando se cumplen todas estas condiciones:

1. Es posterior al día actual en la zona horaria `America/Bogota`.
2. Su día de la semana tiene al menos una franja activa en la configuración del proyecto.
3. La fecha no aparece en la lista de fechas bloqueadas de esa configuración.
4. No ha alcanzado la cantidad de cupos configurada.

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

## 5. Archivo de configuración

La disponibilidad se define en `Config.gs`, dentro de `APP_CONFIG`, junto con la zona horaria y demás parámetros del proyecto. La configuración se versiona con el código y se publica al implementar una modificación; no se lee ni se administra desde Google Sheets. La forma propuesta es:

```js
delivery: Object.freeze({
  disponibilidadSemanal: Object.freeze([
    { dia: 'viernes', franja: 'Mañana', horaInicio: '09:00', horaFin: '12:00', activa: true },
    { dia: 'viernes', franja: 'Tarde', horaInicio: '14:00', horaFin: '17:00', activa: true },
    { dia: 'sabado', franja: 'Mañana', horaInicio: '09:00', horaFin: '12:00', activa: true },
    { dia: 'sabado', franja: 'Tarde', horaInicio: '14:00', horaFin: '17:00', activa: true }
  ]),
  fechasBloqueadas: Object.freeze([]),
  cuposPorFecha: 5
})
```

### 5.1 Disponibilidad semanal

Cada entrada define un día de la semana, una franja, su hora de inicio y fin, y si está activa (`true`/`false`). Se admiten los días lunes a domingo; no deben quedar restringidos por una lista fija en el servidor. Cada combinación día/franja debe aparecer una sola vez. Las combinaciones omitidas o inactivas no están disponibles. Las franjas admitidas se llaman `Mañana` o `Tarde`; las horas locales usan `HH:mm` y la hora de fin debe ser posterior a la de inicio.

**Valores iniciales propuestos para validar:**

| Día | Franja | Hora inicio | Hora fin | Activa |
| --- | --- | --- | --- | --- |
| viernes | Mañana | 09:00 | 12:00 | `true` |
| viernes | Tarde | 14:00 | 17:00 | `true` |
| sábado | Mañana | 09:00 | 12:00 | `true` |
| sábado | Tarde | 14:00 | 17:00 | `true` |

Los valores anteriores son solo la configuración inicial; la persona administradora podrá cambiar días, franjas y horarios en `Config.gs`. La cantidad máxima configurada en `cuposPorFecha` se aplica a cada fecha habilitada. Al completarse, el calendario deshabilita esa fecha y el servidor rechaza nuevas reservas.

### 5.2 Fechas bloqueadas

`fechasBloqueadas` es una lista de fechas ISO `YYYY-MM-DD`, por ejemplo `2026-11-28`. Cada fecha de la lista inhabilita todas las franjas de ese día, incluso si su día de semana está habilitado. Las fechas deben existir y no estar duplicadas. No se incluye un motivo porque la lista no se presenta en la interfaz pública.

### 5.3 Cupos por fecha

`cuposPorFecha` es un entero mayor que cero y se aplica a cada fecha de entrega habilitada, sin importar el día de la semana. El valor inicial configurado es `5`.

Una configuración incompleta o inválida (días, franjas, horas, fechas duplicadas o capacidad no positiva) no debe ignorarse silenciosamente: el sistema debe registrar el error y evitar confirmar pedidos con disponibilidad indeterminada.

## 6. Requisitos funcionales

- **RF-01:** La persona administradora puede activar o desactivar combinaciones de día y franja editando `APP_CONFIG.delivery.disponibilidadSemanal` en `Config.gs`.
- **RF-02:** La persona administradora puede bloquear una fecha agregándola a `APP_CONFIG.delivery.fechasBloqueadas` en formato ISO `YYYY-MM-DD`; el bloqueo afecta todas las franjas de esa fecha.
- **RF-03:** La aplicación obtiene la disponibilidad desde el servidor y no mantiene una lista fija de días habilitados en el cliente.
- **RF-04:** El calendario habilita solo fechas futuras cuyo día tenga una franja activa, cupo disponible y no estén bloqueadas.
- **RF-05:** Al seleccionar fecha, se presentan exclusivamente sus franjas activas y sus horarios configurados.
- **RF-06:** El cliente solo envía una solicitud si ha seleccionado fecha y franja disponibles.
- **RF-07:** El servidor vuelve a validar la fecha, la franja, los cupos disponibles y la configuración actual antes de guardar el pedido. Una solicitud manipulada desde el navegador no puede eludir la regla.
- **RF-08:** Si no se puede interpretar la configuración, se informa que no es posible consultar disponibilidad en ese momento; no se acepta el pedido con una regla por defecto.
- **RF-09:** Un cambio de disponibilidad no modifica pedidos ya registrados ni sus eventos de Calendar.
- **RF-10:** El pedido conserva el valor de fecha y franja en el formato que ya utiliza la hoja `Pedidos`; la configuración de horas solo determina el horario del evento de Calendar.

## 7. Especificación técnica

### 7.1 Componentes afectados previstos

- `Config.gs`: declarar y documentar los parámetros de disponibilidad, fechas bloqueadas y cupos.
- `AvailabilityRepository.gs`: obtener la configuración desde `APP_CONFIG`, sin leer una hoja de disponibilidad en Sheets.
- `AvailabilityService.gs`: normalizar y validar la configuración y calcular la disponibilidad.
- `Code.gs`: exponer la lectura de disponibilidad a la interfaz, siguiendo el mecanismo de integración existente.
- `api.js`: incorporar la operación de lectura de disponibilidad.
- `app.js` y `views.js`: cargar la disponibilidad, renderizar el calendario/selector y validar antes del envío.
- `OrderService.gs`: validar disponibilidad actual en el servidor antes de preparar/guardar el pedido.
- `OrderAutomation.gs`: crear el evento con las horas configuradas para el día/franja del pedido.
- Pruebas existentes de calendario y validación de pedidos: reemplazar expectativas fijas miércoles/viernes por casos basados en configuración.
- `README.md` y `design.md`: documentar el archivo, la estructura de sus parámetros y la regla operativa.

### 7.2 Contrato de disponibilidad

La operación de lectura debe entregar una estructura equivalente a:

```json
{
  "zonaHoraria": "America/Bogota",
  "disponibilidadPorDia": {
    "viernes": [
      { "franja": "Tarde", "horaInicio": "14:00", "horaFin": "17:00" }
    ],
    "sabado": [
      { "franja": "Mañana", "horaInicio": "09:00", "horaFin": "12:00" }
    ]
  },
  "fechasBloqueadas": ["2026-11-28"],
  "capacidadPorFecha": 5
}
```

La respuesta se construye a partir del archivo de configuración y es la fuente del calendario y del selector de franjas. Las fechas bloqueadas se mantienen en ISO `YYYY-MM-DD`. Al procesar el pedido, el servidor consulta/valida la configuración vigente y devuelve un error de validación explícito si ya no está disponible.

El payload de pedido puede conservar `fechaEntrega` en ISO y `franja` como texto, como en la integración actual. No se debe confiar en campos de disponibilidad, horario o precio enviados por el cliente.

### 7.3 Consistencia y errores

- La zona horaria para comparar hoy, interpretar fechas y generar eventos es `America/Bogota`.
- La interfaz debe mostrar un error recuperable si no puede cargar la configuración; no debe presentar todos los días como disponibles ni asumir los días actuales.
- El servidor registra errores de configuración, entradas duplicadas y valores inválidos. Si la configuración es inconsistente, no guarda el pedido.
- Si la configuración cambia durante una sesión, la validación del servidor prevalece; se comunica qué dato debe corregirse y no se limpia el carrito.
- Se puede usar una caché breve para lectura de calendario, pero la aceptación del pedido siempre debe aplicar una configuración actualizada. La caché no debe permitir aceptar fechas o franjas que ya fueron deshabilitadas.

## 8. Criterios de aceptación

1. Con la configuración inicial propuesta, el calendario habilita viernes futuros y sábados futuros, y no habilita otros días.
2. Un viernes o sábado futuro permite seleccionar «Mañana» y «Tarde».
3. Una fecha `2026-11-28` en la lista de bloqueos aparece deshabilitada aunque sea sábado y tenga franja activa.
4. Una fecha pasada y el día actual no se pueden seleccionar.
5. Si se desactiva o elimina una franja, deja de ofrecerse en calendario/formulario y el servidor rechaza una solicitud que aún intente usarla.
6. La validación no depende del navegador: enviar directamente una fecha no configurada, bloqueada, pasada o con franja ajena a ese día no guarda pedido.
7. El evento de Calendar usa las horas de inicio/fin configuradas; un cambio de configuración no altera eventos existentes.
8. Si la configuración falta o tiene una fecha, día, hora o cupo inválido, la interfaz comunica el problema y el servidor no registra un pedido con disponibilidad indeterminada.
9. Se puede enviar una solicitud en cualquier día de la semana para una fecha de entrega futura disponible.
10. La interfaz indica de manera accesible qué días se pueden elegir y cuáles no; el estado no depende solo del color.

## 9. Supuestos y decisiones pendientes de validación

1. **Días/franjas iniciales:** confirmar viernes en la tarde (14:00–17:00) y sábado en la mañana (09:00–12:00), o indicar otros días u horarios. Estos son valores iniciales editables en `Config.gs`, no una restricción del sistema.
2. **Franjas:** se propone conservar solo «Mañana» y «Tarde» como nombres posibles, dejando editables sus horas. ¿Se requieren otros nombres o más de dos franjas?
3. **Fechas de entrega:** se propone mantener el requisito actual de fecha futura (no permitir hoy), aunque la solicitud se pueda enviar cualquier día.
4. **Formato de fechas bloqueadas:** se propone exigir ISO `YYYY-MM-DD` en la lista configurada en `Config.gs`.
5. **Bloqueos:** se propone que una fecha bloqueada inhabilite todas las franjas y que no permita crear una excepción de apertura para esa fecha.
6. **Cambios de horario:** se propone que afecten solo solicitudes nuevas y no reprogramen pedidos ya confirmados.
7. **Pedidos existentes en miércoles/viernes:** se mantienen intactos; la nueva regla aplica solo a las solicitudes posteriores a la publicación.

## 10. Aprobación

Validar o corregir las decisiones de la sección 9 antes de implementar. En particular, confirmar los días y horarios iniciales y si las franjas deben limitarse a mañana/tarde. Una vez aprobado, esta especificación será la base de implementación y pruebas.
