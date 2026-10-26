# Exportación con PLANTILLA.xlsx · 1.4.0

## Uso

1. Capturar o abrir el reporte y sus elementos, y revisar los cálculos.
2. En **Reporte final**, completar los datos disponibles en **Completar datos de
   la plantilla**. Estos campos incluyen orden de compra, instalación, localización,
   servicio, área contractual, diámetro general, temperatura y nombres/cargos de
   los cuatro firmantes. Los campos sin información quedan vacíos.
3. Pulsar **Exportar Excel y PDF** y elegir dónde guardar el `.xlsx`. El PDF usa
   la misma carpeta y nombre. Si ya existe un PDF, se solicita confirmación antes
   de reemplazarlo.
4. Abrir los archivos con los botones de resultado. **Abrir Excel al terminar**
   abre la copia rellenada con la aplicación asociada al archivo.

La plantilla original está en `assets/templates/PLANTILLA.xlsx` y no se modifica.
SHA-256: `14c959cf5c43d7d818625cc9f9710f7ce761bdfac314788d9b378f08461ffa97`.
Los logotipos de la vista de datos también se extraen de ese archivo original.

## Quince elementos por hoja

Cada hoja conserva las 15 filas de captura originales, de la 28 a la 42. Los
encabezados se repiten y se rellenan los indicadores **HOJA / DE**:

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
y alto. El PDF procede de ese libro rellenado; no se imprime la vista HTML de la
aplicación como sustituto del Excel.

El mapeo está en `src/export/template-map.js`. Encabezados principales:

| Celda | Dato |
| --- | --- |
| E8 / S8 / V8 / Y8 | Reporte / fecha / hoja actual / total |
| D9 / K9 / O9 / U9 | Cliente / orden de trabajo / UDC / norma |
| E10 / T10 | Línea / orden de compra |
| E11 / M11 / R11 | Instalación / localización / servicio |
| E12 / X12 | Descripción de la obra / área contractual |
| D13 / J13 / L13 | NPS general / presión kg/cm² / presión PSI |
| Q13 / R13 / V13 | Temperatura °C / temperatura °F / construcción general |
| C48 | Observaciones |
| C/J/P/U54–56 | Nombre, cargo y calificación de realizó/revisó/aprobó/recibe |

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

## Requisito para PDF

Para el Excel editable bastan las dependencias instaladas por `npm install`.
Para convertir ese Excel a PDF se necesita uno de estos programas locales:

- **Microsoft Excel en Windows**, mediante una instancia propia de automatización.
- **LibreOffice**, con su conversor a PDF. También sirve si Excel no está disponible.

La aplicación detecta las rutas habituales de LibreOffice. Para una instalación
personalizada se puede definir `INIMEC_LIBREOFFICE_PATH` en `.env`, apuntando al
`soffice.exe`/`soffice` instalado. No se instalan suites de Office desde npm.

La automatización Windows respeta la política de ejecución de PowerShell y no la
modifica. Si esa política impide ejecutar el script de integración, se intenta
LibreOffice. En este host se validó LibreOffice; Excel COM queda pendiente de una
prueba en el equipo Windows de destino.

La conversión usa un temporal limpio y valida que haya un PDF nuevo antes de
publicarlo. Si falla, el Excel editable permanece guardado, se indica el motivo
y el botón de PDF queda deshabilitado. No se presenta un PDF anterior como nuevo.
El proceso no cierra instancias de Excel o LibreOffice del usuario.

## Persistencia y comprobaciones

Los campos adicionales de plantilla se guardan en `draft.template`, dentro del
JSON de borrador existente. No cambia el esquema ni se ejecuta SQL. La exportación
usa los valores de la interfaz actual y no necesita nuevas consultas a MySQL.

`npm run validate` comprueba el generador XLSX, los diálogos/archivos y sus errores,
la conversión con procesos simulados y la interfaz. Además, en este entorno se
convirtieron libros reales de 25 y 45 elementos con LibreOffice: se verificaron
2 y 3 páginas, la distribución 15/10 y 15/15/15, los logotipos, los encabezados y
que el XLSX quedara idéntico después de convertirlo.
