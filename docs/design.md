# Qué Gusto · Repostería: especificaciones de diseño

Guía de referencia para mantener coherentes el catálogo virtual, el carrito y el formulario de solicitud de pedidos. La marca debe sentirse artesanal, cálida y alegre, sin apurar a quien compra.

## Principios

- **Cercanía:** hablar de tú y acompañar el pedido como quien recibe a alguien en casa.
- **Oficio visible:** destacar lo hecho a mano, los ingredientes y el cuidado del horneado.
- **Alegría con calma:** usar acentos de color y mensajes amables, sin urgencia artificial.
- **Claridad:** mostrar características y precio antes de agregar un producto; explicar que enviar la solicitud no equivale a pagar.
- **Mobile first:** priorizar lectura, controles cómodos y un recorrido corto desde el catálogo hasta la solicitud.

## Identidad visual

### Paleta

| Token | Color | Uso recomendado |
| --- | --- | --- |
| Crema | `#FDF9F2` | Fondo principal y superficies cálidas. |
| Morado | `#4A1E51` | Títulos, texto de marca, bordes y acciones principales. |
| Cobalto | `#1E40AF` | Enlaces, indicadores y anillo de foco. |
| Menta | `#BCE9D6` | Fondos de apoyo y acentos frescos. |
| Canela | `#C25E3A` | Acento cálido y detalles decorativos. |
| Vainilla | `#FCE794` | Etiquetas suaves y avisos informativos. |
| Rosa | `#F7B5CD` | Acentos de regalo o variedad. |
| Pistacho | `#8EA873` | Acentos secundarios de temporada o categoría. |
| Espresso | `#2E1A16` | Texto corrido de alto contraste. |

Usar como referencia la proporción **70/20/10**: predominio de crema, morado y cobalto; menta y canela como apoyo; colores secundarios con moderación.

La menta es un fondo, no un color de texto sobre crema o blanco. Para texto pequeño sobre fondos claros, usar espresso, morado o cobalto. Cuando la canela no alcance contraste suficiente, usar una variante más oscura (`#A64B2B`) para texto; reservar `#C25E3A` para acentos.

Los colores originales del logo (morado aproximado `#623060` y azul aproximado `#344B92`) son distintos de la paleta de interfaz y no deben recolorearse. No inventar versiones del logo ni combinar el artesano con la Q.

### Tipografía

- **Caprasimo:** nombre de marca, títulos principales y destacados.
- **DM Sans:** navegación, descripciones, formularios, etiquetas, botones y texto corrido.
- Mantener frases breves, interlineado cómodo y jerarquía clara. Evitar Caprasimo en bloques largos o controles pequeños.

### Fotografía e imágenes

- Preferir luz natural cálida, manos y proceso, o una mesa servida para compartir.
- Evitar flash directo, fondos grises o fríos, filtros muy saturados y el producto aislado sobre blanco puro.
- Las imágenes del catálogo deben conservar su proporción y recortarse sin deformación (`object-fit: cover`). Si no hay imagen válida, mostrar un placeholder de marca sin inventar una fotografía.
- Escapar y validar las URL de imagen antes de mostrarlas.

## Componentes e interacción

### Encabezado

- Mostrar el nombre de marca y un acceso visible al pedido.
- En escritorio, acompañar la marca con una nota discreta de ubicación; en móvil, dar prioridad al acceso al carrito.
- Mantener el encabezado compacto y disponible durante el desplazamiento.
- El contador del carrito debe indicar unidades agregadas, no el número de tipos de producto.

### Catálogo

- Abrir con un hero editorial menta: titular Caprasimo, acción para descubrir el menú y una ilustración CSS de galleta. La ilustración es decorativa, no es un logo ni sustituye las fotos de los productos.
- En escritorio, distribuir el hero en texto e ilustración; en móvil, apilarlo y reducir el arte para que el catálogo siga cerca del primer pantallazo.
- Mostrar las categorías como filtros tipo píldora; permitir desplazamiento horizontal en pantallas estrechas sin comprimir sus etiquetas.
- Dar protagonismo a la foto de cada dulzura. En móvil, usar una ficha compacta con imagen lateral; en pantallas amplias, mostrar una cuadrícula con fotos más grandes.
- Cada tarjeta puede mostrar imagen, categoría, nombre, descripción/características, precio y acción para agregar.
- Las categorías provienen del catálogo; no fijar una lista paralela en la interfaz.
- Mantener visible el precio en COP y no añadir costos de entrega que no estén confirmados.
- Para una categoría vacía o un catálogo sin productos, explicar el estado con tono amable y ofrecer una salida clara.

### Carrito

- Mostrar nombre, cantidad, precio unitario y subtotal por línea.
- En escritorio, separar el resumen del pedido y el formulario; en móvil, apilarlos con el resumen primero.
- Mantener visible el resumen en escritorio sin hacerlo fijo en móvil.
- Permitir aumentar, disminuir o eliminar una línea con controles accesibles.
- Calcular el subtotal con los productos vigentes del catálogo; el servidor vuelve a validar los precios al recibir la solicitud.
- No pedir datos de pago ni mostrar una confirmación que pueda confundirse con un pago realizado.

### Solicitud de pedido

- Solicitar nombre, WhatsApp, fecha, franja horaria, método de entrega y notas opcionales.
- Pedir dirección solo cuando se elige domicilio; ocultarla y no enviarla cuando se elige recoger en Envigado.
- Explicar que el envío se confirma por WhatsApp y que la solicitud no procesa pagos.
- Al confirmar, dar un estado claro. Si el pedido ya quedó registrado pero falla una automatización interna, indicar que no debe reenviarlo.
- Los errores deben explicar cómo continuar, conservar el carrito y evitar limpiar el formulario antes de confirmar el guardado.

## Diseño adaptable y accesibilidad

- Diseñar primero para pantallas estrechas; ampliar las tarjetas en dos o más columnas cuando haya espacio.
- Usar áreas táctiles de al menos **48 × 48 px** en acciones principales, controles de cantidad y navegación.
- Mantener contraste legible: no usar menta como texto sobre crema, ni depender solo del color para indicar selección, error o éxito.
- Todos los controles deben tener etiquetas o nombres accesibles; los controles de cantidad deben anunciar producto y acción.
- Mostrar foco de teclado claramente. El anillo de foco recomendado es de 3 px en cobalto.
- Asociar errores con el campo correspondiente y mover el foco al primer campo inválido.
- Respetar `prefers-reduced-motion`; las animaciones son decorativas y nunca deben ser necesarias para entender un estado.
- No depender de hover para descubrir acciones.

## Buenas prácticas de UX, UI, interacción y movimiento

### Usabilidad UX (10 heurísticas de Jakob Nielsen)

Pautas generales para evaluar y diseñar la interfaz:

1. **Visibilidad del estado del sistema:** mantener siempre informado al usuario sobre lo que está sucediendo mediante retroalimentación clara y en un tiempo razonable (ej. estados de carga, cambios en el carrito, envío en curso y confirmación).
2. **Relación entre el sistema y el mundo real:** hablar el idioma del usuario con palabras, frases y conceptos familiares en lugar de términos técnicos o internos de la base de datos, presentando la información en un orden natural y lógico.
3. **Control y libertad del usuario:** ofrecer salidas claras para abandonar estados no deseados sin diálogos prolongados (ej. volver al menú, editar cantidades o eliminar líneas del pedido) y apoyar la reversión de acciones.
4. **Consistencia y estándares:** usar de forma uniforme términos, etiquetas, estilos y comportamientos para que el usuario no tenga que preguntarse si palabras o acciones distintas significan lo mismo; seguir las convenciones web esperadas.
5. **Prevención de errores:** diseñar para evitar problemas antes de que ocurran, restringiendo opciones inválidas (ej. bloquear fechas no habilitadas o agotadas en el calendario) y validando datos clave antes de comprometer la acción.
6. **Reconocimiento antes que recuerdo:** minimizar la carga de memoria haciendo visibles objetos, acciones, opciones e instrucciones relevantes en el momento y lugar donde se necesitan.
7. **Flexibilidad y eficiencia de uso:** facilitar interacciones ágiles (como navegación directa por teclado o flujos cortos) para usuarios recurrentes sin complicar la experiencia de quien visita por primera vez.
8. **Estética y diseño minimalista:** evitar diálogos o pantallas con información irrelevante o innecesaria; cada elemento adicional compite con lo importante y reduce su visibilidad.
9. **Ayudar a reconocer, diagnosticar y recuperarse de errores:** expresar los mensajes en lenguaje sencillo (sin códigos técnicos), indicar con precisión qué ocurrió y sugerir una solución constructiva.
10. **Ayuda y documentación:** aunque la interfaz debe poder usarse sin manuales, cuando se incluya ayuda contextual debe ser fácil de localizar, breve, centrada en la tarea del usuario y con indicaciones concretas.

### Arquitectura de información

Se estructura sobre cuatro componentes principales:

- **Sistemas de organización:** esquemas mediante los cuales se agrupa y clasifica el contenido:
  - *Jerárquicos:* estructura en árbol (ej. categorías y subcategorías).
  - *Secuenciales:* ruta lineal paso a paso (ej. catálogo → carrito y formulario → confirmación).
  - *Matriciales:* múltiples caminos para llegar al contenido (ej. filtros por categoría o atributos).
- **Sistemas de etiquetado:** nombres, etiquetas y títulos usados en navegación, botones, enlaces y secciones, redactados de forma clara y coherente.
- **Sistemas de navegación:** herramientas que permiten desplazarse por el sitio (encabezado, acceso al carrito, botones de regreso y pie de página).
- **Sistemas de búsqueda:** herramientas de consulta directa cuando el catálogo o contenido requiera búsqueda por texto y presentación de resultados.

### Patrones de lectura

- **Patrón en F:** habitual en pantallas con mayor densidad informativa. La lectura sigue dos barridos horizontales superiores (de izquierda a derecha) y un escaneo vertical por el margen izquierdo buscando títulos, listas o destacados.
  - *Implicación en UI:* ubicar la información crucial (títulos, palabras clave y acciones principales) en las primeras líneas y en el costado izquierdo.
- **Patrón en Z:** habitual en páginas más visuales y orientadas a la acción (como portadas o landing pages). La mirada recorre la parte superior de izquierda a derecha, baja en diagonal hacia la esquina inferior izquierda y concluye en la esquina inferior derecha.
  - *Implicación en UI:* reservar la zona inferior derecha o el cierre del recorrido visual para el llamado a la acción (CTA) principal, manteniendo una composición limpia.
- **Patrón de salto o escaneo (*Skimming and Spot-Checking*):** el usuario salta buscando anclas visuales (negritas, viñetas, encabezados y enlaces) para obtener contexto rápido.
  - *Implicación en UI:* mantener jerarquía tipográfica clara, listas breves y aire entre bloques para facilitar el escaneo selectivo.

### Principios de diseño UI

- **Equilibrio:** distribución visual estable y armoniosa. Puede ser *simétrico* (distribución uniforme alrededor de un eje central, más formal y ordenada) o *asimétrico* (pesos visuales distintos equilibrados estratégicamente para lograr dinamismo).
- **Contraste:** diferenciación intencional para resaltar elementos clave y guiar la atención mediante **tamaño**, **color**, **forma** y **tipografía**.
- **Alineación:** relación ordenada entre los elementos y el espacio en blanco para mejorar la legibilidad:
  - *Alineación vertical y horizontal:* alinear bordes o ejes centrales entre elementos relacionados.
  - *Alineación de componentes:* cuidar la proporción y alineación óptica de imágenes, tarjetas e íconos de distinto tamaño.
  - *Alineación central:* útil para concentrar la atención en un punto concreto (ej. estados vacíos o confirmaciones).
- **Repetición:** reutilización coherente de patrones visuales, tokens y estilos en toda la interfaz para reforzar identidad y familiaridad.
- **Proximidad:** agrupar cerca los elementos con propósito común para evidenciar su relación, crear subconjuntos jerárquicos, reducir el ruido visual y disminuir la carga cognitiva.
- **Jerarquía visual:** ordenar la importancia relativa mediante **tamaño** (de encabezados a textos secundarios), **color** (tono, saturación y luminosidad para distinguir activos, inactivos e interactivos), **espacio en blanco** (aislar un elemento para destacarlo) y **alineación** (romperla solo de forma estratégica cuando se quiera enfatizar algo puntual).
- **Espacio en blanco:** el área vacía es parte activa de la composición:
  - *Espacio activo:* colocado deliberadamente para separar bloques, generar contraste y guiar la lectura.
  - *Espacio pasivo:* márgenes naturales que aportan calma y evitan saturación.
  - *Macro-espacios:* áreas amplias entre secciones completas para dar respiro y foco.
  - *Micro-espacios:* separaciones sutiles entre etiquetas, campos, tarjetas y controles para mantener claridad individual.

### Diseño de interacción (principios de Bruce Tognazzini)

- **Autonomía del usuario:** el usuario conserva el control; las acciones deben ser iniciadas por él y contar siempre con una salida clara para retroceder o cancelar.
- **Anticipación:** ofrecer de forma proactiva la información y recursos necesarios en el contexto actual sin obligar a buscarlos aparte.
- **Consistencia:** mantener lenguaje, interacciones y comportamiento predecibles en todo el sitio para transferir aprendizaje entre pantallas.
- **Ley de Fitts:** el tiempo para alcanzar un objetivo depende de su distancia y tamaño; los botones y acciones clave deben ser amplios (mínimo 48 × 48 px) y ubicarse cerca de donde se necesitan.
- **Feedback:** responder de inmediato a toda acción del usuario; si una operación toma tiempo, mostrar un indicador de progreso claro.
- **Modelo mental del usuario:** alinear la interfaz con las expectativas del mundo real sin obligar a aprender reglas artificiales.
- **Protección del trabajo del usuario:** prevenir la pérdida accidental de avances mediante conservación del borrador, preservación del carrito ante errores y validaciones claras.
- **Legibilidad y claridad:** asegurar que textos, gráficos y controles sean comprensibles a primera vista, incluyendo soporte para daltonismo mediante formas, etiquetas o subrayados/tachados además del color.

### Experiencia en movimiento (12 principios)

1. **Suavizado (*Easing*):** usar curvas de aceleración y desaceleración naturales en lugar de movimientos lineales rígidos.
2. **Compensación y retraso (*Offset & Delay*):** escalonar sutilmente la entrada de elementos relacionados para aclarar su jerarquía sin hacer esperar al usuario.
3. **Parentesco (*Parenting*):** vincular propiedades entre elementos dependientes para comunicar relación causa–efecto.
4. **Transformación (*Transformation*):** transicionar estados de un mismo elemento de forma continua cuando cambie su rol o forma.
5. **Cambio de valor (*Value Change*):** animar de manera comprensible cambios numéricos o de estado cuando aporten contexto útil.
6. **Enmascaramiento (*Masking*):** revelar u ocultar contenido mediante recortes o contenedores con intención narrativa o funcional.
7. **Clonación (*Cloning*):** dividir o derivar elementos visuales desde un origen común para mostrar continuidad.
8. **Superposición (*Overlay*):** organizar planos en profundidad (tarjetas, barras flotantes, modales) manteniendo clara la relación espacial.
9. **Parallax:** diferenciar sutilmente velocidades de planos cuando ayude a dar profundidad sin marear ni distraer.
10. **Oscurecimiento (*Obscuration*):** atenuar el fondo (scrim o desenfoque suave) al presentar capas superpuestas para enfocar la atención.
11. **Dimensionalidad:** reforzar mediante sombras y planos la sensación táctil y física de los elementos interactivos.
12. **Dolly & Zoom:** acercar o encuadrar detalles de manera suave para guiar el foco visual hacia un punto específico.

> **Criterio de aplicación en Qué Gusto:** usar el movimiento solo con propósito funcional (retroalimentación o continuidad espacial), mantenerlo breve y sutil acorde al tono sereno de la marca, y desactivarlo o simplificarlo siempre bajo `prefers-reduced-motion`.

## Voz y contenido

Preferir expresiones como «Elige tus favoritos», «Armemos tu caja», «Te lo llevamos hasta la puerta» y «disfrútalo sin afán». Evitar «cliente», «oferta», «última oportunidad» y mensajes que presionen.

La interfaz puede usar «producto» en datos técnicos internos, pero en el texto visible priorizar «dulzura», «antojo», «cookie», «rollo» o el nombre propio del artículo.

## Administración y datos

La tienda es de consulta y solicitud de pedidos. La administración del catálogo continúa en Google Sheets; no incluir rutas, botones ni controles administrativos en la interfaz pública. Las reglas de diseño no alteran las hojas ni automatizaciones existentes.

## Implementación

- Mantener colores y medidas como variables CSS en `src/styles/styles.css`.
- Mantener el contenido visible independiente de los nombres internos de columnas de Sheets.
- Usar `index.html` como punto de entrada; `src/app.js` y `src/ui/views.js` contienen la interfaz dinámica.
- La hoja `Capacidad_Logística` parametriza el límite global de cupos por fecha (`cupos_por_fecha`, inicialmente `4`) para viernes y sábados con corte los miércoles a las 6:00 p. m.; al seleccionar una fecha se muestra el panel **«Separa tu cupo de horneo»** con los cupos disponibles frente al máximo configurado de forma informativa y calmada (sin mensajes de presión artificial), dejando visibles y deshabilitados los cupos ya separados.
- Antes de cambiar el diseño, verificar móvil, teclado, lector de pantalla, catálogo vacío, imágenes ausentes, carrito vacío, errores de red y confirmación de solicitud.
