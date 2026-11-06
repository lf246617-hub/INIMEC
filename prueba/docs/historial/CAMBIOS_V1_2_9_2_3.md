# INIMEC B31.3 — cambios 1.2.9.2.3

## Esfuerzo permisible por elemento
- Se eliminó el control global S del módulo B31.3.
- Cada fila dispone de su propio S (psi) editable.
- Al ingresar/cambiar **A-106 Gr. B** o **A-234 Gr. WPB** (incluida la descripción conjunta), la fila propone **20000 psi**.
- Al ingresar/cambiar **A-105**, la fila propone **23300 psi**.
- Otros materiales o mezclas contradictorias quedan sin valor automático: hay que determinar S.
- Si el usuario escribe manualmente S, ese valor queda propio de la fila hasta cambiar su material.
- El catálogo de elementos también rellena S al completar el número de elemento.
- Estos son **valores específicos solicitados para el proyecto**: comprobar temperatura de diseño, producto y tabla ASME aplicable antes de uso en ingeniería.

## Correcciones
- Prueba NPS actualizada para la interfaz real (NPS editable + catálogo de espesores contextual).
- Dictamen sin datos suficientes pasa a `PENDIENTE`, no a `NO CUMPLE`.
- Borradores B31.3 guardados por identificador de reporte, con espacio separado para reporte nuevo. Los borradores antiguos en clave `inimec_b313_draft` no se eliminan automáticamente.
- Ejemplo de configuración actualizado al prefijo `INIMEC_DB_*`; nombre de base por defecto: `inimec_reportes`.

## Ejecución
1. Con Node.js instalado, abrir una terminal en la carpeta del proyecto.
2. Ejecutar `npm install` (el ZIP no contiene `node_modules`).
3. Configurar variables de entorno `INIMEC_DB_HOST`, `INIMEC_DB_PORT`, `INIMEC_DB_USER`, `INIMEC_DB_PASSWORD`, `INIMEC_DB_NAME` si corresponde. La plantilla `.env.example` es **documentación**, no se carga automáticamente.
4. Ejecutar `npm run check`, `npm run test:nps`, `npm run test:allowable` y `npm start`.
5. La base de datos existente no fue modificada. **NO ejecutar** `database/reportes_b31_3.sql` encima de una base con datos: contiene un `DROP DATABASE`.

## Limitaciones comprobadas
- Las pruebas verifican sintaxis, referencias y reglas locales, no validan la conformidad completa de las ecuaciones con ASME.
- El guardado B31.3 permanece en borradores locales, salvo los promedios que ya estaban sincronizados por el botón Guardar. No se añadió una migración de base de datos ni se ejecutó MySQL.
- No se efectuó prueba visual de Electron en Windows.
