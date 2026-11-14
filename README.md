# INIMEC · Reportes de inspección B31.3

Aplicación de escritorio Electron para capturar reportes de integridad mecánica,
organizar elementos y consultar cálculos B31.3. Interfaz en español, temas claro y
oscuro y exportación del reporte. Versión de mantenimiento: **1.9.4**.

## Desarrollo

Requisitos: Node.js **24 LTS**, npm y una base MySQL/MariaDB compatible con el
esquema del proyecto. En Linux, Electron necesita bibliotecas gráficas y una
sesión de escritorio. Las pruebas de interfaz pueden ejecutarse sin pantalla.

```sh
npm ci
npm run install:electron
cp .env.example .env
# Editar .env con la conexión local; nunca subir credenciales a Git.
npm run crear-admin # Solo después de migrar y para la primera cuenta.
npm start
```

El archivo `.env` se carga antes de inicializar MySQL. Las variables ya definidas
en el proceso tienen prioridad. `npm start` ensambla las vistas antes de abrir la
ventana. No es necesario editar el HTML generado.

**Protección de datos:** no importar `database/reportes_b31_3.sql` sobre una base
existente: contiene `DROP DATABASE`. El arranque y las consultas de la aplicación
ya no crean ni alteran tablas. Si falta esquema, se informa el problema para que
una persona revise las migraciones y el respaldo. Consulta
[Seguridad de datos](docs/SEGURIDAD_DATOS.md) antes de conectar una base existente.

## Validación

```sh
npm run check       # Sintaxis de JS y ensamblado de vistas
npm test            # Regresiones de dominio, navegación y protección de esquema
npm run test:ui     # Chromium con API simulada; no conecta a MySQL
```

Las pruebas de interfaz usan el navegador Chromium instalado; consulta
[tests/README.md](tests/README.md) para instalarlo o indicar su ejecutable. Estas
pruebas no certifican las fórmulas para decisiones de ingeniería ni sustituyen una
prueba integral con una base de ensayo y casos aprobados por integridad mecánica.

## Dónde editar

| Cambio | Ubicación |
| --- | --- |
| Pantallas y formularios | `src/render/views/sections/` |
| Estructura común | `src/render/views/shell.html` |
| Apariencia | `src/render/css/` |
| Catálogos y fórmulas sin DOM | `src/render/js/data/` y `src/render/js/domain/` |
| Controladores de interfaz | `src/render/js/modules/` |
| Orden de scripts del renderer | `src/render/js/manifest.json` |
| API Electron | `src/preload.js` y `src/ipc/` |
| Consultas de persistencia | `src/database/index.js` |

Consulta [Arquitectura](docs/ARQUITECTURA.md) y
[Reestructuración](docs/REESTRUCTURACION.md) para conocer las decisiones, el
inventario de limpieza y las limitaciones pendientes. Los SQL y las referencias
técnicas del ZIP se conservan; las notas anteriores están en `docs/historial/`.

## Edición por elemento y teclado

E y los años de inspección previa y construcción pueden modificarse por fila.
Los datos generales sirven como valores iniciales; una celda editada conserva su
valor, incluso si se cambia después el dato general. Desde 1.7.0, los años vacíos
usan el valor general correspondiente; editar un año recalcula solo esa fila.
Los elementos se ordenan automáticamente por su número (E-9 antes de E-10). Consulta
[los cambios 1.3.2](docs/CAMBIOS_1_3_2.md) para compatibilidad con borradores anteriores.

En la tabla, las flechas mueven entre celdas; Enter baja y Shift+Enter sube en la
misma columna. Tab y Shift+Tab avanzan entre celdas editables. F2 o doble clic
permiten editar texto; Escape cancela la edición.

## Espesor estructural automático o manual

La celda **Espesor mínimo estructural te** permite alternar **Auto/Manual** por
elemento. Auto usa la tabla D.2a de acero al carbono a 400 °F (205 °C), con 22 NPS
y seis clases; Manual utiliza el espesor positivo que captures, sin sobrescribirlo
cuando cambien otros datos. El modo se conserva en los borradores. Consulta
[los cambios 1.3.3](docs/CAMBIOS_1_3_3.md) para detalles y compatibilidad.

## Datos generales y Excel editable con la plantilla original

**Datos generales** contiene únicamente los 16 campos solicitados, en su orden.
En **Reporte final**, **Completar datos de la plantilla** muestra
los mismos campos y valores: los cambios se reflejan en ambas pantallas. Las
presiones kg/cm²/PSI y las temperaturas °C/°F conservan sus conversiones internas;
los valores de HOJA / DE quedan vacíos. El catálogo global se administra en
**Firmantes**; cada reporte escoge una persona por rol en el paso situado debajo
de **Elementos y resultados**. Las observaciones tienen su apartado al final.

La vista previa reproduce la cuadrícula, las combinaciones, los estilos y las
imágenes extraídos de la plantilla. **Guardar Excel** rellena una copia editable,
con 15 elementos por hoja: 25 generan dos hojas (15 + 10) y 45 generan tres.
El original se conserva intacto y esta versión guarda únicamente el `.xlsx`.

La generación y la vista previa no requieren instalar Excel o LibreOffice.
Para abrir el archivo generado se necesita una aplicación asociada a `.xlsx`.
Consulta [Exportación con la plantilla](docs/EXPORTACION_EXCEL_PDF.md) para el
mapeo, la captura y los detalles de compatibilidad.

## Si npm indica que falta package.json en Windows

Ejecuta los comandos dentro de la carpeta que contiene `package.json`, `src` y
`package-lock.json`. XAMPP mantiene MySQL, pero la aplicación se inicia desde su
propia carpeta; no necesita estar en `htdocs`.

En PowerShell puedes localizarla con:

```powershell
Get-ChildItem C:\xampp\htdocs -Filter package.json -Recurse -File |
  Where-Object FullName -NotMatch '\\node_modules\\' |
  Select-Object FullName
```

Entra en la carpeta correspondiente a INIMEC y ejecuta `npm install` y `npm start`.
Si no aparece, descarga el repositorio completo de GitHub mediante **Code →
Download ZIP** y descomprímelo. Entra en la carpeta extraída que contiene ese
archivo. No crees otro `package.json` con `npm init` para resolver el error.

## Actualización 1.7.0

Consulta [Catálogo global, años por elemento y orden numérico](docs/CAMBIOS_1_7_0.md).
Antes de usar esta versión, respalda la base y aplica la migración 1.7.0 después
de la 1.6.0 si esta última aún no está instalada. La aplicación no ejecuta SQL de
migración automáticamente. El documento incluye las rutas y el orden de instalación.

## Actualización 1.7.1: filtros en encabezados

En Elementos (paso 2) y Elementos y resultados, cada encabezado de datos tiene
un botón de filtro. Permite buscar, seleccionar varios valores o celdas vacías,
aplicar o cancelar, y borrar el filtro de esa columna. Los filtros se combinan;
**Limpiar todos los filtros** recupera todas las filas. El guardado y el Excel
incluyen las filas ocultas. Consulta [Cambios 1.7.1](docs/CAMBIOS_1_7_1.md).

Si ya instalaste 1.7.0, esta actualización no requiere ejecutar SQL ni migraciones.
Actualiza los archivos y ejecuta `npm ci` y `npm start` desde la carpeta del proyecto.

## Acceso y administración 1.8.0

Esta versión requiere la migración de autenticación antes de iniciar sesión.
Consulta [Cambios 1.8.0](docs/CAMBIOS_1_8_0.md) y
[Despliegue local, API/Synology e instalador Windows](docs/DESPLIEGUE_1_8_0.md).
Incluye ADMIN, CAPTURISTA y LECTURA, contraseñas Argon2id, sesiones cifradas por
usuario/equipo, caducidad y revocación. No hay registro público ni contraseña
predeterminada. Para empresa, los clientes usan la API HTTPS y solo el servidor
conserva las credenciales MariaDB.

El logo exacto adjunto en el mensaje sigue pendiente como archivo PNG descargable;
la integración preparada utiliza por ahora el recurso de INIMEC existente.

## Actualización 1.8.1

Cierre de sesión sin recarga manual, contraseñas nuevas de 8–12 caracteres e
invitaciones por correo con código de un solo uso válido por 24 horas. Consulta
[los pasos de migración, configuración Gmail y prueba](docs/CAMBIOS_1_8_1.md).
Requiere la migración 1.8.1 sobre 1.8.0 y configurar SMTP para enviar invitaciones.

## Diagnóstico de correo 1.8.2

Si falla una invitación, ejecuta `npm run probar-correo` desde la carpeta del
proyecto en el equipo que envía el correo. Comprueba conexión y autenticación sin
enviar mensajes ni crear usuarios. Los errores indican la causa sin mostrar
credenciales. Consulta [diagnóstico y actualización](docs/CAMBIOS_1_8_2.md).

## Usuarios y sesiones 1.8.3

Formulario sin estado ni contraseña temporal, invitación nueva independiente de
la cuenta antes editada, recuperación por correo, presencia de sesiones simultáneas
y eliminación de accesos conservando reportes. Requiere aplicar una vez la
[migración de presencia y los pasos de actualización](docs/CAMBIOS_1_8_3.md).


## Acceso, perfil y permisos 1.8.4

Login con controles de visibilidad y recuperación por código; perfil con cambio
de contraseña y sesiones; logout con confirmación; menús con cierre automático,
iconos y Configuración al pie. Inicio ya no muestra el estado de conexión.
Lector puede crear reportes propios y agregar firmantes; los reportes de otros
usuarios son de solo visualización. Requiere una columna nueva de autoría:
[alcance y pasos de actualización](docs/CAMBIOS_1_8_4.md).


## Perfil, ayuda y TVR 1.8.5

Perfil personal editable, búsqueda de usuarios para ADMIN, sección Ayuda y
prefijo E- al agregar elementos. Dictamen Alerta predeterminado para TVR < 5,
con edición manual conservada. Excel y previsualización muestran >10 cuando
TVR supera 10; los cálculos mantienen sus valores completos. No requiere SQL
nuevo desde 1.8.4. Consulta [cambios y actualización](docs/CAMBIOS_1_8_5.md).


## Exportación, firmantes y filtros 1.8.6

Configuración permite elegir una carpeta local para guardar Excel directamente.
Firmantes añade estrella de predeterminado por rol, búsqueda por nombre y filtros.
Consultar reportes incorpora filtros combinables y todos los filtros usan un
icono de controles deslizantes. Ayuda explica los nuevos comportamientos.
Se elimina únicamente la variante `prueba/`; el proyecto principal conserva login.
Antes de usar los predeterminados, respaldar y aplicar una vez la migración
[1.8.6](database/migracion_v1_8_6_firmantes_predeterminados.sql) sobre 1.8.4/1.8.5.
La aplicación no aplica migraciones automáticamente. Consulta
[alcance, actualización y pruebas](docs/CAMBIOS_1_8_6.md).


## Interfaz y fórmulas editables 1.9.0

Estrella directa por rol en Firmantes, filtros inmediatos con chips y teclado,
iconos SVG locales y editor de expresiones en Configuración. ADMIN guarda fórmulas
locales por equipo; todos los cálculos usan las expresiones guardadas. Restaurar
prepara los originales y requiere guardar. Los resultados originales siguen
verificados contra la regresión sin modificar su referencia.
No hay dependencias ni migraciones nuevas desde 1.8.6. Consulta
[alcance, supuestos y actualización](docs/CAMBIOS_1_9_0.md).

## Filtros y estado de reportes 1.9.1

Los encabezados recuperan filtros con búsqueda, casillas, selección múltiple y
Aplicar/Cancelar, con iconos propios de ajustes. Los filtros se combinan, admiten
vacíos y se conservan al navegar. Inicio y Consultar reportes permiten eliminar
con confirmación y cambiar el estado manualmente. Hasta Elementos: Borrador;
al entrar a Cálculos: En proceso; al guardar Excel con éxito: Aprobado.

**Base existente:** respaldar e importar una vez
[la migración 1.9.1](database/migracion_v1_9_1_estado_reportes.sql) sobre 1.8.6/1.9.0.
Añade dos columnas de seguimiento sin cambiar el ENUM ni borrar datos.
Después ejecutar `npm ci` y `npm start`. La aplicación no migra automáticamente.
Para una base vacía usar [instalacion_v1_9_1.sql](database/instalacion_v1_9_1.sql).
Consulta [cambios y comprobaciones](docs/CAMBIOS_1_9_1.md).

## Papelera y exportación 1.9.2

Eliminar mueve el reporte a **Consultar reportes → Papelera**, desde donde puedes
recuperarlo completo. El número de reporte sigue reservado mientras esté en la
papelera. No se pueden recuperar desde la aplicación los reportes que versiones
anteriores borraron definitivamente; para ellos hace falta un respaldo.

Guardar Excel abre siempre el selector de destino, comenzando en la carpeta
configurada o Documentos. Permite recorrer subcarpetas y cambiar el nombre antes
de guardar. Configuración muestra la ruta completa y los avisos usan lenguaje
claro. Abrir reporte es la acción principal de las listas.

Sobre 1.9.1: cerrar INIMEC, respaldar e importar una vez
[la migración 1.9.2](database/migracion_v1_9_2_papelera.sql), que añade la fecha de
eliminación y un índice. Después `npm ci` y `npm start`. Para una base vacía usar
[instalacion_v1_9_2.sql](database/instalacion_v1_9_2.sql).
Consulta [alcance y archivos modificados](docs/CAMBIOS_1_9_2.md).

## Prefijo fijo y valores globales 1.9.4

El campo No. mantiene E- fijo y admite pegar números por filas, tabulaciones o
comas. El catálogo rechaza duplicados equivalentes (12, E-12 y E-012). La pantalla
y Excel siempre muestran el prefijo; el interruptor conserva el dato histórico
sin editar cuando está apagado, o prepara su normalización cuando está encendido.

Debajo de Datos generales para el cálculo, Nivel, Espesor anterior (in) y Técnica
se aplican en tiempo real a las filas que heredan. Los reportes nuevos parten de
NE y ME, con técnica seleccionable entre ME y HR. Cada campo de cada elemento
puede tener una excepción, señalada con «Manual · Usar global» para restablecerla.
Se conservan los datos de reportes anteriores y los ámbitos guardados en 1.9.3.

No requiere migración SQL sobre 1.9.3. Actualizar código y ejecutar `npm ci` y
`npm start`; actualizar también la API si se utiliza. No cambia las fórmulas.
Consulta [reglas, compatibilidad y archivos](docs/CAMBIOS_1_9_4.md).

## Prefijo configurable e interruptores compactos

En Configuración → Prefijo de elementos puedes sustituir E- por TUB-, L2/ u
otro prefijo válido. Guarda los cambios para aplicarlo a filas nuevas en este
equipo. Los identificadores existentes se conservan; la conversión explícita
se realiza con el interruptor del catálogo. Los interruptores ocupan menos
espacio y los comentarios explicativos se conservan en el código fuente.
Consulta [alcance y archivos modificados](docs/PREFIJO_CONFIGURABLE.md).
