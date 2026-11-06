INIMEC | SISTEMA DE REPORTES B31.3 · versión 1.2.9

Requisitos: Node.js, npm, Electron y MySQL/MariaDB (por ejemplo XAMPP).

1. Abrir la carpeta del proyecto en VS Code.
2. Ejecutar npm install si faltan dependencias.
3. Revisar src/config/db-config.js y ajustar host/puerto/usuario/contraseña según la instalación local.
4. Ejecutar npm start. La vista se ensambla automáticamente desde views/sections antes de abrir Electron.
5. Para validar sintaxis: npm run check.

Estructura principal:
- database/: scripts SQL.
- src/config/: configuración.
- src/database/: acceso a datos.
- src/ipc/: comunicación Electron.
- src/render/views/sections/: vistas parciales.
- src/render/js/modules/: módulos de interfaz.
- src/render/css/: estilos clasificados y hoja original de compatibilidad.
- docs/: arquitectura y cambios.
- tests/: checklist de regresión.

IMPORTANTE: la revisión automática valida sintaxis y ensamblado, no ejecuta pruebas integrales con Electron/MySQL ni certifica cálculos técnicos. La fecha de próxima inspección y las fórmulas deben validarse con casos aprobados por ingeniería.


ACTUALIZACIÓN DE AUDITORÍA DE CÁLCULOS (v1.2.7.5)
- END(ST) y END(LT) calculados como diferencias entre años, tal como las fórmulas AH=AG-AF e AI=AG-AE del archivo Reporte_ME_LINEAS.xlsx.
- Se eliminó la aproximación de años basada en días/365.25 para esos indicadores.
- La tabla de auditoría presenta espesores con 3 decimales, velocidades ST/LT con 5, velocidad usada con 4 y TVR con 2, conforme a los formatos de la hoja B31.3.
- Los cálculos internos conservan precisión completa; los decimales se aplican al mostrar resultados.
- Las ecuaciones deben validarse por personal de integridad mecánica antes de utilizar resultados para decisiones operativas.


AJUSTE v1.2.7.6 — EQUIVALENCIA CON Reporte_ME_LINEAS.xlsx
- Valores iniciales de presión ajustados al ejemplo del Excel: 1.0333 kg/cm² y 14.69693589 psi (Datos!E29/H29).
- Velocidad ST: no se asigna una tasa fija cuando el espesor anterior dice NE; la fórmula de Excel es (K-O)/(AG-AF), y si no hay dato numérico se deja sin calcular.
- Próxima inspección replica IF((TVR/2)<5, ((TVR*365)/2)+fecha, (5*365)+fecha).
- Retiro probable replica fecha + TVR*365, sin usar 365.25 ni límites artificiales.
- Confirmar que los datos capturados por elemento coincidan con la fila equivalente del Excel; cambiar E-2 por E-200 no modifica matemáticamente los cálculos.


CAMBIOS v1.2.7.7 (15-10-2026)
- Espesor estructural te consultado por elemento desde Carbon_Steel_Minimum_Structural_Thickness.xlsx, hoja Table D.2a (in).
- La consulta utiliza el NPS de cada fila y selecciona la primera clase de presión de la tabla que sea igual o superior a la presión de operación (kg/cm²).
- El campo te ahora es automático/no editable. Si el NPS no existe en la tabla o la presión supera 433.89 kg/cm², no se inventa un valor y la fila queda incompleta con aviso.
- Si Espesor anterior es NE (sin distinguir mayúsculas/minúsculas ni espacios exteriores), Vc(ST) se fija en 0.00625 in/año. Ese valor entra en la selección de la velocidad de corrosión usada y en los cálculos posteriores.
- La tabla de espesor estructural corresponde a acero al carbono a 400 °F (205 °C). Confirmar aplicabilidad técnica antes de usar los resultados para decisiones de ingeniería.
- La columna elementos_inspeccion.espesor_anterior_pulg admite texto para guardar NE. En bases ya existentes, ejecutar database/migracion_v1_2_7_7_ne.sql después de respaldar.


Versión 1.2.7.8 (15/10/2026): se corrigió el botón Agregar elemento (el campo estructural eliminado provocaba una referencia nula), y se agregó selección Schedule con espesor nominal automático por NPS. Catálogo incorporado para SCH 10, 40, 80 y 160; validar con la especificación dimensional y de fabricación aplicable.

VERSION 1.2.7.9 — CATÁLOGO ASME B36.10M-2004
Se incorpora catálogo dimensional de la Tabla 1 para NPS 1/8 a NPS 12 (233 renglones extraídos), incluyendo diámetro exterior, espesor nominal en pulgadas y milímetros, peso/masa, Schedule cuando se indica y designaciones STD/XS/XXS. Los renglones sin Schedule explícito se conservan como espesores listados y no se les inventa una designación.
La lista de opciones se actualiza al cambiar NPS. El campo Espesor Inicial o Nominal se rellena desde la fila seleccionada. La coincidencia por espesor anterior/actual no confirma por sí sola el Schedule original; para confirmar se requiere isométrico, especificación de línea o documentación de fabricación.
Fuente: ASME B36.10M-2004, Table 1, dimensiones y pesos de tubería de acero forjado soldada y sin costura. Verificar con la copia controlada de la norma antes de uso de ingeniería.


VERSIÓN 1.2.8.0 — SUGERENCIA EDITABLE DE ESPESOR NOMINAL
- Al capturar tm actual, el sistema estima un espesor original usando tm + Vc × años desde construcción, cuando hay fechas y datos disponibles.
- Selecciona el primer espesor de ASME B36.10M-2004 Tabla 1 igual o superior a la estimación, por NPS.
- El campo de espesor nominal queda editable; al modificarlo manualmente se suspende la sugerencia automática de esa fila.
- Las fórmulas de auditoría incluyen referencias o criterios explícitos. Los cálculos son preliminares y requieren validación de ingeniería; la norma dimensional B36.10M no confirma el nominal original.


VERSIÓN 1.2.9
- Interfaz depurada, sin avisos informativos y notas de sugerencia en pantalla.
- Configuración de tema claro/oscuro con preferencia guardada localmente.
- Ajuste de versión del proyecto a 1.2.9.


ACTUALIZACIÓN DE FLUJO: panel Inicio con listado de reportes; Nuevo reporte abre Datos generales → Catálogo B31.3 → Cálculos B31.3. La navegación superior permite avanzar y retroceder entre las tres pantallas. El dictamen debe ser independiente de las fórmulas: NO CUMPLE no cancela cálculos; los resultados solo quedan pendientes cuando faltan datos de entrada necesarios.
