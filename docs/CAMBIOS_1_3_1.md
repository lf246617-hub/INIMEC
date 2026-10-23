# Cambios 1.3.1

- Se corrige el campo de espesor nominal cuyo ancho quedaba reducido por estilos
  inline incompatibles con la tabla. El texto autocompletado vuelve a ser visible.
- El catálogo de espesores se abre con Popover API en la capa superior del
  navegador: se puede consultar y seleccionar sin quedar recortado por el panel
  o el desplazamiento de la tabla. Admite búsqueda, teclado y ambos temas.
- Entradas, valores calculados, selectores y espesor estructural comparten altura,
  borde, tipografía y alineación. Se conserva la identificación de los dictámenes.
- Los campos de presión de operación empiezan vacíos en un reporte nuevo. La
  conversión usa el factor existente de 14.2233 y muestra PSI enteros. El valor
  preciso se conserva para cálculo y borradores, incluidos los ya guardados.
- Se elimina de la pantalla la Verificación detallada de cálculos y su código de
  presentación. El resumen y el motor de cálculo se mantienen.
- El menú lateral, marca, botones y estados usan paletas completas para los temas
  claro y oscuro; se conservan las preferencias de tema guardadas.

No se modifican SQL, esquema, datos, consultas de persistencia, catálogos técnicos
ni ecuaciones del motor. La validación usa API simulada y no se conecta a XAMPP.

Las regresiones conservan las comprobaciones de ingeniería y los 256 casos de
comparación con la versión original. Las pruebas UI incluyen autocompletado desde
catálogo, visibilidad y selección del nominal, geometría uniforme de celdas,
presión vacía/redondeada con precisión interna y persistencia del borrador,
y contraste del menú en ambos temas.

La instalación sigue siendo `npm install` y `npm start`, con MySQL de XAMPP activo
si se necesita persistencia. No se requiere importar SQL para estos cambios.
