# Exportación con PLANTILLA.xlsx · 1.7.0

## Uso

1. En **Datos generales**, capturar los 16 campos solicitados del encabezado. El
   número de hoja y el total quedan vacíos. No se solicitan contrato, TAG,
   isométrico ni otras fechas que no aparezcan en ese encabezado.
2. Capturar los elementos y revisar los cálculos. Debajo de **Elementos y
   resultados**, escoger una persona por rol en **Firmantes del reporte**.
3. En **Reporte final**, revisar la vista de la plantilla. **Completar datos de
   la plantilla** presenta exactamente los mismos campos de Datos generales;
   permite corregirlos sin regresar y mantiene ambas pantallas sincronizadas.
   Las observaciones están en su desplegable. La sección **Firmantes** del menú
   administra el catálogo global de personas, común a todos los reportes.
4. Pulsar **Guardar Excel** y elegir el destino `.xlsx`. Esta versión genera
   únicamente el Excel editable. **Abrir Excel al terminar** abre la copia con
   la aplicación asociada; también puede usarse **Abrir Excel generado**.

El encabezado captura presión en kg/cm² y temperatura en °C; conserva las
conversiones internas a PSI y °F. PSI se muestra con dos decimales y conserva la precisión para
los cálculos. Un dato que se borra permanece vacío, sin recuperar un alias antiguo.
Los valores generales de presión y construcción se comparten con el panel de
cálculo; las ediciones independientes por elemento conservan su prioridad.

La plantilla original está en `assets/templates/PLANTILLA.xlsx` y no se modifica.
SHA-256: `14c959cf5c43d7d818625cc9f9710f7ce761bdfac314788d9b378f08461ffa97`.
Los logotipos de la vista de datos también se extraen de ese archivo original.

## Quince elementos por hoja

Cada hoja conserva las 15 filas de captura originales, de la 28 a la 42. Los
encabezados se repiten; los valores **HOJA / DE** quedan vacíos en todas las hojas:

| Elementos | Hojas | Distribución |
| --- | --- | --- |
| 15 | 1 | 15 |
| 16 | 2 | 15 + 1 |
| 25 | 2 | 15 + 10 |
| 45 | 3 | 15 + 15 + 15 |
| 46 | 4 | 15 + 15 + 15 + 1 |

La última hoja mantiene sus filas vacías de plantilla. Se exportan todos los
componentes del reporte en su orden actual, incluso si un filtro oculta algunos
en la pantalla de cálculo. No se añaden columnas de parámetros que no existen en
el Excel: años por elemento, marcas de modo y otros datos internos se utilizan
para calcular los resultados, pero no se introducen en zonas nuevas del documento.

## Datos y formato

Se conserva el paquete OOXML de la plantilla: estilos, imágenes, dibujos,
combinaciones y márgenes. Se duplican las hojas y sus relaciones. El área de
impresión de cada hoja es la original `A1:Z59`, con ajuste a una página de ancho
y alto. La vista previa local proyecta la misma cuadrícula, tamaños, estilos,
combinaciones, logotipos y expresiones gráficas del área original. El navegador
puede variar ligeramente la tipografía respecto de Office según las fuentes
instaladas. El libro generado conserva los estilos originales de Excel.

El mapeo está en `src/export/template-map.js`. Encabezados principales:

| Celda | Dato |
| --- | --- |
| E8 / S8 / V8 / Y8 | Reporte / fecha / vacío / vacío |
| D9 / K9 / O9 / U9 | Cliente / orden de trabajo / UDC / norma |
| E10 / T10 | Línea / orden de compra |
| E11 / M11 / R11 | Instalación / localización / servicio |
| E12 / X12 | Descripción de la obra / área contractual |
| D13 / J13 / L13 | NPS general / presión kg/cm² / presión PSI |
| Q13 / R13 / V13 | Temperatura °C / temperatura °F / construcción general |
| C48 | Observaciones |
| C/J/P/U54–56 | Nombre, puesto y empresa de realizó/revisó/aprobó/recibe |

Las columnas `B:Y` contienen únicamente los datos solicitados por la tabla:
número, elemento, NPS, diámetro exterior, nivel, material, S, E, espesor nominal,
anterior, tb, te, ta, tm, técnica, corrosión ST/LT, vida remanente, próxima
inspección, retiro probable, PMPO PSI/kg/cm² y dictamen. Se conservan los formatos
numéricos y de fecha de la plantilla. La visualización de nombres de mes puede
seguir el idioma de la instalación de Office/LibreOffice.

No se inventan datos de orden de compra, firmantes u otros campos faltantes. Las
fórmulas rotas `#REF!` y vínculos externos heredados se retiran en la copia de
salida, sin alterar el original. Se conserva la fórmula local válida `J46=W28`.
Los textos se escriben como texto literal, incluidos los que empiezan con `=`.
Los datos numéricos y fechas siguen siendo editables en Excel; los resultados
son los valores calculados por INIMEC en el momento de exportar. No se añaden
fórmulas de ingeniería nuevas al libro.

## Requisitos

Para generar el Excel y visualizar la plantilla bastan las dependencias de
`npm install`; no es necesario instalar Excel ni LibreOffice. Para abrir el libro
editable se necesita una aplicación asociada a `.xlsx`.

La conversión PDF de 1.4.0 queda desactivada en el flujo de exportación. Los módulos
anteriores se conservan para una posible reactivación, pero no se invocan ni se
ofrece un botón PDF. Guardar Excel tampoco reemplaza un PDF existente.

## Actualizar la proyección de la plantilla

`src/render/js/data/excel-template-preview.js` es un modelo local generado mediante
`npm run build:template-preview`. Extrae el área original `A1:Z59` y las funciones
del mapa de exportación, sin escribir en la plantilla. `npm run check` comprueba
que el modelo coincide con el archivo original y con su mapa.

## Persistencia y comprobaciones

Los campos del encabezado y del pie se guardan en `draft.template`, dentro del
JSON de borrador existente. Guardar Datos generales también guarda ese borrador,
incluida la orden de compra que no tiene columna propia en el esquema recibido.
Se recuperan los borradores de 1.4.0 y los parámetros de versiones anteriores.
Los datos heredados que dejaron de mostrarse se conservan al guardar el reporte.
Los firmantes se guardan en el reporte con su ID y copia de nombre, puesto y
empresa; editar o eliminar personas del catálogo no cambia firmas de reportes
ya guardados. Un rol sin selección conserva su etiqueta y los espacios vacíos.
Consulta la [migración 1.7.0](CAMBIOS_1_7_0.md).

Las pruebas de interfaz verifican captura, corrección final, sincronización,
conversión, recuperación y separación entre reportes con una API simulada. Las
pruebas Node comprueban el libro, su mapa, el modelo de vista previa y el guardado
exclusivo de Excel. La comprobación real con MySQL y el escritorio Windows queda
como aceptación en el equipo de destino.
