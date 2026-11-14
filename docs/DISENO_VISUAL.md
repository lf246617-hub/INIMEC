# Modernización visual — 14 de noviembre de 2026

## Respaldo anterior a los cambios

Ubicación separada del repositorio:

`/workspace/backups/INIMEC_antes_redisenio_20261114T131445Z/INIMEC-completo.tar.gz`

SHA-256:

`a16fbccd3a5eb042e161c6f8c7a9c96bc5930256c809624e3464029fda5ef3a8`

El archivo incluye todo el proyecto presente en este entorno: archivos ocultos,
Git, configuraciones, dependencias y archivos generados. Se creó antes de instalar
Tailwind o modificar estilos, sin exclusiones ni sobrescribir otro respaldo.
La comparación del archivo con el directorio original pasó. También se extrajo
en otra carpeta y se verificaron su contenido y sintaxis con `npm run check`.
La carpeta del respaldo contiene `SHA256SUMS`, `RESTAURAR.txt` y el registro de
verificación. No contiene una copia del servidor MariaDB externo; no se accedió
ni modificó esa base de datos. Mantener el respaldo privado porque conserva las
configuraciones locales disponibles.

Para restaurar, copiar el archivo a una carpeta de trabajo y extraerlo dentro de
otra carpeta **vacía**, sin reemplazar la instalación actual. En CMD/PowerShell:

```powershell
mkdir INIMEC-restaurado
tar -xzf INIMEC-completo.tar.gz -C INIMEC-restaurado
```

El proyecto restaurado queda en `INIMEC-restaurado/INIMEC`.

## Alcance visual

- Paleta azul marino, blanco, gris y cian, con ambos temas conservados.
- Menú lateral con jerarquía más clara, selección con acento e iconos existentes.
- Inicio con panel industrial, tarjetas, tipografía y sombras discretas.
- Formularios y botones con superficies, bordes y estados de foco coherentes.
- Tablas editables, filtros y resumen de cálculos con colores actualizados,
  conservando tamaños de celda y colores semánticos de resultados.
- Controles y marco del editor del reporte actualizados. El documento, sus
  objetos, posiciones, fuentes, medidas y formato de impresión permanecen iguales.
- Transiciones de color y apariciones de 120–180 ms. No desplazan controles y
  respetan la preferencia del sistema de reducir movimiento.

Se conserva Electron con HTML/CSS/JavaScript. Tailwind CSS 4.3.5 y su CLI son
herramientas de desarrollo; generan CSS local, sin CDN, JavaScript adicional,
Preflight ni cambios de framework. La licencia MIT se incluye con los estilos.
No se modificaron los archivos JavaScript/TypeScript, HTML, SQL, plantillas,
exportadores, fórmulas, validaciones, eventos, atajos o pruebas existentes.
La referencia de comparación es `8288dbb`, que contiene el trabajo anterior de
prefijos configurables. Este rediseño es un cambio separado de aquel trabajo.

## Compilación y verificación

El CSS compilado está incluido en el repositorio y en el empaquetado existente.
El uso habitual sigue siendo `npm install` y `npm start`; no hay un paso extra
para el usuario final ni migraciones SQL.

Solo al editar los estilos fuente:

```sh
npm run build:styles
npm run validate
```

Resultado: compilación Tailwind y ensamblado correctos; 121 pruebas de lógica y
46 de interfaz aprobadas, sin cambiar la línea base de cálculo. Las pruebas de
interfaz emplean una API simulada, no una conexión a MariaDB real.

Una comprobación adicional en Chromium comparó la capa visual activada y
desactivada: la primera hoja de un reporte de 16 elementos conserva los mismos
píxeles, estilos y posiciones relativas de sus objetos (precisión de 0.01 px),
y el mismo contenido enviado a exportación, en pantalla e impresión y en ambos
temas. También se comprobó la vista de 768 px y el movimiento reducido.
Capturas locales: `test-results/redisenio/`. La prueba temporal está en
`/tmp/inimec-visual-audit.cjs` durante esta sesión. Los archivos funcionales,
scripts existentes, dependencias de ejecución y versiones anteriores del
lockfile se compararon con la referencia y permanecen sin cambios.

## Archivos modificados o creados en esta etapa

- `package.json`: comando de compilación y dependencias de desarrollo de Tailwind.
- `package-lock.json`: resolución de esas herramientas, sin actualizar versiones previas.
- `src/render/css/styles.css`: importa la nueva capa visual.
- `src/render/css/industrial.tailwind.css`: fuente de los estilos, solo para pantalla.
- `src/render/css/industrial.css`: resultado local compilado.
- `src/render/css/TAILWIND_LICENSE.txt`: licencia MIT.
- `docs/DISENO_VISUAL.md`: respaldo, alcance y validación.
