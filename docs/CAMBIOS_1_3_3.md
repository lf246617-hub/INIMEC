# Cambios 1.3.3 · Espesor mínimo estructural

## Catálogo automático

Se transcribió la imagen suministrada por el usuario: **Table D.2a — Carbon Steel
Minimum Structural Thickness (in.) at 400 °F (205 °C)**. La referencia corresponde
a acero al carbono; los espesores están en pulgadas y las clases en kg/cm².

El catálogo contiene ahora 22 tamaños NPS y seis clases de presión:
`20.03`, `52.02`, `104.04`, `156.18`, `260.33`, `433.89`.
Se añadieron los NPS `0.25`, `2.5`, `3.5`, `4.5`, `6.5` y `8.5`; los otros 16
coinciden con la imagen y mantienen sus valores. Se comprueban las 132 entradas
mediante una transcripción de referencia independiente en las pruebas.

Se conserva el criterio de seleccionar la primera clase igual o superior a la
presión de operación. No se interpolan NPS o clases ausentes; si no hay
coincidencia se informa en la tabla.

## Personalización por elemento

Cada celda **Espesor mínimo estructural te (in)** incluye un botón de modo:

- **Auto:** obtiene el espesor del catálogo según NPS y presión. Se muestra con
  tres decimales y el valor no se edita directamente.
- **Manual:** permite escribir el espesor de ese elemento. Al activarlo se toma
  como punto de partida el valor que ya está visible. El valor manual no se pisa
  al cambiar el NPS, la presión u otros datos generales.
- Para volver al catálogo, pulsa **Manual** otra vez: el modo pasa a **Auto** y
  consulta el NPS y la presión actuales.

El valor manual debe ser numérico y mayor que cero. Vacío, cero, negativo o no
finito deja pendientes los resultados que dependen de `te`, sin recurrir al valor
automático. Un valor manual válido también permite trabajar cuando el NPS o la
presión quedan fuera de la tabla de referencia.

El espesor elegido se utiliza en espesor requerido, alerta, vida remanente,
fechas y dictamen automático. Las ecuaciones de espesor por presión y PMPO no se
alteran. Un dictamen manual ya existente conserva su comportamiento.

El modo y el valor se mantienen al guardar/restaurar el borrador y al deshacer
una eliminación. Los borradores antiguos sin la marca de modo se interpretan como
automáticos: su antiguo valor calculado no se convierte en una personalización.
La edición con F2/Escape y la navegación de hoja se conservan; Alt+↓ en la celda
estructural permite alternar el modo mediante teclado.

## Persistencia y validación

El modo se guarda como `manualStruct` dentro del JSON de borrador existente.
No requiere migraciones ni cambios en SQL o esquema. La validación funcional usa
la API simulada del proyecto y no conecta a una base XAMPP real.
