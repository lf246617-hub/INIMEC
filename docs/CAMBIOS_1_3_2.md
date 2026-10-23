# Cambios 1.3.2

## Presión y disposición

La presión en PSI se presenta siempre con dos decimales (`1.00`, `28.45`), incluido
el resumen. El motor y los borradores mantienen el valor preciso anterior al
redondeo. Los reportes nuevos siguen empezando con la presión vacía.

El orden de la pantalla es: **Datos generales para el cálculo → Resumen de
cálculos → Elementos y resultados**.

## Datos por elemento

Se añade una columna editable **Año de construcción**, junto al año de inspección
previa. Los cálculos de largo plazo utilizan el año de construcción de esa fila.
E, inspección previa y construcción se inicializan desde los datos generales;
cuando el usuario edita o pega un valor en la fila, ese valor tiene prioridad.
Cambiar después el dato general solo actualiza filas que todavía lo heredan.

La prioridad también se conserva si se borra una celda: un valor vacío o inválido
no se sustituye silenciosamente por el general. Quedan pendientes únicamente los
resultados que necesitan ese dato. Los valores y su procedencia se mantienen al
guardar, restaurar, ordenar o deshacer una eliminación.

Los borradores anteriores sin la nueva propiedad de construcción toman el valor
general al restaurarse. Sus valores de fila existentes se conservan. La nueva
propiedad y las marcas de edición se guardan dentro del JSON de borrador existente;
no requieren cambiar tablas, columnas ni SQL.

## Navegación de tabla

- Flechas: celda vecina; arriba/abajo conservan la columna y omiten filas filtradas.
  Se pueden consultar también celdas calculadas o de solo lectura.
- Tab y Shift+Tab: siguiente/anterior celda editable, con continuación entre filas.
  En el inicio o final se sale de la tabla; no se crean filas automáticamente.
- Enter y Shift+Enter: bajar/subir en la misma columna.
- F2 o doble clic: editar el contenido, con movimiento normal del cursor.
- Enter o Tab: confirmar la edición y desplazarse. Escape: cancelar la edición.
- Alt+↓: abrir el selector de la celda cuando existe. La lista de espesores conserva
  su navegación propia y no es interceptada por la tabla.

Las ecuaciones de presión, corrosión y vida remanente no cambian; se utiliza la
entrada correspondiente a cada elemento. La validación automatizada usa una API
en memoria y no conecta ni modifica la base XAMPP.

La navegación por un número de elemento ya capturado no vuelve a aplicar el
catálogo. Así se conservan los cambios manuales de descripción y esfuerzo al
moverse con las teclas; cambiar efectivamente el número mantiene su autocompletado.
